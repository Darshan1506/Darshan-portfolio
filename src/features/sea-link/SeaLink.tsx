"use client";

import { useEffect, useRef } from "react";
import { formatHour, mumbaiHour, skyAt } from "@/lib/time";
import styles from "./SeaLink.module.css";

const SLIDER_MAX = 23.98;
const LIVE_REFRESH_MS = 20_000;

/**
 * The Sea Link view, the time-of-day slider and the Mumbai clock.
 *
 * Nothing here uses React state: the slider is uncontrolled, and the clock
 * text, slider value and <html data-sky> are written directly, so moving the
 * slider never re-renders the page.
 */
export function SeaLink() {
  const rootRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const nowRef = useRef<HTMLButtonElement>(null);
  const liveRef = useRef(true);

  function show(hour: number) {
    const text = formatHour(hour);
    document.documentElement.dataset.sky = skyAt(hour);
    if (timeRef.current) timeRef.current.textContent = `Mumbai, ${text}`;
    if (sliderRef.current) {
      sliderRef.current.value = String(hour);
      sliderRef.current.setAttribute("aria-valuetext", text);
    }
    nowRef.current?.classList.toggle("invisible", liveRef.current);
  }

  function goLive() {
    liveRef.current = true;
    show(mumbaiHour());
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount; goLive only reads refs.
  useEffect(() => {
    goLive();
    rootRef.current?.setAttribute("data-ready", "");
    const timer = window.setInterval(() => {
      if (liveRef.current) goLive();
    }, LIVE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div ref={rootRef} className={styles.sea}>
      <canvas
        className={styles.view}
        role="img"
        aria-label="The Bandra-Worli Sea Link seen from the water, with the Mumbai skyline behind it"
      />
      <input
        ref={sliderRef}
        className={styles.hour}
        type="range"
        min={0}
        max={SLIDER_MAX}
        step={0.02}
        defaultValue={12}
        aria-valuetext="12:00"
        aria-label="Time of day in Mumbai, which sets the page's tone"
        onInput={(event) => {
          liveRef.current = false;
          show(Number(event.currentTarget.value));
        }}
      />
      <div className="-mt-2 flex min-h-11 items-center justify-between text-[14px] text-mute tabular-nums">
        <span ref={timeRef}>Mumbai</span>
        <button
          ref={nowRef}
          type="button"
          className="invisible p-0 underline underline-offset-4"
          onClick={goLive}
        >
          Back to now
        </button>
      </div>
    </div>
  );
}
