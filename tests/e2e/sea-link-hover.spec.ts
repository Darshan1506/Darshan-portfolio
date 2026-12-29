/**
 * A mouse over the Sea Link before any click: the nearest cable glows and
 * small rings follow the pointer on the water. No sound, and it isn't a first
 * use: the hint and the opening are untouched.
 */
import { expect, type Page, test } from "@playwright/test";
import { cableEnds } from "../../src/features/sea-link/engine/cables";
import { createView } from "../../src/features/sea-link/engine/projection";
import { collectErrors, mumbaiInstant } from "./helpers";

const start = mumbaiInstant(12).getTime();

/** Counts AudioContexts, to show hovering makes no sound. */
const countAudio = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as {
      audioContexts: number;
      AudioContext: typeof AudioContext;
    };
    w.audioContexts = 0;
    const Original = w.AudioContext;
    w.AudioContext = class extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        w.audioContexts++;
      }
    };
  });
const audioContexts = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { audioContexts: number }).audioContexts,
  );

/** Opens the page on a stopped clock, the scene in view, the hour fixed. */
async function open(page: Page, reducedMotion: "reduce" | "no-preference") {
  await countAudio(page);
  await page.emulateMedia({ reducedMotion });
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 100);
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  await page.getByRole("slider", { name: /Time of day/ }).fill("12");
  const canvas = page.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  return { canvas, box };
}

/** The canvas's pixels, kept in the page to compare with later. */
const pixels = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    return Array.from(
      context.getImageData(0, 0, canvas.width, canvas.height).data,
    );
  });

/** Where two captures differ, in CSS px: the bounding box and pixel count. */
function differ(a: number[], b: number[], width: number, scale: number) {
  let [x0, x1, y0, y1, count] = [Infinity, -Infinity, Infinity, -Infinity, 0];
  for (let i = 0; i < a.length; i += 4) {
    const d =
      Math.abs((a[i] ?? 0) - (b[i] ?? 0)) +
      Math.abs((a[i + 1] ?? 0) - (b[i + 1] ?? 0)) +
      Math.abs((a[i + 2] ?? 0) - (b[i + 2] ?? 0));
    if (d < 12) continue;
    const p = i / 4;
    const [x, y] = [(p % width) / scale, Math.floor(p / width) / scale];
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    count++;
  }
  return { x0, x1, y0, y1, count };
}

const sizeOf = (page: Page) =>
  page.locator("canvas").evaluate((c: HTMLCanvasElement) => ({
    width: c.width,
    height: c.height,
    scale: c.width / c.clientWidth,
  }));

test("the cable under the mouse glows, without a sound, until it leaves", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const { box } = await open(page, "reduce");
  const size = await sizeOf(page);
  const view = createView(size.width, size.height, size.scale);
  const [a, b] = cableEnds(view, { s: 1, i: 24 });
  const mid = {
    x: box.x + (a[0] + b[0]) / 2 / size.scale,
    y: box.y + (a[1] + b[1]) / 2 / size.scale,
  };

  // Start on the sky, then move onto the cable.
  await page.mouse.move(box.x + 8, box.y + 8);
  const before = await pixels(page);
  await page.mouse.move(mid.x, mid.y);
  const lit = differ(before, await pixels(page), size.width, size.scale);

  // Only that cable changed: everything inside its own span on screen.
  const ends = [a, b].map(([x, y]) => [x / size.scale, y / size.scale]);
  const xs = ends.map((e) => e[0] as number);
  const ys = ends.map((e) => e[1] as number);
  expect(lit.count).toBeGreaterThan(40);
  expect(lit.x0).toBeGreaterThanOrEqual(Math.min(...xs) - 3);
  expect(lit.x1).toBeLessThanOrEqual(Math.max(...xs) + 3);
  expect(lit.y0).toBeGreaterThanOrEqual(Math.min(...ys) - 3);
  expect(lit.y1).toBeLessThanOrEqual(Math.max(...ys) + 3);

  // Leaving the canvas puts it back exactly as it was.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 120);
  expect(differ(before, await pixels(page), size.width, size.scale).count).toBe(
    0,
  );

  // Hovering is not a touch: no sound, and the hint is still there.
  expect(await audioContexts(page)).toBe(0);
  await expect(
    page.getByText("Tap the water to sail, touch the cables to play"),
  ).toHaveCSS("opacity", "1");
  expect(errors).toEqual([]);
});

test("small rings follow the mouse over the water", async ({ browser }) => {
  // Two visits on the same stopped clock: one with the mouse passing over the
  // water, one without. They differ only where the mouse went.
  const visits = await Promise.all(
    [0, 1].map(async () => {
      const page = await browser.newPage();
      const { box } = await open(page, "no-preference");
      return { page, box };
    }),
  );
  const [still, moved] = visits as [
    (typeof visits)[number],
    (typeof visits)[number],
  ];
  const { box } = moved;
  // The same tap on both first: the boat sails far to the right, so both
  // draw at the full frame rate throughout and only the rings differ.
  for (const visit of visits) {
    await visit.page.mouse.click(
      box.x + box.width * 0.9,
      box.y + box.height * 0.8,
    );
  }
  const y = box.y + box.height * 0.88;
  const path = [0.3, 0.38, 0.46, 0.54].map((k) => box.x + box.width * k);
  // Straight to the start (one move), then along the water in small steps.
  await moved.page.mouse.move(path[0] as number, y);
  for (const x of path) await moved.page.mouse.move(x, y, { steps: 4 });
  for (const visit of visits) await visit.page.clock.runFor(800);

  const size = await sizeOf(moved.page);
  const rings = differ(
    await pixels(still.page),
    await pixels(moved.page),
    size.width,
    size.scale,
  );
  expect(rings.count).toBeGreaterThan(30);
  // Around the path the mouse took, and nowhere else.
  const pad = 80;
  expect(rings.x0).toBeGreaterThan(box.width * 0.3 - pad);
  expect(rings.x1).toBeLessThan(box.width * 0.54 + pad);
  expect(rings.y0).toBeGreaterThan(box.height * 0.7);

  expect(await audioContexts(moved.page)).toBe(0);
  for (const visit of visits) await visit.page.close();
});

test("with reduced motion, the mouse leaves no rings", async ({ page }) => {
  const { box } = await open(page, "reduce");
  const size = await sizeOf(page);
  await page.mouse.move(box.x + 8, box.y + box.height * 0.88);
  const before = await pixels(page);
  for (const k of [0.3, 0.4, 0.5, 0.6]) {
    await page.mouse.move(box.x + box.width * k, box.y + box.height * 0.88, {
      steps: 4,
    });
  }
  await page.clock.runFor(800);
  expect(differ(before, await pixels(page), size.width, size.scale).count).toBe(
    0,
  );
});
