import { expect, test } from "@playwright/test";
import { collectErrors, mumbaiInstant, themesAt } from "./helpers";

const pages = ["/", "/writing", "/writing/sample-post"];

for (const path of pages) {
  for (const { hour, sky } of themesAt) {
    test(`${path} loads with no console errors at ${sky}`, async ({ page }) => {
      await page.clock.setFixedTime(mumbaiInstant(hour));
      const errors = collectErrors(page);

      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("data-sky", sky);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await page.waitForLoadState("networkidle");

      expect(errors).toEqual([]);
    });
  }
}
