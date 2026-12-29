import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { mumbaiInstant, themesAt } from "./helpers";

const pages = ["/", "/missing"];

/** WCAG 2.2 A and AA, plus axe's best practices (landmarks, headings). */
const TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "best-practice",
];

async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .analyze();
  // Readable on failure: rule, then the elements it found.
  return violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
}

async function open(page: Page, path: string, hour: number) {
  await page.clock.setFixedTime(mumbaiInstant(hour));
  await page.goto(path);
  // Let colour transitions between themes finish before measuring contrast.
  await page.waitForTimeout(700);
}

for (const path of pages) {
  for (const { hour, sky } of themesAt) {
    test(`${path} has no accessibility violations at ${sky}`, async ({
      page,
    }) => {
      await open(page, path, hour);
      await expect(page.locator("html")).toHaveAttribute("data-sky", sky);
      expect(await violations(page)).toEqual([]);
    });
  }
}

for (const { hour, sky } of themesAt) {
  test(`the painted portrait passes at ${sky}`, async ({ page }) => {
    await open(page, "/", hour);
    const portrait = page.getByRole("button", {
      name: "My portrait, paint it in",
    });
    await portrait.click();
    await expect(portrait).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(1100);
    expect(await violations(page)).toEqual([]);
  });
}

/**
 * Links inside running text are exempt from target size (WCAG 2.5.8): a
 * 44px box would cover the lines above and below.
 */
function isInlineInText(el: Element) {
  const block = el.closest("p, li, blockquote");
  return (
    el.tagName === "A" &&
    block !== null &&
    block.textContent?.trim() !== el.textContent?.trim()
  );
}

async function targetProblems(page: Page) {
  return page.evaluate(
    ([inlineSource]) => {
      const inline = new Function(`return ${inlineSource}`)() as (
        el: Element,
      ) => boolean;
      const found: string[] = [];
      const controls = document.querySelectorAll(
        'a[href], button, input, [tabindex]:not([tabindex="-1"])',
      );
      for (const el of controls) {
        // Skip what can't be seen or tapped, such as the folded player's
        // buttons (it opens on hover, tap or focus).
        if (
          inline(el) ||
          !el.checkVisibility({
            visibilityProperty: true,
            opacityProperty: true,
          })
        )
          continue;
        const box = el.getBoundingClientRect();
        const after = getComputedStyle(el, "::after");
        const grown = after.content !== "none" && after.position === "absolute";
        const w = Math.max(box.width, grown ? parseFloat(after.width) : 0);
        const h = Math.max(box.height, grown ? parseFloat(after.height) : 0);
        const name = (el.getAttribute("aria-label") ?? el.textContent ?? "")
          .trim()
          .slice(0, 30);
        if (w < 43.5 || h < 43.5) found.push(`${name}: ${w}×${h}`);
        // The edges of the tap area reach this control, not a neighbour.
        // Only small targets: big ones have room to spare. The slider
        // overlaps the scene's bottom edge, and "Back to now" overlaps the
        // slider's, as designed; both stay easy to hit.
        if (w > 120 || h > 120) continue;
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        for (const [x, y] of [
          [cx - w / 2 + 1, cy],
          [cx + w / 2 - 1, cy],
          [cx, cy - h / 2 + 1],
          [cx, cy + h / 2 - 1],
        ] as const) {
          if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
          const hit = document.elementFromPoint(x, y);
          if (hit && !el.contains(hit) && hit.closest("a, button, input"))
            found.push(`${name}: tap at ${x},${y} reaches another control`);
        }
      }
      return found;
    },
    [isInlineInText.toString()],
  );
}

for (const path of pages) {
  for (const width of [360, 1200]) {
    test(`${path} has 44px touch targets at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      expect(await targetProblems(page)).toEqual([]);
      if (path === "/") {
        // Moving the slider shows "Back to now" under it.
        await page.getByRole("slider", { name: /Time of day/ }).fill("3");
        await expect(
          page.getByRole("button", { name: "Back to now" }),
        ).toBeVisible();
        expect(await targetProblems(page)).toEqual([]);
      }
    });
  }
}

test("the open player's buttons keep the design's size, above WCAG AA's minimum", async ({
  page,
}) => {
  // The one exception to the 44px rule: the owner asked for the approved
  // design's sizes, and its controls sit side by side in a 38px pill.
  // WCAG 2.5.8 (AA) asks for 24px.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const pill = page.getByRole("group", { name: "Tunes on the cables" });
  await pill.scrollIntoViewIfNeeded();
  const box = await pill.boundingBox();
  if (!box) throw new Error("no player");
  await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2);
  const play = page.getByRole("button", { name: "Play" });
  await expect(play).toHaveCSS("opacity", "1");
  await expect(play).toHaveCSS("transform", "none");
  for (const [name, width] of [
    ["Previous tune", 28],
    ["Play", 32],
    ["Next tune", 28],
  ] as const) {
    const button = page.getByRole("button", { name, exact: true });
    const b = await button.boundingBox();
    if (!b) throw new Error(`no ${name}`);
    expect([b.width, b.height]).toEqual([width, 38]);
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(24);
    // A tap anywhere on it reaches it, not a neighbour.
    for (const [x, y] of [
      [b.x + 1, b.y + b.height / 2],
      [b.x + b.width - 1, b.y + b.height / 2],
      [b.x + b.width / 2, b.y + 1],
      [b.x + b.width / 2, b.y + b.height - 1],
    ]) {
      const hit = await page.evaluate(
        ([x, y]) =>
          document
            .elementFromPoint(x as number, y as number)
            ?.closest("button")
            ?.getAttribute("aria-label"),
        [x, y],
      );
      expect(hit).toBe(name);
    }
  }
});

for (const path of pages) {
  test(`${path} shows focus on every tab stop`, async ({ page }) => {
    await page.goto(path);
    // Every visible control, in reading order (no positive tabindex is used).
    const expected = await page
      .locator('a[href], button, input, [tabindex]:not([tabindex="-1"])')
      .evaluateAll((els) =>
        els
          .filter((el) => el.checkVisibility({ visibilityProperty: true }))
          .map((el) =>
            (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName)
              .trim()
              .slice(0, 30),
          ),
      );
    const seen: string[] = [];
    for (let i = 0; i < expected.length; i++) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const style = getComputedStyle(el);
        return {
          name: (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName)
            .trim()
            .slice(0, 30),
          outline: style.outlineStyle !== "none" ? style.outlineWidth : "none",
        };
      });
      expect(focus, `tab stop ${i + 1}`).not.toBeNull();
      if (!focus) break;
      expect(
        parseFloat(focus.outline),
        `focus ring on "${focus.name}"`,
      ).toBeGreaterThanOrEqual(2);
      seen.push(focus.name);
    }
    // Each control reached once, in reading order.
    expect(seen).toEqual(expected);
  });
}
