import { expect, test } from "@playwright/test";
import { mumbaiInstant, themesAt } from "./helpers";

test.describe("theme follows Mumbai time", () => {
  for (const { hour, sky, time } of themesAt) {
    test(`${time} in Mumbai is ${sky}, set before first paint`, async ({
      page,
    }) => {
      await page.clock.setFixedTime(mumbaiInstant(hour));
      // Record data-sky at the moment <body> is parsed: nothing can paint
      // before that. Init scripts run before <html> exists, so watch document.
      await page.addInitScript(() => {
        new MutationObserver((_, observer) => {
          if (!document.body) return;
          (window as unknown as { skyAtBody?: string }).skyAtBody =
            document.documentElement.dataset.sky ?? "unset";
          observer.disconnect();
        }).observe(document, { childList: true, subtree: true });
      });

      await page.goto("/");

      expect(
        await page.evaluate(
          () => (window as unknown as { skyAtBody?: string }).skyAtBody,
        ),
      ).toBe(sky);
      await expect(page.locator("html")).toHaveAttribute("data-sky", sky);
      await expect(page.getByText(`Mumbai, ${time}`)).toBeVisible();
    });
  }

  test("the visitor's own time zone does not matter", async ({ browser }) => {
    const context = await browser.newContext({
      timezoneId: "America/Los_Angeles",
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(mumbaiInstant(22));
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-sky", "night");
    await expect(page.getByText("Mumbai, 22:00")).toBeVisible();
    await context.close();
  });
});

test.describe("time slider", () => {
  test("changes the theme and the clock", async ({ page }) => {
    await page.clock.setFixedTime(mumbaiInstant(12));
    await page.goto("/");
    const slider = page.getByRole("slider", { name: /Time of day in Mumbai/ });
    const backToNow = page.getByRole("button", { name: "Back to now" });
    await expect(page.getByText("Mumbai, 12:00")).toBeVisible();
    await expect(backToNow).toBeHidden();

    for (const { hour, sky, time } of themesAt) {
      await slider.fill(String(hour));
      await expect(page.locator("html")).toHaveAttribute("data-sky", sky);
      await expect(page.getByText(`Mumbai, ${time}`)).toBeVisible();
      await expect(slider).toHaveAttribute("aria-valuetext", time);
    }

    await expect(backToNow).toBeVisible();
    await backToNow.click();
    await expect(page.locator("html")).toHaveAttribute("data-sky", "day");
    await expect(page.getByText("Mumbai, 12:00")).toBeVisible();
    await expect(backToNow).toBeHidden();
  });

  test("the clock keeps up with Mumbai time while live", async ({ page }) => {
    await page.clock.install({ time: mumbaiInstant(18) });
    await page.goto("/");
    await expect(page.getByText("Mumbai, 18:00")).toBeVisible();
    await page.clock.fastForward("01:20");
    await expect(page.getByText("Mumbai, 18:01")).toBeVisible();
  });

  test("the thumb waits for the client clock", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-ready]")).toHaveCount(1);
  });
});
