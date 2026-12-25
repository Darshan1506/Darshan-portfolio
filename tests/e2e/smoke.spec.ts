import { expect, test } from "@playwright/test";
import { collectErrors, mumbaiInstant, themesAt } from "./helpers";

for (const { hour, sky } of themesAt) {
  test(`home page loads with no console errors at ${sky}`, async ({ page }) => {
    await page.clock.setFixedTime(mumbaiInstant(hour));
    const errors = collectErrors(page);

    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.waitForLoadState("networkidle");

    expect(errors).toEqual([]);
  });
}
