"use client";

import { useEffect, useRef } from "react";
import { formatHour, mumbaiHour, skyAt } from "@/lib/time";
import { mount, type SeaLinkScene, SLIDER_MAX } from "./engine";
import { Player } from "./Player";
import styles from "./SeaLink.module.css";

const LIVE_REFRESH_MS = 20_000;

/**
 * The Sea Link view, the time-of-day slider and the Mumbai clock.
 *
 * Nothing here uses React state: the slider is uncontrolled, and the clock
 * text, slider value, <html data-sky> and the scene are updated directly, so
 * moving the slider never re-renders the page. If the canvas can't draw, a
 * still image of the scene shows instead.
 */
export function SeaLink() {
  const rootRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const nowRef = useRef<HTMLButtonElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SeaLinkScene | null>(null);
  const liveRef = useRef(true);

  function show(hour: number) {
    const text = formatHour(hour);
    document.documentElement.dataset.sky = skyAt(hour);
    sceneRef.current?.setHour(hour);
    if (timeRef.current) timeRef.current.textContent = `Mumbai, ${text}`;
    if (sliderRef.current) {
      sliderRef.current.value = String(hour);
      sliderRef.current.setAttribute("aria-valuetext", text);
    }
    // "Back to now" only once the slider has moved away from now.
    if (nowRef.current) nowRef.current.hidden = liveRef.current;
  }

  function goLive() {
    liveRef.current = true;
    show(mumbaiHour());
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount; goLive only reads refs.
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    try {
      sceneRef.current = mount(canvas, {
        hour: mumbaiHour(),
        track: sliderRef.current,
        onFirstUse: () => hintRef.current?.classList.add(styles.used ?? ""),
        // The hint waits for the opening (or shows at once without one).
        onOpening: (state) => {
          root.dataset.opening = state;
          if (state === "hint" || state === "off") {
            hintRef.current?.classList.remove(styles.used ?? "");
          }
        },
      });
    } catch {
      root.setAttribute("data-failed", "");
      // A still image shows instead: nothing to focus, sail or tap.
      canvas.tabIndex = -1;
      canvas.setAttribute("aria-hidden", "true");
      hintRef.current?.setAttribute("hidden", "");
    }
    goLive();
    root.setAttribute("data-ready", "");
    const timer = window.setInterval(() => {
      if (liveRef.current) goLive();
    }, LIVE_REFRESH_MS);
    return () => {
      window.clearInterval(timer);
      sceneRef.current?.destroy();
      sceneRef.current = null;
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.sea}>
      {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: the approved design's role; the canvas handles its own keys. */}
      <canvas
        ref={canvasRef}
        className={styles.view}
        // Focusable, so the arrow keys can sail the boat. "application" tells
        // screen readers to pass the arrow keys through to it.
        tabIndex={0}
        role="application"
        aria-label="The Bandra-Worli Sea Link seen from the water. Use the arrow keys to sail the fishing boat."
      />
      <div className={`${styles.view} ${styles.still}`} aria-hidden="true" />
      <noscript>
        <div
          className={`${styles.view} ${styles.still} ${styles.stillNoScript}`}
          aria-hidden="true"
        />
      </noscript>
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
      <div
        className={`${styles.clock} -mt-2 flex min-h-11 items-center justify-between text-[0.875rem] text-mute tabular-nums`}
      >
        {/* The clock is written after mount; the hidden sizer reserves its
            width so the hint beside it doesn't jump. */}
        <span className="grid">
          <span className="invisible col-start-1 row-start-1">
            Mumbai, 00:00
          </span>
          <span ref={timeRef} className="col-start-1 row-start-1">
            Mumbai
          </span>
        </span>
        <button
          ref={nowRef}
          type="button"
          hidden
          // Above the slider, which overlaps this row by 8px: the whole
          // button stays tappable.
          className={`${styles.now} relative p-0 underline underline-offset-4`}
          onClick={() => {
            goLive();
            // The button hides itself: keep keyboard focus on the slider.
            sliderRef.current?.focus();
          }}
        >
          Back to now
        </button>
        {/* Hidden until the opening ends untouched (see onOpening). */}
        <span ref={hintRef} className={`${styles.hint} ${styles.used}`}>
          Tap the water to sail, touch the cables to play
        </span>
        <Player scene={sceneRef} />
      </div>
    </div>
  );
}
