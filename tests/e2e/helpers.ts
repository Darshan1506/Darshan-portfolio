import type { Page } from "@playwright/test";

/** The instant when Mumbai (UTC+5:30, no daylight saving) shows `hour`. */
export function mumbaiInstant(hour: number): Date {
  const minutes = Math.round(hour * 60) - 330;
  return new Date(Date.UTC(2026, 0, 15, 0, 0) + minutes * 60_000);
}

/** Collects console errors and uncaught exceptions on a page. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

export const themesAt = [
  { hour: 7, sky: "dawn", time: "07:00" },
  { hour: 12, sky: "day", time: "12:00" },
  { hour: 18.1, sky: "dusk", time: "18:06" },
  { hour: 22, sky: "night", time: "22:00" },
] as const;
