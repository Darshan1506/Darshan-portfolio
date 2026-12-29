/**
 * The music player: a pill at the right end of the line under the scene,
 * playing tunes on the bridge's cables.
 */
import { expect, type Page, test } from "@playwright/test";
import { collectErrors } from "./helpers";

/** Counts AudioContexts and bar jumps, and keeps the recording's element. */
const watch = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as {
      audioContexts: number;
      jumps: number;
      media: HTMLMediaElement | null;
      AudioContext: typeof AudioContext;
    };
    w.audioContexts = 0;
    w.jumps = 0;
    w.media = null;
    const Original = w.AudioContext;
    w.AudioContext = class extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        w.audioContexts++;
      }
    };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.tagName === "I") w.jumps++;
      return animate.apply(this, args);
    };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      w.media = this;
      return play.call(this);
    };
  });
const read = <K extends "audioContexts" | "jumps">(page: Page, key: K) =>
  page.evaluate(
    (key) => (window as unknown as Record<string, number>)[key] ?? 0,
    key,
  );

const pill = (page: Page) =>
  page.getByRole("group", { name: "Tunes on the cables" });
const player = (page: Page) => page.locator("[data-player]");
const name = (page: Page) => pill(page).locator("[aria-live]");
const button = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });

async function open(page: Page, width = 1200, height = 900) {
  await watch(page);
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await page.waitForSelector("[data-ready]");
  await pill(page).scrollIntoViewIfNeeded();
}

/** Moves the mouse onto the folded pill, which opens it. */
async function hover(page: Page) {
  const box = await pill(page).boundingBox();
  if (!box) throw new Error("no player");
  await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2);
  await expect(player(page)).toHaveAttribute("data-open", "");
}

test("rests as a small pill: the cover and a play icon", async ({ page }) => {
  await open(page);
  const tune = await player(page).boundingBox();
  const box = await pill(page).boundingBox();
  expect(tune && [tune.width, tune.height]).toEqual([68, 44]);
  expect(box && [box.width, box.height]).toEqual([240, 38]);
  // The pill is clipped to its right 68px until it opens.
  await expect(pill(page)).toHaveCSS(
    "clip-path",
    "inset(0px 0px 0px 172px round 19px)",
  );
  await expect(name(page)).toHaveText("Slow orbit");
  await expect(name(page)).toHaveCSS("opacity", "0");
  await expect(player(page)).not.toHaveAttribute("data-open");
});

test("opens on hover over what is beside it, moving nothing, and folds on leave", async ({
  page,
}) => {
  await open(page);
  const time = page.getByText(/^Mumbai/).filter({ visible: true });
  const before = await time.boundingBox();
  await hover(page);
  await expect(pill(page)).toHaveCSS("clip-path", "inset(0px round 19px)");
  await expect(name(page)).toHaveCSS("opacity", "1");
  expect(await time.boundingBox()).toEqual(before);
  expect(await player(page).boundingBox()).toMatchObject({ width: 68 });
  await page.mouse.move(10, 10);
  await expect(player(page)).not.toHaveAttribute("data-open");
});

test("no AudioContext before play; play plays, pause pauses", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await open(page);
  await hover(page);
  await page.waitForTimeout(500);
  expect(await read(page, "audioContexts")).toBe(0);

  await button(page, "Play").click();
  await expect(player(page)).toHaveAttribute("data-on", "");
  await expect(button(page, "Pause")).toBeVisible();
  expect(await read(page, "audioContexts")).toBe(1);
  // The notes ring the cables and lift the bars.
  await expect.poll(() => read(page, "jumps")).toBeGreaterThan(2);
  // The progress ring moves on.
  const arc = pill(page).locator('[class*="arc"]');
  const left = () =>
    arc.evaluate((el) =>
      Number(getComputedStyle(el).getPropertyValue("--left")),
    );
  const first = await left();
  await expect.poll(left).toBeLessThan(first);

  await button(page, "Pause").click();
  await expect(player(page)).not.toHaveAttribute("data-on");
  const jumps = await read(page, "jumps");
  await page.waitForTimeout(800);
  expect(await read(page, "jumps")).toBe(jumps);
  expect(errors).toEqual([]);
});

test("next and previous move through the tunes, and previous restarts after 3 s", async ({
  page,
}) => {
  await open(page);
  await hover(page);
  await button(page, "Next tune").click();
  await expect(name(page)).toHaveText("Ode to Joy");
  await expect(pill(page)).toHaveAttribute("title", "Ode to Joy, Beethoven");
  await button(page, "Previous tune").click();
  await expect(name(page)).toHaveText("Slow orbit");
  await button(page, "Previous tune").click();
  await expect(name(page)).toHaveText("My music");
  await expect(pill(page)).toHaveAttribute(
    "title",
    "My music, Darshan Rajpurohit",
  );
  await button(page, "Next tune").click();
  await expect(name(page)).toHaveText("Slow orbit");

  await button(page, "Play").click();
  await page.waitForTimeout(3600);
  await button(page, "Previous tune").click();
  // Back to the start of the same tune, still playing.
  await expect(name(page)).toHaveText("Slow orbit");
  await expect(player(page)).toHaveAttribute("data-on", "");
  await button(page, "Previous tune").click();
  await expect(name(page)).toHaveText("My music");
});

