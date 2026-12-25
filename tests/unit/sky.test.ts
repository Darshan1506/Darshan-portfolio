import { describe, expect, it } from "vitest";
import { createView } from "@/features/sea-link/engine/projection";
import {
  orbPosition,
  SLIDER_MAX,
  THUMB_SIZE,
} from "@/features/sea-link/engine/sky";

const view = createView(1200, 396, 1);
// The column is 880 px wide, centred in a 1200 px canvas.
const track = { left: 160, width: 880 };

/** Centre of a range input's thumb at this value, in CSS px from the canvas edge. */
const thumbCentre = (hour: number) =>
  track.left +
  THUMB_SIZE / 2 +
  ((track.width - THUMB_SIZE) * hour) / SLIDER_MAX;

describe("orbPosition", () => {
  it("keeps the sun or moon directly above the slider thumb", () => {
    for (const hour of [0, 3, 5.5, 7, 12, 18.1, 19.2, 22, SLIDER_MAX]) {
      expect(orbPosition(hour, view, track)[0]).toBeCloseTo(
        thumbCentre(hour),
        9,
      );
    }
  });

  it("follows the thumb at the slider's ends", () => {
    expect(orbPosition(0, view, track)[0]).toBe(track.left + 6.5);
    expect(orbPosition(SLIDER_MAX, view, track)[0]).toBeCloseTo(
      track.left + track.width - 6.5,
      9,
    );
  });

  it("scales to device pixels", () => {
    const hiDpi = createView(2400, 792, 2);
    expect(orbPosition(12, hiDpi, track)[0]).toBeCloseTo(thumbCentre(12) * 2);
  });

  it("rises from below the horizon at dawn and is highest at midday", () => {
    const sunrise = orbPosition(5.5, view, track)[1];
    const midday = orbPosition(12.35, view, track)[1];
    expect(sunrise).toBeGreaterThan(view.HY);
    expect(midday).toBeLessThan(view.HY * 0.2);
    expect(orbPosition(9, view, track)[1]).toBeGreaterThan(midday);
  });

  it("puts the moon up in the sky all night", () => {
    for (const hour of [19.2, 22, 0, 3, 5.4]) {
      const y = orbPosition(hour, view, track)[1];
      expect(y).toBeLessThanOrEqual(view.HY * 0.5);
      expect(y).toBeGreaterThanOrEqual(view.HY * 0.2 - 1e-9);
    }
  });
});
