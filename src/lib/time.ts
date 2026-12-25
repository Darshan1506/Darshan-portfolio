/**
 * Mumbai time and the part of the day it falls in.
 *
 * Everything on the site uses Mumbai time, whatever the visitor's own zone.
 * `skyAt` is the one place that maps an hour to a theme; `themeScript` is the
 * same rule serialised for the inline <head> script (a unit test keeps the two in step).
 */

export const MUMBAI_TIME_ZONE = "Asia/Kolkata";

export const SKIES = ["night", "dawn", "day", "dusk"] as const;
export type Sky = (typeof SKIES)[number];

/** Decimal hours where each part of the day starts. */
export const SKY_STARTS = {
  dawn: 5.5,
  day: 9,
  dusk: 17,
  night: 19.2,
} as const satisfies Record<Sky, number>;

/** The theme for a decimal hour in [0, 24). */
export function skyAt(hour: number): Sky {
  if (hour < SKY_STARTS.dawn || hour >= SKY_STARTS.night) return "night";
  if (hour < SKY_STARTS.day) return "dawn";
  if (hour < SKY_STARTS.dusk) return "day";
  return "dusk";
}

const mumbaiClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: MUMBAI_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The current decimal hour in Mumbai, e.g. 18:06 → 18.1. */
export function mumbaiHour(date: Date = new Date()): number {
  const [hours = "0", minutes = "0"] = mumbaiClock.format(date).split(":");
  return Number(hours) + Number(minutes) / 60;
}

/** A decimal hour as "HH:MM", e.g. 18.1 → "18:06". */
export function formatHour(hour: number): string {
  const minutes = Math.floor(hour * 60 + 0.01);
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Runs in <head> before first paint and sets <html data-sky> from Mumbai time.
 * Built from the constants above so the thresholds have one source. Its exact
 * text is hashed for the Content-Security-Policy, so keep it deterministic.
 */
export const themeScript = `(function(){try{var p=new Intl.DateTimeFormat("en-GB",{timeZone:"${MUMBAI_TIME_ZONE}",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date()).split(":"),h=+p[0]+p[1]/60;document.documentElement.dataset.sky=h<${SKY_STARTS.dawn}||h>=${SKY_STARTS.night}?"night":h<${SKY_STARTS.day}?"dawn":h<${SKY_STARTS.dusk}?"day":"dusk"}catch(e){}})()`;
