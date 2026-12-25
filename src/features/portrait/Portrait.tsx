"use client";

import { useState } from "react";
import styles from "./Portrait.module.css";
import { PortraitArt } from "./PortraitArt";

/**
 * A line portrait that draws itself in. Hover grows it, floods it with colour
 * and winks; a tap, Enter or Space toggles the same state.
 */
export function Portrait() {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      className={styles.me}
      aria-pressed={on}
      aria-label="Portrait, colour it in"
      onClick={() => setOn((value) => !value)}
    >
      <PortraitArt />
    </button>
  );
}
