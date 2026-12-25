"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Portrait.module.css";
import { PortraitArt } from "./PortraitArt";

/** The painting revealed on hover, served from public/. */
const PAINTING = "/portrait.webp";
/** Start loading it when the pointer comes this close, in CSS px. */
const NEAR = 160;

/**
 * The owner's line portrait, which draws itself in. Hover grows it while
 * brush strokes paint in the photo; a tap, Enter or Space toggles the same
 * state. The painting loads on idle, or as soon as the pointer comes near,
 * so the first hover is never blank and the page doesn't wait for it.
 */
export function Portrait() {
  const [on, setOn] = useState(false);
  const [painting, setPainting] = useState<string | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const load = () => setPainting(PAINTING);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once; load only sets state.
  useEffect(() => {
    if (painting) return;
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
  }, [painting]);

  return (
    <button
      ref={ref}
      type="button"
      className={styles.me}
      aria-pressed={on}
      aria-label="My portrait, paint it in"
      onFocus={load}
      onPointerEnter={load}
      onClick={() => setOn((value) => !value)}
    >
      <PortraitArt painting={painting} />
    </button>
  );
}
