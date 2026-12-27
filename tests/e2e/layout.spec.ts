import { expect, test } from "@playwright/test";
import { site } from "../../src/content/site";

for (const path of ["/", "/missing"]) {
  for (const width of [360, 390, 720, 1200]) {
    test(`no sideways scroll on ${path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const scrollWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scrollWidth).toBeLessThanOrEqual(width);
    });
  }
}

/** Elements whose content spills past their own box or the viewport. */
const spills = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const vw = document.documentElement.clientWidth;
    for (const el of document.querySelectorAll("body *")) {
      // The scene is full-bleed by design; its wrappers are checked through
      // their other children.
      if (el.closest("canvas, svg, pre, [aria-hidden='true'], .sr-only")) {
        continue;
      }
      if (el.querySelector("canvas")) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || getComputedStyle(el).visibility === "hidden") continue;
      const clipped =
        el.scrollWidth > el.clientWidth + 1 &&
        getComputedStyle(el).overflowX !== "visible";
      if (box.right > vw + 1 || clipped) {
        found.push(`${el.tagName} "${el.textContent?.trim().slice(0, 24)}"`);
      }
    }
    return found;
  });

// A visitor who sets a larger default font size (or zooms text only) gets
// larger text, and the page still fits a 320px phone.
for (const path of ["/", "/missing"]) {
  test(`fits 320px with text at 200% on ${path}`, async ({ browser }) => {
    // The test style is inline, which the page's policy rightly forbids.
    const context = await browser.newContext({
      bypassCSP: true,
      viewport: { width: 320, height: 800 },
    });
    const page = await context.newPage();
    await page.goto(path);
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    expect(
      await page.evaluate(() => getComputedStyle(document.body).fontSize),
    ).toBe("32px");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    expect(await spills(page)).toEqual([]);
    await context.close();
  });
}

test("long words wrap instead of widening the page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await page.evaluate(() => {
    const long = "Donaudampfschifffahrtsgesellschaftskapitän".repeat(2);
    const title = document.querySelector("h1");
    if (title) title.textContent = long;
    const p = document.createElement("p");
    p.textContent = `https://github.com/${long}/${long}`;
    document.querySelector("main section p")?.after(p);
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("renders the content from site.ts", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: site.owner.name }),
  ).toBeVisible();
  await expect(page.getByText(site.owner.role, { exact: true })).toBeVisible();
  // The menu: Work and Contact, and nothing else.
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link"),
  ).toHaveText(["Work", "Contact"]);
  // Every About paragraph, word for word.
  const about = page.locator("section", { has: page.getByText("About") });
  await expect(about.locator("p")).toHaveText(
    site.about.map((paragraph) => paragraph.map((span) => span.text).join("")),
  );
  for (const [label, href] of [
    ["021.trade", "https://021.trade"],
    ["Priti", "https://x.com/pritisinghhhh"],
  ] as const) {
    await expect(about.getByRole("link", { name: label })).toHaveAttribute(
      "href",
      href,
    );
  }
  // Work rows: year / place, position on the right; only 021.trade links.
  const work = page.locator("#work li");
  await expect(work).toHaveText([
    "2024 / 021.tradeSr. software engineer",
    "2023 / FreelancingFreelancer",
    "2022 / QutrixEngineering intern",
  ]);
  await expect(page.locator("#work a")).toHaveCount(1);
  await expect(page.locator("#projects, #pieces")).toHaveCount(0);
  for (const link of site.links) {
    await expect(
      page.getByRole("link", { name: link.label, exact: true }),
    ).toHaveAttribute("href", link.href);
  }
  await expect(
    page.getByRole("link", { name: site.owner.email }),
  ).toHaveAttribute("href", `mailto:${site.owner.email}`);
});
