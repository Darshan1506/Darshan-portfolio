import { expect, test } from "@playwright/test";

test.describe("price line", () => {
  test("follows the pointer", async ({ page }) => {
    await page.goto("/");
    const chart = page.getByRole("slider", { name: "Sample price line" });
    await expect(chart).toHaveAttribute("aria-valuetext", "121.44");
    await expect(chart.locator("output")).toHaveText("121.44");

    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    if (!box) throw new Error("no chart");
    await page.mouse.move(box.x + 1, box.y + box.height / 2);
    await expect(chart.locator("output")).toHaveText("100.00");
    await expect(chart).toHaveAttribute("aria-valuenow", "0");
  });

  test("works from the keyboard", async ({ page }) => {
    await page.goto("/");
    const chart = page.getByRole("slider", { name: "Sample price line" });
    await chart.focus();
    await page.keyboard.press("ArrowRight");
    await expect(chart).toHaveAttribute("aria-valuenow", "34");
    await page.keyboard.press("Home");
    await expect(chart).toHaveAttribute("aria-valuetext", "100.00");
    await expect(chart.locator("output")).toHaveText("100.00");
    await page.keyboard.press("End");
    await expect(chart).toHaveAttribute("aria-valuenow", "47");
    await page.keyboard.press("PageDown");
    await expect(chart).toHaveAttribute("aria-valuenow", "42");
  });
});

test.describe("hold to confirm", () => {
  test("confirms after a one-second hold, then resets", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    const button = page.getByRole("button", { name: "Hold to confirm" });
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error("no button");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.runFor(1000);
    await expect(page.getByRole("button", { name: "Confirmed" })).toBeVisible();
    await page.mouse.up();
    await page.clock.runFor(1500);
    await expect(
      page.getByRole("button", { name: "Hold to confirm" }),
    ).toBeVisible();
  });

  test("letting go early cancels it", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    const button = page.getByRole("button", { name: "Hold to confirm" });
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error("no button");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.runFor(500);
    await page.mouse.up();
    await page.clock.runFor(1000);
    await expect(button).toHaveAccessibleName("Hold to confirm");
    await expect(page.getByRole("button", { name: "Confirmed" })).toHaveCount(
      0,
    );
  });

  test("holding Space confirms it from the keyboard", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    await page.getByRole("button", { name: "Hold to confirm" }).focus();
    await page.keyboard.down(" ");
    await page.clock.runFor(1000);
    await expect(page.getByRole("button", { name: "Confirmed" })).toBeFocused();
    await page.keyboard.up(" ");
  });
});

test.describe("rolling number", () => {
  test("rolls up and down between 0 and 9", async ({ page }) => {
    await page.goto("/");
    const more = page.getByRole("button", { name: "More" });
    const less = page.getByRole("button", { name: "Less" });
    const reel = page.locator("[data-value]");
    await expect(reel).toHaveAttribute("data-value", "2");

    for (let i = 0; i < 3; i++) await more.click();
    await expect(reel).toHaveAttribute("data-value", "5");
    await expect(page.locator('[aria-live="polite"].sr-only')).toHaveText("5");

    for (let i = 0; i < 9; i++) await less.click();
    await expect(reel).toHaveAttribute("data-value", "0");
    for (let i = 0; i < 12; i++) await more.click();
    await expect(reel).toHaveAttribute("data-value", "9");
  });
});
