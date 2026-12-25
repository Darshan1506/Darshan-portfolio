import { expect, type Page, test } from "@playwright/test";

const pages = [
  { path: "/", status: 200 },
  { path: "/writing", status: 200 },
  { path: "/writing/sample-post", status: 200 },
  { path: "/missing", status: 404 },
];

/** Records every Content-Security-Policy violation from the first byte. */
async function watchViolations(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { __violations: seen });
    document.addEventListener("securitypolicyviolation", (event) =>
      seen.push(`${event.violatedDirective} ${event.blockedURI}`),
    );
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { __violations: string[] }).__violations,
    );
}

for (const { path, status } of pages) {
  test(`${path} sends the security headers`, async ({ request }) => {
    const response = await request.get(path, { failOnStatusCode: false });
    expect(response.status()).toBe(status);
    const headers = response.headers();
    expect(headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test(`${path} limits scripts by hash, and still runs`, async ({ page }) => {
    const violations = await watchViolations(page);
    const response = await page.goto(path);
    expect(response?.status()).toBe(status);

    // The policy is the first thing after the charset, before any script.
    const head = await page.evaluate(() =>
      [...document.head.children].slice(0, 2).map((el) => el.outerHTML),
    );
    expect(head[1]).toContain('http-equiv="Content-Security-Policy"');
    const policy =
      (await page
        .locator('meta[http-equiv="Content-Security-Policy"]')
        .getAttribute("content")) ?? "";
    expect(policy).toMatch(/script-src 'self'( 'sha256-[\w+/=]+')+;/);
    expect(policy).toContain("style-src 'self';");
    expect(policy).not.toMatch(/unsafe-inline|unsafe-eval/);

    // React hydrated: the copy button answers.
    await page.getByRole("button", { name: "Copy" }).click();
    await expect(
      page.getByRole("button", { name: /^(Copied|Select to copy)$/ }),
    ).toBeVisible();
    expect(await violations()).toEqual([]);
  });
}

test("a script injected into the page is blocked", async ({ page }) => {
  const violations = await watchViolations(page);
  await page.goto("/");
  await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "document.body.dataset.injected = 'yes'";
    document.body.append(script);
  });
  await expect
    .poll(violations)
    .toEqual([expect.stringMatching(/^script-src-elem inline/)]);
  await expect(page.locator("body")).not.toHaveAttribute("data-injected");
});

test("the home page's scene and theme still work under the policy", async ({
  page,
}) => {
  const violations = await watchViolations(page);
  await page.goto("/");
  await expect(page.locator("[data-ready]")).toHaveCount(1);
  await expect(page.locator("html")).toHaveAttribute("data-sky", /.+/);
  await page.getByRole("slider", { name: /Time of day/ }).fill("22");
  await expect(page.locator("html")).toHaveAttribute("data-sky", "night");
  expect(await violations()).toEqual([]);
});
