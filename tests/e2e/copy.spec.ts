import { expect, test } from "@playwright/test";
import { site } from "../../src/content/site";

test("copy button copies the email address", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.install();
  await page.goto("/");

  const copy = page.getByRole("button", { name: "Copy" });
  await copy.click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    site.owner.email,
  );

  await page.clock.fastForward(1700);
  await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
});

test("copy button says so when the clipboard is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("denied")) },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Copy" }).click();
  await expect(
    page.getByRole("button", { name: "Select to copy" }),
  ).toBeVisible();
});
