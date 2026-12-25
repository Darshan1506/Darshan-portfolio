import { describe, expect, it } from "vitest";
import {
  formatHour,
  mumbaiHour,
  type Sky,
  skyAt,
  themeScript,
} from "@/lib/time";

describe("skyAt", () => {
  it.each<[number, Sky]>([
    [0, "night"],
    [5.49, "night"],
    [5.5, "dawn"],
    [5 + 30 / 60, "dawn"],
    [8.99, "dawn"],
    [9, "day"],
    [16.99, "day"],
    [17, "dusk"],
    [19.18, "dusk"],
    [19.2, "night"],
    [19 + 12 / 60, "night"],
    [23.98, "night"],
  ])("%d → %s", (hour, sky) => {
    expect(skyAt(hour)).toBe(sky);
  });
});

describe("mumbaiHour", () => {
  // Mumbai is UTC+5:30 all year, with no daylight saving.
  it.each([
    [Date.UTC(2026, 0, 1, 0, 0), 5.5],
    [Date.UTC(2026, 6, 1, 13, 42), 19.2],
    [Date.UTC(2026, 11, 31, 18, 30), 0],
    [Date.UTC(2026, 11, 31, 18, 29), 23 + 59 / 60],
  ])("%i → %d", (utc, hour) => {
    expect(mumbaiHour(new Date(utc))).toBeCloseTo(hour, 10);
  });
});

describe("formatHour", () => {
  it.each([
    [0, "00:00"],
    [12, "12:00"],
    [18.1, "18:06"],
    [19.2, "19:12"],
    [23.98, "23:58"],
  ])("%d → %s", (hour, text) => {
    expect(formatHour(hour)).toBe(text);
  });
});

describe("themeScript", () => {
  /** Runs the inline script as the browser would, at a fixed instant. */
  function runThemeScript(instant: number): string | undefined {
    const RealDate = Date;
    class FixedDate extends RealDate {
      constructor() {
        super(instant);
      }
    }
    const documentElement = { dataset: {} as Record<string, string> };
    new Function("document", "Date", themeScript)(
      { documentElement },
      FixedDate,
    );
    return documentElement.dataset.sky;
  }

  it("agrees with skyAt for every minute of the day", () => {
    const midnightMumbai = Date.UTC(2026, 0, 1, 0, 0) - 330 * 60_000;
    for (let minute = 0; minute < 24 * 60; minute++) {
      const instant = midnightMumbai + minute * 60_000;
      expect(runThemeScript(instant), `minute ${minute}`).toBe(
        skyAt(mumbaiHour(new Date(instant))),
      );
    }
  });

  it("leaves the attribute alone if Intl fails", () => {
    const documentElement = { dataset: {} as Record<string, string> };
    const BrokenDate = function BrokenDate() {
      throw new Error("no clock");
    };
    new Function("document", "Date", themeScript)(
      { documentElement },
      BrokenDate,
    );
    expect(documentElement.dataset).toEqual({});
  });
});
