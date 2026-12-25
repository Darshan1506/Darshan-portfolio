import { expect, type Page, test } from "@playwright/test";
import { collectErrors, mumbaiInstant } from "./helpers";

/** A cheap fingerprint of the canvas pixels. */
const canvasHash = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    if (!canvas) return "";
    const data = canvas
      .getContext("2d")
      ?.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 0;
    if (data)
      for (let i = 0; i < data.length; i += 7)
        hash = (hash * 31 + (data[i] ?? 0)) | 0;
    return String(hash);
  });

/** Whether the scene changes over a short wait. */
async function isAnimating(page: Page) {
  const before = await canvasHash(page);
  await page.waitForTimeout(300);
  return (await canvasHash(page)) !== before;
}

test("draws the scene", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  const painted = await page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const data = canvas
      ?.getContext("2d")
      ?.getImageData(0, 0, canvas.width, canvas.height).data;
    if (!data) return 0;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]) opaque++;
    return opaque / (data.length / 4);
  });
  expect(painted).toBeGreaterThan(0.8);
  expect(errors).toEqual([]);
});

test("the slider redraws the scene", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(mumbaiInstant(12));
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  const noon = await canvasHash(page);
  await page.getByRole("slider", { name: /Time of day/ }).fill("22");
  expect(await canvasHash(page)).not.toBe(noon);
});

/**
 * Finds the sun or moon by its colour above the horizon and returns its
 * centre, and the slider thumb's centre, in CSS px from the canvas edge.
 */
async function orbAndThumb(page: Page, color: [number, number, number]) {
  return page.evaluate((target) => {
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const slider = document.querySelector(
      'input[type="range"]',
    ) as HTMLInputElement;
    const { width, height } = canvas;
    const data = canvas
      .getContext("2d")
      ?.getImageData(0, 0, width, height).data;
    if (!data) return null;
    let sum = 0;
    let count = 0;
    for (let y = 0; y < height * 0.7; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const distance =
          Math.abs((data[i] ?? 0) - target[0]) +
          Math.abs((data[i + 1] ?? 0) - target[1]) +
          Math.abs((data[i + 2] ?? 0) - target[2]);
        if (distance < 12 && data[i + 3] === 255) {
          sum += x;
          count++;
        }
      }
    }
    const scale = width / canvas.clientWidth;
    const c = canvas.getBoundingClientRect();
    const s = slider.getBoundingClientRect();
    const value = Number(slider.value);
    return {
      orb: sum / count / scale,
      thumb: s.left - c.left + 6.5 + ((s.width - 13) * value) / 23.98,
      count,
    };
  }, color);
}

// The moon is measured because it sits in clear sky; by day the stay cables
// cross the sun's disc and skew a colour-based centre. Sun and moon share the
// same x formula, which tests/unit/sky.test.ts checks for every hour.
const MOON: [number, number, number] = [239, 234, 218];
for (const width of [390, 1200]) {
  for (const hour of [3, 21]) {
    test(`the moon sits above the slider thumb at ${hour}:00, ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await page.waitForSelector("[data-ready]");
      await page
        .getByRole("slider", { name: /Time of day/ })
        .fill(String(hour));
      const found = await orbAndThumb(page, MOON);
      expect(found?.count).toBeGreaterThan(200);
      expect(Math.abs((found?.orb ?? 0) - (found?.thumb ?? 0))).toBeLessThan(
        1.5,
      );
    });
  }
}

test("pauses when scrolled off screen", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  expect(await isAnimating(page)).toBe(true);

  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  expect(await isAnimating(page)).toBe(false);

  await page.locator("canvas").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  expect(await isAnimating(page)).toBe(true);
});

test("pauses while the tab is hidden", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  const setVisibility = (state: "hidden" | "visible") =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", {
        value,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);

  await setVisibility("hidden");
  expect(await isAnimating(page)).toBe(false);
  await setVisibility("visible");
  expect(await isAnimating(page)).toBe(true);
});

test("reduced motion: one still frame, redrawn when the slider moves", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  expect(await isAnimating(page)).toBe(false);

  const before = await canvasHash(page);
  await page.getByRole("slider", { name: /Time of day/ }).fill("20");
  expect(await canvasHash(page)).not.toBe(before);
  expect(await isAnimating(page)).toBe(false);
});

test("shows a still image when the canvas can't draw", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.clock.setFixedTime(mumbaiInstant(22));
  await page.goto("/");
  await expect(page.locator("[data-failed]")).toHaveCount(1);
  // Nothing to sail: the canvas leaves the tab order and the hint goes.
  await expect(page.locator("canvas")).toHaveAttribute("tabindex", "-1");
  await expect(page.getByRole("application")).toHaveCount(0);
  await expect(page.getByText("Tap the water to sail")).toBeHidden();

  const still = page.locator("[data-failed] > div[aria-hidden]").first();
  await expect(still).toBeVisible();
  await expect(still).toHaveCSS("background-image", /sea-link\/night\.webp/);
  const size = await still.boundingBox();
  const canvas = await page.locator("canvas").boundingBox();
  expect(size).toEqual(canvas);

  // The slider still sets the theme, and the still image follows it.
  await page.getByRole("slider", { name: /Time of day/ }).fill("12");
  await expect(still).toHaveCSS("background-image", /sea-link\/day\.webp/);
  expect(errors).toEqual([]);
});

test("shows the still image without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  // With scripting off, the <noscript> still is parsed as real markup.
  const shown = await page.evaluate(() =>
    [...document.querySelectorAll('div[aria-hidden="true"]')].some((el) => {
      const style = getComputedStyle(el);
      return (
        style.display === "block" &&
        style.backgroundImage.includes("sea-link/day.webp") &&
        el.getBoundingClientRect().height > 200
      );
    }),
  );
  expect(shown).toBe(true);
  await context.close();
});

test("does not download the still images when the canvas works", async ({
  page,
}) => {
  const stills: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/sea-link/")) stills.push(request.url());
  });
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  await page.waitForLoadState("networkidle");
  expect(stills).toEqual([]);
});
