/**
 * The opening: three taps on the water with the boat following each, then
 * the hint. The scene marks its progress on [data-ready] as data-opening:
 * "waiting", "1" to "3" as each tap lands, "hint", "ended" (cut short by the
 * visitor) or "off" (none). Playwright's clock drives the timers.
 */
import { expect, type Page, test } from "@playwright/test";
import { collectErrors, mumbaiInstant } from "./helpers";

const start = mumbaiInstant(12).getTime();
const HINT = "Tap the water to sail, touch the cables to play";

const scene = (page: Page) => page.locator("[data-ready]");
const opening = (page: Page) => scene(page).getAttribute("data-opening");
const hintOpacity = (page: Page) =>
  page
    .getByText(HINT)
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity));

/** Counts AudioContexts, so we know the opening makes no sound. */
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

test.beforeEach(async ({ page }) => {
  await countAudio(page);
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 100);
});

test("the opening plays once: three taps, the boat following, then the hint", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  await page.locator("canvas").scrollIntoViewIfNeeded();
  expect(await opening(page)).toBe("waiting");
  // The hint waits for the opening.
  expect(await hintOpacity(page)).toBe(0);

  // 2 s after load, then every 2.7 s.
  await page.clock.runFor(2100);
  expect(await opening(page)).toBe("1");
  await page.clock.runFor(2700);
  expect(await opening(page)).toBe("2");
  await page.clock.runFor(2700);
  expect(await opening(page)).toBe("3");
  expect(await hintOpacity(page)).toBe(0);
  // The hint at 8.5 s (10.5 s after load), fading in.
  await page.clock.runFor(3100);
  expect(await opening(page)).toBe("hint");
  await page.clock.runFor(1000);
  await expect.poll(() => hintOpacity(page)).toBe(1);

  // Once per load: nothing more, ever.
  await page.clock.runFor(60_000);
  expect(await opening(page)).toBe("hint");
  // The cables did nothing by themselves: no sound.
  expect(await audioContexts(page)).toBe(0);
  expect(errors).toEqual([]);
});

test("a tap during the opening ends it for good and keeps the hint hidden", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  const canvas = page.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(2500);
  expect(await opening(page)).toBe("1");

  // A tap on the water, low and to the left.
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas");
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.9);
  expect(await opening(page)).toBe("ended");

  await page.clock.runFor(60_000);
  expect(await opening(page)).toBe("ended");
  expect(await hintOpacity(page)).toBe(0);
});

test("an arrow key on the scene ends it too", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  await page.locator("canvas").focus();
  await page.keyboard.press("ArrowRight");
  expect(await opening(page)).toBe("ended");
  await page.clock.runFor(60_000);
  expect(await opening(page)).toBe("ended");
  expect(await hintOpacity(page)).toBe(0);
});

test("no opening with reduced motion: the hint shows straight away", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  expect(await opening(page)).toBe("off");
  expect(await hintOpacity(page)).toBe(1);
  await page.clock.runFor(60_000);
  expect(await opening(page)).toBe("off");
});
