"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./pieces.module.css";

const HOLD_MS = 1000;
const RESET_MS = 1500;
const LABEL = "Hold to confirm";

/**
 * Confirms after a one-second press, with no pop-up. The fill is the ink
 * colour, and a copy of the label in the background colour is revealed with
 * it, so the text always contrasts (and checkers can measure it).
 */
export function HoldButton() {
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);
  const holdTimer = useRef<number | undefined>(undefined);
  const resetTimer = useRef<number | undefined>(undefined);
  const doneRef = useRef(false);

  useEffect(
    () => () => {
      window.clearTimeout(holdTimer.current);
      window.clearTimeout(resetTimer.current);
    },
    [],
  );

  function press() {
    if (doneRef.current || holdTimer.current !== undefined) return;
    setHolding(true);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = undefined;
      doneRef.current = true;
      setDone(true);
      resetTimer.current = window.setTimeout(() => {
        doneRef.current = false;
        setDone(false);
        setHolding(false);
      }, RESET_MS);
    }, HOLD_MS);
  }

  function release() {
    if (doneRef.current) return;
    window.clearTimeout(holdTimer.current);
    holdTimer.current = undefined;
    setHolding(false);
  }

  const label = done ? "Confirmed" : LABEL;
  return (
    <button
      type="button"
      className={styles.hold}
      data-holding={holding || undefined}
      aria-live="polite"
      onPointerDown={press}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={(event) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          press();
        }
      }}
      onKeyUp={release}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className={styles.holdLabel}>{label}</span>
      <span className={styles.holdFill} aria-hidden="true">
        <span className={styles.holdLabel}>{label}</span>
      </span>
    </button>
  );
}
