/**
 * Playing with the Sea Link: sailing the boat and plucking the cables.
 *
 * Motion is reduced so the water holds still and only the visitor's actions
 * change the picture, and the clock is Playwright's, so every run is the same.
 * The boat is found by comparing the canvas with how it looked before.
 */
import { expect, type Page, test } from "@playwright/test";
import { cableEnds } from "../../src/features/sea-link/engine/cables";
import { createView } from "../../src/features/sea-link/engine/projection";
import { collectErrors, mumbaiInstant } from "./helpers";

const start = mumbaiInstant(12).getTime();

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 1000);
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  // Leave live time, so the light doesn't change as the minutes pass.
  await page.getByRole("slider", { name: /Time of day/ }).fill("12");
  await page.locator("canvas").scrollIntoViewIfNeeded();
});

/** Remembers the canvas as it is now, to compare with later. */
const remember = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    (window as unknown as { before: Uint8ClampedArray }).before = data;
  });

/**
 * Where the canvas differs from what was remembered, in CSS px from its top
 * left: the bounding box, and how many pixels changed inside an optional area.
 */
const changes = (
  page: Page,
  area?: { x0: number; x1: number; y0: number; y1: number },
) =>
  page.evaluate((area) => {
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const { width, height } = canvas;
    const now = context.getImageData(0, 0, width, height).data;
    const before = (window as unknown as { before: Uint8ClampedArray }).before;
    const scale = width / canvas.clientWidth;
    let [x0, x1, y0, y1, inside] = [
      Infinity,
      -Infinity,
      Infinity,
      -Infinity,
      0,
    ];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const d =
          Math.abs((now[i] ?? 0) - (before[i] ?? 0)) +
          Math.abs((now[i + 1] ?? 0) - (before[i + 1] ?? 0)) +
          Math.abs((now[i + 2] ?? 0) - (before[i + 2] ?? 0));
        if (d < 24) continue;
        const [cx, cy] = [x / scale, y / scale];
        x0 = Math.min(x0, cx);
        x1 = Math.max(x1, cx);
        y0 = Math.min(y0, cy);
        y1 = Math.max(y1, cy);
        if (
          area &&
          cx >= area.x0 &&
          cx <= area.x1 &&
          cy >= area.y0 &&
          cy <= area.y1
        ) {
          inside++;
        }
      }
    }
    return { x0, x1, y0, y1, inside, centre: (x0 + x1) / 2 };
  }, area);

test("tapping the water sails the boat there", async ({ page }) => {
  const errors = collectErrors(page);
  const canvas = page.locator("canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  await remember(page);

  const tap = { x: box.width * 0.72, y: box.height * 0.86 };
  await canvas.click({ position: tap });
  // Long enough to get there, slow down, and let the ripples and wake fade.
  await page.clock.runFor(30_000);

  // It stops near the spot, drifting on a little with its own weight.
  const moved = await changes(page, {
    x0: tap.x - 200,
    x1: tap.x + 200,
    y0: tap.y - 80,
    y1: tap.y + 40,
  });
  expect(moved.inside).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

test("the arrow keys sail the boat when the scene has focus", async ({
  page,
}) => {
  const canvas = page.locator("canvas");
  await canvas.focus();
  await expect(canvas).toBeFocused();

  const sail = async (key: string) => {
    await remember(page);
    await page.keyboard.down(key);
    await page.clock.runFor(4000);
    await page.keyboard.up(key);
    await page.clock.runFor(15_000);
    return changes(page);
  };
  // Each comparison spans the boat's old and new places, so while it keeps
  // going right, each span's centre is further right than the last.
  const first = await sail("ArrowRight");
  expect(first.x1 - first.x0).toBeGreaterThan(30);
  const second = await sail("ArrowRight");
  expect(second.centre).toBeGreaterThan(first.centre + 10);

  const back = await sail("ArrowLeft");
  expect(back.x1 - back.x0).toBeGreaterThan(30);
});

test("arrow keys don't scroll the page while sailing", async ({ page }) => {
  await page.locator("canvas").focus();
  const before = await page.evaluate(() => scrollY);
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test("the hint fades after the first tap", async ({ page }) => {
  const hint = page.getByText(
    "Tap the water to sail, touch the cables to play",
  );
  await expect(hint).toHaveCSS("opacity", "1");
  const canvas = page.locator("canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.9 } });
  await expect(hint).toHaveCSS("opacity", "0");
});

test("plays a note only when a cable is touched", async ({ page }) => {
  await page.evaluate(() => {
    const w = window as unknown as { audioContexts: number };
    w.audioContexts = 0;
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(options?: AudioContextOptions) {
        super(options);
        w.audioContexts++;
      }
    };
  });
  const count = () =>
    page.evaluate(
      () => (window as unknown as { audioContexts: number }).audioContexts,
    );

  const canvas = page.locator("canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  await canvas.click({ position: { x: box.width * 0.6, y: box.height * 0.9 } });
  await canvas.focus();
  await page.keyboard.press("ArrowUp");
  expect(await count()).toBe(0);

  // Halfway along one of the near cables east of the pylons.
  const size = await canvas.evaluate((c: HTMLCanvasElement) => ({
    width: c.width,
    height: c.height,
    scale: c.width / c.clientWidth,
  }));
  const view = createView(size.width, size.height, size.scale);
  const [a, b] = cableEnds(view, { s: 1, i: 24 });
  await remember(page);
  await canvas.click({
    position: {
      x: (a[0] + b[0]) / 2 / size.scale,
      y: (a[1] + b[1]) / 2 / size.scale,
    },
  });
  expect(await count()).toBe(1);
  // The cable vibrates.
  await page.clock.runFor(200);
  const plucked = await changes(page);
  expect(plucked.x1).toBeGreaterThan(plucked.x0);
});
