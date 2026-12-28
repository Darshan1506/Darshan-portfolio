"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Portrait.module.css";
import { PortraitArt } from "./PortraitArt";

/** Start loading the painting when the pointer comes this close, in CSS px. */
const NEAR = 160;

/** The behaviour's timings, in ms, ported from the approved design. */
const TIMING = {
  /** Hovered or tapped: the face is painted, so his eyes open. */
  wake: 760,
  /** His first blink after opening them. */
  firstBlink: 420,
  blink: 125,
  /** A second blink, sometimes, this long after the first. */
  doubleBlink: 260,
  wink: 620,
  /** Tapped before he is awake: the wink waits for the painting. */
  winkWhilePainting: 1500,
  /** He blinks every 2.3 to 5.6 seconds. */
  aliveMin: 2300,
  aliveRange: 3300,
  aliveFirst: 2600,
  /** With no mouse for this long, or on touch, he glances around himself. */
  idle: 4000,
} as const;

/**
 * The owner's line portrait, which draws itself in, blinks and follows the
 * cursor. Hover grows it while brush strokes paint him in; then he opens his
 * eyes. A tap, Enter or Space toggles the same painted state, and he lowers
 * his glasses, raises his eyebrows and winks.
 *
 * Classes and the gaze variables are set through the ref, never through
 * React state, so none of this re-renders. The painting loads on idle, or as
 * soon as the pointer comes near, so the first hover is never blank.
 */
export function Portrait() {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const load = () => setLoaded(true);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs until loaded; load only sets state.
  useEffect(() => {
    if (loaded) return;
    const near = (event: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const dx = Math.max(
        box.left - event.clientX,
        0,
        event.clientX - box.right,
      );
      const dy = Math.max(
        box.top - event.clientY,
        0,
        event.clientY - box.bottom,
      );
      if (Math.hypot(dx, dy) < NEAR) load();
    };
    document.addEventListener("pointermove", near, { passive: true });
    // Safari has no requestIdleCallback: fall back to a short timer.
    const idle = typeof requestIdleCallback === "function";
    const handle = idle
      ? requestIdleCallback(load, { timeout: 3000 })
      : window.setTimeout(load, 1500);
    return () => {
      document.removeEventListener("pointermove", near);
      if (idle) cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, [loaded]);

  useEffect(() => {
    const me = ref.current;
    if (!me) return;
    const stay = matchMedia("(prefers-reduced-motion: reduce)");
    // The module's hashed class names (falling back to the plain ones).
    const state = {
      on: styles.on ?? "on",
      awake: styles.awake ?? "awake",
      blink: styles.blink ?? "blink",
      wink: styles.wink ?? "wink",
    };
    type State = keyof typeof state;
    const has = (name: State) => me.classList.contains(state[name]);
    const set = (name: State, value: boolean) =>
      me.classList.toggle(state[name], value);

    // Every timer, so unmounting clears them all.
    const timers = new Set<number>();
    const later = (run: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        run();
      }, ms);
      timers.add(id);
      return id;
    };
    const cancel = (id: number | undefined) => {
      if (id === undefined) return;
      window.clearTimeout(id);
      timers.delete(id);
    };

    let wake: number | undefined;
    let over = false;
    let moved = 0;
    const lit = () => over || has("on");

    const blink = () => {
      if (has("wink")) return;
      set("blink", true);
      later(() => set("blink", false), TIMING.blink);
    };
    const wink = () => {
      if (stay.matches) return;
      set("blink", false);
      set("wink", true);
      later(() => set("wink", false), TIMING.wink);
    };
    // Painted: open his eyes once the face is in. Not painted: shut them.
    const rouse = () => {
      cancel(wake);
      if (!lit()) {
        set("awake", false);
        return;
      }
      if (has("awake")) return;
      wake = later(
        () => {
          set("awake", true);
          if (!stay.matches) later(blink, TIMING.firstBlink);
        },
        stay.matches ? 0 : TIMING.wake,
      );
    };

    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      over = true;
      rouse();
    };
    const leave = () => {
      over = false;
      rouse();
    };
    // Enter and Space click a button too.
    const click = () => {
      const on = !has("on");
      set("on", on);
      me.setAttribute("aria-pressed", String(on));
      rouse();
      if (!lit()) return;
      if (has("awake")) wink();
      else later(() => lit() && wink(), TIMING.winkWhilePainting);
    };

    const gaze = (x: number, y: number) => {
      me.style.setProperty("--x", x.toFixed(2));
      me.style.setProperty("--y", y.toFixed(2));
    };
    const follow = (event: PointerEvent) => {
      if (stay.matches || event.pointerType !== "mouse") return;
      moved = Date.now();
      const box = me.getBoundingClientRect();
      const dx = event.clientX - box.left - box.width * 0.5;
      const dy = event.clientY - box.top - box.height * 0.38;
      gaze(dx / (Math.abs(dx) + 70), dy / (Math.abs(dy) + 70));
    };

    // Blinks at random, sometimes twice; glances around when left alone.
    const alive = () => {
      later(alive, TIMING.aliveMin + Math.random() * TIMING.aliveRange);
      if (stay.matches || document.hidden) return;
      blink();
      if (Math.random() < 0.2) later(blink, TIMING.doubleBlink);
      if (Date.now() - moved > TIMING.idle) {
        gaze(
          Math.random() < 0.35 ? 0 : Math.random() * 1.5 - 0.75,
          Math.random() * 0.9 - 0.35,
        );
      }
    };
    later(alive, TIMING.aliveFirst);

    me.addEventListener("pointerenter", enter);
    me.addEventListener("pointerleave", leave);
    me.addEventListener("click", click);
    window.addEventListener("pointermove", follow, { passive: true });
    return () => {
      me.removeEventListener("pointerenter", enter);
      me.removeEventListener("pointerleave", leave);
      me.removeEventListener("click", click);
      window.removeEventListener("pointermove", follow);
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      for (const name of Object.values(state)) me.classList.remove(name);
      me.setAttribute("aria-pressed", "false");
      me.style.removeProperty("--x");
      me.style.removeProperty("--y");
    };
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className={styles.me}
      aria-pressed="false"
      aria-label="My portrait, paint it in"
      onFocus={load}
      onPointerEnter={load}
    >
      <PortraitArt loaded={loaded} />
    </button>
  );
}
