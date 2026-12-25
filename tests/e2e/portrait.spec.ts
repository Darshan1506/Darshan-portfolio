import { expect, type Locator, type Page, test } from "@playwright/test";

const portrait = (page: Page) =>
  page.getByRole("button", { name: "Portrait, colour it in" });
/** The coloured layer, revealed by a growing circular clip. */
const paint = (button: Locator) => button.locator("svg > g").first();

async function isColoured(button: Locator) {
  const clip = await paint(button).evaluate(
    (el) => getComputedStyle(el).clipPath,
  );
  return !clip.startsWith("circle(0");
}

async function scale(button: Locator) {
  return button.evaluate((el) => {
    const t = getComputedStyle(el).transform;
    if (t === "none") return 1;
    const [a = 1, b = 0] = t.slice(7, -1).split(",").map(Number);
    return Math.hypot(a, b);
  });
}

test("draws its lines in on load", async ({ page }) => {
  await page.goto("/");
  const animated = await portrait(page)
    .locator("svg > g")
    .nth(1)
    .evaluate((ink) =>
      [...ink.children].every((path) => path.getAnimations().length > 0),
    );
  expect(animated).toBe(true);
});

test("tap toggles the coloured, grown state with aria-pressed", async ({
  page,
}) => {
  await page.goto("/");
  const button = portrait(page);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  expect(await isColoured(button)).toBe(false);

  await button.click();
  await page.mouse.move(0, 0);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(700);
  expect(await isColoured(button)).toBe(true);
  expect(await scale(button)).toBeCloseTo(1.75, 2);

  await button.click();
  await page.mouse.move(0, 0);
  await expect(button).toHaveAttribute("aria-pressed", "false");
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

test("hover grows it, colours it in and winks", async ({ page }) => {
  await page.goto("/");
  const button = portrait(page);
  await button.hover();
  await page.waitForTimeout(700);
  expect(await scale(button)).toBeCloseTo(1.75, 2);
  expect(await isColoured(button)).toBe(true);
  const eyes = await button.evaluate((el) =>
    [...el.querySelectorAll("svg > g:last-child > path")]
      .slice(-2)
      .map((eye) => getComputedStyle(eye).opacity),
  );
  expect(eyes).toEqual(["0", "1"]);
});

test("reduced motion: colour appears without movement", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = portrait(page);
  const animated = await button
    .locator("svg > g")
    .nth(1)
    .evaluate((ink) =>
      [...ink.children].some((path) => path.getAnimations().length > 0),
    );
  expect(animated).toBe(false);

  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  expect(await isColoured(button)).toBe(true);
  expect(await scale(button)).toBe(1);
});
