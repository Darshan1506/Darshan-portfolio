import { expect, type Locator, type Page, test } from "@playwright/test";

const portrait = (page: Page) =>
  page.getByRole("button", { name: "My portrait, paint it in" });
/** The sketch: the SVG's last group (the painting is the first). */
const lines = (button: Locator) => button.locator("svg > g").last();
/** The painting's layers, back to front. */
const LAYERS = [
  "/portrait/body.webp",
  "/portrait/head.webp",
  "/portrait/glasses.webp",
];
const fetched = (page: Page) =>
  page.evaluate(
    (layers) =>
      layers.every((layer) =>
        performance
          .getEntriesByType("resource")
          .some((entry) => entry.name.endsWith(layer)),
      ),
    LAYERS,
  );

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
    [...ink.querySelectorAll("path")].every(
      (path) => path.getAnimations().length > 0,
    ),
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
  const images = portrait(page).locator("image");
  await expect(images).toHaveCount(3);
  for (const [i, layer] of LAYERS.entries()) {
    await expect(images.nth(i)).toHaveAttribute("href", layer);
  }
  await expect.poll(() => fetched(page)).toBe(true);
  // Masked to nothing until painted.
  await expect(portrait(page).locator("svg > g").first()).toHaveAttribute(
    "mask",
    /url\(#/,
  );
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
  expect(await fetched(page)).toBe(true);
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
    const head = button.locator('image[href$="/head.webp"]');
    const top = await head.evaluate((el) => {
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
    [...ink.querySelectorAll("path")].some(
      (path) => path.getAnimations().length > 0,
    ),
  );
  expect(animated).toBe(false);

  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  expect(await painted(button)).toBe(1);
  expect(await scale(button)).toBe(1);
});

/* He is alive. These tests drive the timers with Playwright's clock, so a
   random blink never lands mid-test; CSS transitions still run in real time,
   hence the polls. */

/** Stops the page's clock just ahead (it runs on in real time between
 * steps otherwise): timers then fire only on runFor. */
async function freeze(page: Page) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 200);
}

/** The painted eyes, left then right: each is clipped to its own lid. */
const paintedEyes = (button: Locator) => button.locator("g:has(> clipPath)");
/** The sketch's eyes, left then right. */
const sketchEyes = (button: Locator) =>
  lines(button).locator("g:has(> ellipse)");

/** Whether an eye is shut: squashed to 5% of its height. */
const shut = (eye: Locator) =>
  eye.evaluate((el) => {
    const t = getComputedStyle(el).transform;
    if (t === "none") return false;
    const d = Number(t.slice(7, -1).split(",")[3]);
    return d < 0.1;
  });

/** The gaze variables on the button, as numbers (NaN when unset). */
const gaze = (button: Locator) =>
  button.evaluate((el) => ({
    x: parseFloat(el.style.getPropertyValue("--x")),
    y: parseFloat(el.style.getPropertyValue("--y")),
  }));

test("his eyes open after hover, once the face is painted, then blink", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await freeze(page);
  const button = portrait(page);
  const [left, right] = [
    paintedEyes(button).nth(0),
    paintedEyes(button).nth(1),
  ];
  await button.hover();
  // Still painting: the painted eyes are shut.
  await page.clock.runFor(500);
  expect(await shut(left)).toBe(true);
  expect(await shut(right)).toBe(true);
  // 760 ms in, the face is painted and he opens them.
  await page.clock.runFor(300);
  await expect.poll(() => shut(left)).toBe(false);
  expect(await shut(right)).toBe(false);
  // 420 ms later he blinks, both eyes in both layers, for 125 ms.
  await page.clock.runFor(450);
  await expect.poll(() => shut(left)).toBe(true);
  expect(await shut(right)).toBe(true);
  expect(await shut(sketchEyes(button).first())).toBe(true);
  await page.clock.runFor(150);
  await expect.poll(() => shut(left)).toBe(false);
  // Leaving shuts them again as the painting wipes away.
  await page.mouse.move(0, 0);
  await expect.poll(() => shut(left)).toBe(true);
});

