import { expect, test } from "@playwright/test";
import { site } from "../../src/content/site";

for (const path of ["/", "/missing"]) {
  for (const width of [360, 390, 720, 1200]) {
    test(`no sideways scroll on ${path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const scrollWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scrollWidth).toBeLessThanOrEqual(width);
    });
  }
}

/** Elements whose content spills past their own box or the viewport. */
const spills = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const vw = document.documentElement.clientWidth;
    for (const el of document.querySelectorAll("body *")) {
      // The scene is full-bleed by design; its wrappers are checked through
      // their other children.
      if (el.closest("canvas, svg, pre, [aria-hidden='true'], .sr-only")) {
        continue;
      }
      if (el.querySelector("canvas")) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || getComputedStyle(el).visibility === "hidden") continue;
      const clipped =
        el.scrollWidth > el.clientWidth + 1 &&
        getComputedStyle(el).overflowX !== "visible";
      if (box.right > vw + 1 || clipped) {
        found.push(`${el.tagName} "${el.textContent?.trim().slice(0, 24)}"`);
      }
    }
    return found;
  });

// A visitor who sets a larger default font size (or zooms text only) gets
// larger text, and the page still fits a 320px phone.
for (const path of ["/", "/missing"]) {
  test(`fits 320px with text at 200% on ${path}`, async ({ browser }) => {
    // The test style is inline, which the page's policy rightly forbids.
    const context = await browser.newContext({
      bypassCSP: true,
      viewport: { width: 320, height: 800 },
    });
    const page = await context.newPage();
    await page.goto(path);
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    expect(
      await page.evaluate(() => getComputedStyle(document.body).fontSize),
    ).toBe("32px");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    expect(await spills(page)).toEqual([]);
    await context.close();
  });
}

test("long words wrap instead of widening the page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await page.evaluate(() => {
    const long = "Donaudampfschifffahrtsgesellschaftskapitän".repeat(2);
    const title = document.querySelector("h1");
    if (title) title.textContent = long;
    const p = document.createElement("p");
    p.textContent = `https://github.com/${long}/${long}`;
    document.querySelector("main section p")?.after(p);
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("renders the content from site.ts", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: site.owner.name }),
  ).toBeVisible();
  await expect(page.getByText(site.owner.role, { exact: true })).toBeVisible();
  // The menu: Work and Contact, and nothing else.
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link"),
  ).toHaveText(["Work", "Contact"]);
  // Every About paragraph, word for word.
  const about = page.locator("section", { has: page.getByText("About") });
  await expect(about.locator("p")).toHaveText(
    site.about.map((paragraph) => paragraph.map((span) => span.text).join("")),
  );
  for (const [label, href] of [
    ["021 Trade", "https://021.trade"],
    ["Priti", "https://x.com/pritisinghhhh"],
  ] as const) {
    await expect(about.getByRole("link", { name: label })).toHaveAttribute(
      "href",
      href,
    );
  }
  // The company is "021 Trade" wherever the page shows it as text.
  await expect(page.locator("body")).not.toContainText("021.trade");
  // Work rows: year, place, position, in this order; 021 Trade and
  // HyDRAULIC link to their sites.
  const work = page.locator("#work li");
  await expect(work).toHaveText([
    "2024–present021 TradeSr. software engineer",
    "2026HyDRAULICContract",
    "2023FreelancingFreelancer",
    "2022QutrixEngineering intern",
  ]);
  const places = page.locator("#work a");
  await expect(places).toHaveText(["021 Trade", "HyDRAULIC"]);
  await expect(places.nth(0)).toHaveAttribute("href", "https://021.trade");
  await expect(places.nth(1)).toHaveAttribute("href", "https://www.hydrau.lc");
  await expect(page.locator("#projects, #pieces")).toHaveCount(0);
  for (const link of site.links) {
    await expect(
      page.getByRole("link", { name: link.label, exact: true }),
    ).toHaveAttribute("href", link.href);
  }
  await expect(
    page.getByRole("link", { name: site.owner.email }),
  ).toHaveAttribute("href", `mailto:${site.owner.email}`);
});

// Work rows: three columns, the year muted in a fixed column (7.4em) that
// never wraps and the position on the right. At 420px and below, the
// position moves under the place, muted.
test("Work rows: three columns, the position under the place on phones", async ({
  page,
}) => {
  const layout = () =>
    page.locator("#work li").evaluateAll((rows) =>
      rows.map((row) => {
        const [year, place, role] = [...row.children];
        if (!year || !place || !role) throw new Error("a row lost a column");
        const box = (el: Element) => el.getBoundingClientRect();
        const em = parseFloat(getComputedStyle(row).fontSize);
        return {
          yearColumn: Number(
            (
              parseFloat(getComputedStyle(row).gridTemplateColumns) / em
            ).toFixed(1),
          ),
          yearLines: Math.round(
            box(year).height / parseFloat(getComputedStyle(year).lineHeight),
          ),
          yearMuted: getComputedStyle(year).color,
          placeLeft: box(place).left,
          placeTop: box(place).top,
          placeBottom: box(place).bottom,
          roleLeft: box(role).left,
          roleRight: box(role).right,
          roleTop: box(role).top,
          roleColor: getComputedStyle(role).color,
          rowRight: box(row).right,
          ink: getComputedStyle(document.body).color,
        };
      }),
    );

  for (const width of [1200, 421]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    for (const row of await layout()) {
      expect(row.yearColumn).toBe(7.4);
      expect(row.yearLines).toBe(1);
      expect(row.yearMuted).not.toBe(row.ink);
      // One line: the position on the right, in ink.
      expect(Math.abs(row.roleTop - row.placeTop)).toBeLessThan(2);
      expect(Math.abs(row.roleRight - row.rowRight)).toBeLessThan(1);
      expect(row.roleColor).toBe(row.ink);
    }
  }
  for (const width of [420, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    for (const row of await layout()) {
      expect(row.yearColumn).toBe(7.4);
      expect(row.yearLines).toBe(1);
      // Under the place, lined up with it, muted like the year.
      expect(row.roleTop).toBeGreaterThanOrEqual(row.placeBottom - 1);
      expect(Math.abs(row.roleLeft - row.placeLeft)).toBeLessThan(1);
      expect(row.roleColor).toBe(row.yearMuted);
    }
  }
});

// Larger text (a visitor's own setting) on any screen: the Work rows step
// down (position under the place, then the year above it) instead of
// breaking a word across lines.
test("Work rows never break a word, whatever the text size", async ({
  browser,
}) => {
  // The test style is inline, which the page's policy rightly forbids.
  const context = await browser.newContext({ bypassCSP: true });
  const page = await context.newPage();
  for (const width of [280, 320, 390, 430, 768, 1200]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    for (const size of ["100%", "150%", "200%"]) {
      await page.addStyleTag({ content: `html { font-size: ${size} }` });
      const broken = await page.locator("#work li").evaluateAll((rows) => {
        const found: string[] = [];
        for (const row of rows) {
          const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent ?? "";
            for (const match of text.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, match.index);
              range.setEnd(node, match.index + match[0].length);
              const lines = new Set(
                [...range.getClientRects()].map((r) => Math.round(r.top)),
              );
              if (lines.size > 1) found.push(match[0]);
            }
          }
        }
        return found;
      });
      expect(broken, `${width}px, text at ${size}`).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${width}px, text at ${size}`,
      ).toBeLessThanOrEqual(width);
    }
  }
  await context.close();
});
