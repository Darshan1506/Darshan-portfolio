"use client";

import { useState } from "react";
import styles from "./pieces.module.css";

const DIGITS = Array.from({ length: 10 }, (_, i) => i);

/** A quantity from 0 to 9 whose digit rolls into place. */
export function RollingNumber() {
  const [value, setValue] = useState(2);
  const step = (by: number) =>
    setValue((current) => Math.max(0, Math.min(9, current + by)));

  return (
    <div className={styles.qty}>
      <button type="button" aria-label="Less" onClick={() => step(-1)}>
        −
      </button>
      <div className={styles.window}>
        {/* The reel's position comes from CSS per value: no inline styles. */}
        <span className={styles.reel} data-value={value} aria-hidden="true">
          {DIGITS.map((digit) => (
            <span key={digit} className={styles.digit}>
              {digit}
            </span>
          ))}
        </span>
        <span className="sr-only" aria-live="polite">
          {value}
        </span>
      </div>
      <button type="button" aria-label="More" onClick={() => step(1)}>
        +
      </button>
    </div>
  );
}
