import { expect, test } from "@playwright/test";
import { mumbaiInstant, themesAt } from "./helpers";

// Canvas and font rendering differ between operating systems, so baselines
// are Linux-only: CI runs these, and `npm run e2e:docker` runs or updates them
// locally in the same Playwright image.
test.skip(
  process.platform !== "linux",
  "screenshot baselines are Linux-only; run npm run e2e:docker",
);

for (const width of [390, 1200]) {
  for (const { hour, sky, time } of themesAt) {
    test(`home at ${time} (${sky}), ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      // A fixed clock: the date, timers and animation frames stand still.
      const start = mumbaiInstant(hour);
      await page.clock.install({ time: start });
      await page.clock.pauseAt(new Date(start.getTime() + 1000));
      await page.goto("/");
      await page.waitForSelector("[data-ready]");
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`home-${width}-${sky}.png`, {
        fullPage: true,
        animations: "disabled",
      });
    });
  }
}
