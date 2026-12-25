import { expect, type Locator, type Page, test } from "@playwright/test";

const portrait = (page: Page) =>
  page.getByRole("button", { name: "My portrait, paint it in" });
const lines = (button: Locator) => button.locator("svg > g").first();

/** How far the brush strokes have painted: 1 when every stroke is down. */
async function painted(button: Locator) {
  return button.evaluate((el) => {
    const strokes = [...el.querySelectorAll("mask path")];
    const done = strokes.filter(
      (path) => parseFloat(getComputedStyle(path).strokeDashoffset) === 0,
    );
    return done.length / strokes.length;
  });
}

async function scale(button: Locator) {
  return button.evaluate((el) => {
    const t = getComputedStyle(el).transform;
    if (t === "none") return 1;
    const [a = 1, b = 0] = t.slice(7, -1).split(",").map(Number);
    return Math.hypot(a, b);
  });
}

const linesOpacity = (button: Locator) =>
  lines(button).evaluate((el) => getComputedStyle(el).opacity);

test("draws its lines in on load, in the theme's ink colour", async ({
  page,
}) => {
  await page.goto("/");
  const button = portrait(page);
  const animated = await lines(button).evaluate((ink) =>
    [...ink.children].every((path) => path.getAnimations().length > 0),
  );
  expect(animated).toBe(true);
  const [stroke, ink] = await lines(button).evaluate((el) => [
    getComputedStyle(el).stroke,
    getComputedStyle(document.body).color,
  ]);
  expect(stroke).toBe(ink);
  expect(await painted(button)).toBe(0);
  const box = await button.boundingBox();
  expect(box?.width).toBe(76);
});

test("loads the painting on idle, before any hover", async ({ page }) => {
  await page.goto("/");
  const image = portrait(page).locator("image");
  await expect(image).toHaveAttribute("href", "/portrait.webp");
  await expect
    .poll(() =>
      page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some((entry) => entry.name.endsWith("/portrait.webp")),
      ),
    )
    .toBe(true);
  // Masked to nothing until painted.
  await expect(image).toHaveAttribute("mask", /url\(#/);
});

test("tap toggles the painted, grown state with aria-pressed", async ({
  page,
}) => {
  await page.goto("/");
  const button = portrait(page);
  await expect(button).toHaveAttribute("aria-pressed", "false");

  await button.click();
  await page.mouse.move(0, 0);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1100);
  expect(await painted(button)).toBe(1);
  expect(await scale(button)).toBeCloseTo(1.95, 2);
  expect(await linesOpacity(button)).toBe("0");

  await button.click();
  await page.mouse.move(0, 0);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(600);
  expect(await painted(button)).toBe(0);
  expect(await linesOpacity(button)).toBe("1");
});

test("Enter and Space toggle it from the keyboard", async ({ page }) => {
  await page.goto("/");
  const button = portrait(page);
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

test("hover grows it and paints it in, stroke by stroke from the bottom", async ({
  page,
}) => {
  await page.goto("/");
  const button = portrait(page);
  await button.hover();
  // Partway: the lower strokes are down, the top ones not yet (stroke i
  // finishes at 60 + 75i + 340 ms: the first at 400 ms, the last at 925).
  await page.waitForTimeout(600);
  const partway = await painted(button);
  expect(partway).toBeGreaterThan(0);
  expect(partway).toBeLessThan(1);
  await page.waitForTimeout(700);
  expect(await scale(button)).toBeCloseTo(1.95, 2);
  expect(await painted(button)).toBe(1);
  expect(await linesOpacity(button)).toBe("0");
  // Hovered straight after load, the painting was fetched for it, not left blank.
  const loaded = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .some((entry) => entry.name.endsWith("/portrait.webp")),
  );
  expect(loaded).toBe(true);
});

test("the grown portrait stays on screen", async ({ page }) => {
  for (const width of [360, 1200]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const button = portrait(page);
    await button.click();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(700);
    // The painting's visible top (the hair, 6% down the image) is below the
    // top of the page.
    const top = await button.locator("image").evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.top + box.height * 0.06;
    });
    expect(top).toBeGreaterThanOrEqual(0);
  }
});

test("reduced motion: the painting appears without movement", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = portrait(page);
  const animated = await lines(button).evaluate((ink) =>
    [...ink.children].some((path) => path.getAnimations().length > 0),
  );
  expect(animated).toBe(false);

  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  expect(await painted(button)).toBe(1);
  expect(await scale(button)).toBe(1);
});
