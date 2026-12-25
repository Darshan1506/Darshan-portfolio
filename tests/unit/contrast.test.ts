import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * WCAG AA contrast for every colour pair the site draws, in all four themes,
 * read from globals.css. The browser check (axe) covers most text; this also
 * covers what it can't measure: text beside the chart's SVG, the hold
 * button's two layered labels and the − and + buttons.
 */

const css = readFileSync(
  path.join(import.meta.dirname, "../../src/app/globals.css"),
  "utf8",
);

type Theme = Record<"bg" | "ink" | "mute" | "tile" | "line", string>;

function themeAt(selector: string): Theme {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf("}", start));
  const value = (name: string) => {
    const found = new RegExp(`--${name}:\\s*(#[0-9a-f]{3,6})`, "i").exec(
      block,
    )?.[1];
    if (!found) throw new Error(`--${name} missing in ${selector}`);
    return found;
  };
  return {
    bg: value("bg"),
    ink: value("ink"),
    mute: value("mute"),
    tile: value("tile"),
    line: value("line"),
  };
}

const themes: Record<string, Theme> = {
  day: themeAt(":root"),
  dawn: themeAt('[data-sky="dawn"]'),
  dusk: themeAt('[data-sky="dusk"]'),
  night: themeAt('[data-sky="night"]'),
};

function rgb(hex: string): [number, number, number] {
  const h = hex.slice(1);
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}

/** The hold button's label: white minus the colour behind it, as in the design. */
function inverse(hex: string): string {
  return `#${rgb(hex)
    .map((c) => (255 - c).toString(16).padStart(2, "0"))
    .join("")}`;
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

describe("contrast()", () => {
  it("matches the WCAG reference values", () => {
    expect(contrast("#000", "#fff")).toBeCloseTo(21, 5);
    expect(contrast("#767676", "#fff")).toBeCloseTo(4.54, 2);
  });
});

for (const [name, t] of Object.entries(themes)) {
  describe(`${name} theme`, () => {
    // Text needs 4.5:1 (AA, normal size).
    it.each([
      ["body text", t.ink, t.bg],
      ["muted text: role, nav, captions, clock", t.mute, t.bg],
      ["the price on the chart tile", t.ink, t.tile],
      ["− and + on their circles", t.ink, t.bg],
      ["the hold label, before the fill", inverse(t.bg), t.bg],
      ["the hold label, over the fill", inverse(t.ink), t.ink],
      ["the fallback hold label, before the fill", t.ink, t.bg],
      ["the fallback hold label, over the fill", t.bg, t.ink],
    ])("%s is at least 4.5:1", (_, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });

    // Controls and focus rings need 3:1 against what's around them (1.4.11).
    it.each([
      ["focus ring on the page", t.ink, t.bg],
      ["focus ring on a tile", t.ink, t.tile],
      ["slider track and thumb", t.ink, t.bg],
      ["the price line and its point", t.ink, t.tile],
      ["the hold fill against the button", t.ink, t.bg],
    ])("%s is at least 3:1", (_, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
    });
  });
}