test("pressing next quickly leaves one name and one cover", async ({
  page,
}) => {
  await open(page);
  await hover(page);
  const next = button(page, "Next tune");
  for (let i = 0; i < 7; i++) await next.click({ delay: 5 });
  await expect(name(page)).toHaveText("Symphony No. 5");
  await expect(name(page).locator("span")).toHaveCount(1);
  await expect(pill(page).locator("[aria-hidden] > span > svg")).toHaveCount(1);
});

test("My music, the owner's own, loads only when played and plays", async ({
  page,
}) => {
  const music: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/music/")) music.push(r.url());
  });
  await open(page);
  await hover(page);
  await button(page, "Previous tune").click();
  await expect(name(page)).toHaveText("My music");
  await page.waitForTimeout(500);
  expect(music).toEqual([]);

  await button(page, "Play").click();
  await expect.poll(() => music.length).toBeGreaterThan(0);
  expect(music[0]).toMatch(/\/music\/my-music\.m4a$/);
  const playing = () =>
    page.evaluate(() => {
      const m = (window as unknown as { media: HTMLMediaElement | null }).media;
      return m ? m.currentTime : 0;
    });
  await expect.poll(playing, { timeout: 10_000 }).toBeGreaterThan(0.5);
  // Its beats ring the cables.
  await expect.poll(() => read(page, "jumps")).toBeGreaterThan(0);
  await button(page, "Pause").click();
  await expect(player(page)).not.toHaveAttribute("data-on");
});

test("pressing play counts as touching the scene: no opening, no hint", async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  await hover(page);
  await button(page, "Play").click();
  await expect(page.locator("[data-ready]")).toHaveAttribute(
    "data-opening",
    "ended",
  );
  await page.clock.runFor(15_000);
  await expect(
    page.getByText("Tap the water to sail, touch the cables to play"),
  ).toHaveCSS("opacity", "0");
});

test("stops when the tab is hidden", async ({ page }) => {
  await open(page);
  await hover(page);
  await button(page, "Play").click();
  await expect(player(page)).toHaveAttribute("data-on", "");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true });
    Object.defineProperty(document, "visibilityState", { value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(player(page)).not.toHaveAttribute("data-on");
});

test("opens for the keyboard, with visible focus", async ({ page }) => {
  await open(page);
  await page.getByRole("slider", { name: /Time of day/ }).focus();
  // From the slider, Tab reaches the player's first button.
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    if (
      await button(page, "Previous tune").evaluate(
        (el) => el === document.activeElement,
      )
    )
      break;
  }
  await expect(button(page, "Previous tune")).toBeFocused();
  await expect(player(page)).toHaveAttribute("data-open", "");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(player(page)).toHaveAttribute("data-on", "");
  await page.keyboard.press("Enter");
  await expect(player(page)).not.toHaveAttribute("data-on");
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true });

  test("a tap opens it and plays; it folds 2.8 s after the last tap", async ({
    page,
  }) => {
    await page.clock.install();
    await open(page, 390, 844);
    await page.getByRole("slider", { name: /Time of day/ }).fill("8");
    const now = button(page, "Back to now");
    await expect(now).toBeVisible();
    const box = await pill(page).boundingBox();
    if (!box) throw new Error("no player");
    // Stop the clock, so only runFor moves the page's timers on.
    const now0 = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now0 + 500);
    await page.touchscreen.tap(box.x + box.width - 30, box.y + box.height / 2);
    await expect(player(page)).toHaveAttribute("data-open", "");
    await expect(player(page)).toHaveAttribute("data-on", "");
    // The open pill reaches over "Back to now", which steps aside.
    await expect(now).toHaveCSS("opacity", "0");
    await page.clock.runFor(2700);
    await expect(player(page)).toHaveAttribute("data-open", "");
    await page.clock.runFor(200);
    await expect(player(page)).not.toHaveAttribute("data-open");
    await expect(player(page)).toHaveAttribute("data-on", "");
    await expect(now).toHaveCSS("opacity", "1");
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("still plays, without the bars jumping", async ({ page }) => {
    await open(page);
    await hover(page);
    await button(page, "Play").click();
    await expect(player(page)).toHaveAttribute("data-on", "");
    await page.waitForTimeout(1500);
    expect(await read(page, "jumps")).toBe(0);
    await button(page, "Next tune").click();
    await expect(name(page)).toHaveText("Ode to Joy");
    await expect(name(page).locator("span")).toHaveCount(1);
  });
});

test("Back to now sits beside the time, only once the slider has moved", async ({
  page,
}) => {
  await open(page);
  const now = button(page, "Back to now");
  await expect(now).toBeHidden();
  await page.getByRole("slider", { name: /Time of day/ }).fill("3");
  await expect(now).toBeVisible();
  const time = await page
    .getByText(/^Mumbai/)
    .filter({ visible: true })
    .boundingBox();
  const at = await now.boundingBox();
  if (!time || !at) throw new Error("missing");
  expect(at.x - (time.x + time.width)).toBeGreaterThanOrEqual(17);
  expect(
    Math.abs(at.y + at.height / 2 - (time.y + time.height / 2)),
  ).toBeLessThan(2);
});