test("a click winks: right eye shut, glasses lowered, eyebrows raised", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await freeze(page);
  const button = portrait(page);
  const [left, right] = [
    paintedEyes(button).nth(0),
    paintedEyes(button).nth(1),
  ];
  const lowered = () =>
    button
      .locator('g:has(> image[href$="/glasses.webp"])')
      .evaluate((el) =>
        parseFloat(getComputedStyle(el).transform.split(",")[5] ?? ""),
      );
  const raised = () =>
    button
      .locator("g:has(> path[stroke='#1d1440'])")
      .evaluate((el) =>
        parseFloat(getComputedStyle(el).transform.split(",")[5] ?? ""),
      );
  await button.hover();
  await page.clock.runFor(800);
  await expect.poll(() => shut(left)).toBe(false);

  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => shut(right)).toBe(true);
  expect(await shut(left)).toBe(false);
  await expect.poll(lowered).toBeCloseTo(3.6, 1);
  await expect.poll(raised).toBeCloseTo(-1.2, 1);

  // 620 ms later he opens it again.
  await page.clock.runFor(700);
  await expect.poll(() => shut(right)).toBe(false);
  // The glasses go back up, to where his gaze puts them.
  await expect.poll(lowered).toBeLessThan(1);
});

test("his gaze follows the cursor anywhere on the page", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/");
  const button = portrait(page);
  const box = await button.boundingBox();
  if (!box) throw new Error("no portrait");
  const eyeLevel = box.y + box.height * 0.38;

  await page.mouse.move(0, eyeLevel);
  expect((await gaze(button)).x).toBeLessThan(-0.4);
  await page.mouse.move(1190, eyeLevel);
  expect((await gaze(button)).x).toBeGreaterThanOrEqual(0.85);
  await page.mouse.move(box.x + box.width / 2, 790);
  const { x, y } = await gaze(button);
  expect(Math.abs(x)).toBeLessThan(0.05);
  expect(y).toBeGreaterThanOrEqual(0.85);
  // The eyes move most, the head least.
  await expect
    .poll(() =>
      sketchEyes(button)
        .first()
        .locator("ellipse")
        .evaluate((el) =>
          parseFloat(getComputedStyle(el).transform.split(",")[5] ?? ""),
        ),
    )
    .toBeGreaterThanOrEqual(0.85);
});

test("left alone, he glances around by himself", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await freeze(page);
  const button = portrait(page);
  expect(Number.isNaN((await gaze(button)).y)).toBe(true);
  // No cursor for 4 seconds (or a touch screen): the first glance comes with
  // the first random blink, 2.6 s in.
  await page.clock.runFor(2700);
  expect(Number.isNaN((await gaze(button)).y)).toBe(false);
});

test("reduced motion: no blinking, following or winking", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/");
  await freeze(page);
  const button = portrait(page);
  const [left, right] = [
    paintedEyes(button).nth(0),
    paintedEyes(button).nth(1),
  ];
  // Every class the button ever takes.
  await button.evaluate((el) => {
    const seen = new Set<string>();
    (window as unknown as { seen: Set<string> }).seen = seen;
    new MutationObserver(() => {
      for (const name of el.classList) seen.add(name);
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  });

  await page.mouse.move(0, 0);
  await page.mouse.move(600, 600);
  await button.hover();
  // The painting and his eyes appear at once.
  await page.clock.runFor(1);
  expect(await painted(button)).toBe(1);
  expect(await shut(left)).toBe(false);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  expect(await shut(right)).toBe(false);
  await page.clock.runFor(20_000);

  const { x, y } = await gaze(button);
  expect(Number.isNaN(x) && Number.isNaN(y)).toBe(true);
  const seen = await page.evaluate(() => [
    ...(window as unknown as { seen: Set<string> }).seen,
  ]);
  expect(seen.some((name) => /awake$/.test(name))).toBe(true);
  expect(seen.filter((name) => /(blink|wink)$/.test(name))).toEqual([]);
});
