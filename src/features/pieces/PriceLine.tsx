"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import styles from "./pieces.module.css";

/** Sample prices: a gentle rise with two waves on top. */
const PRICES = Array.from(
  { length: 48 },
  (_, i) => 100 + i * 0.5 + 9 * Math.sin(i / 5) + 4 * Math.sin(i / 1.7),
);
const LAST = PRICES.length - 1;
const START = 33;
/** Size used before the box is measured (the 1200 px layout). */
const DEFAULT_SIZE = { width: 284, height: 220 };

type Size = typeof DEFAULT_SIZE;

function path(size: Size, from: number, to: number): string {
  const x = (i: number) => (i / LAST) * size.width;
  const y = (price: number) =>
    size.height - 24 - ((price - 88) / 50) * (size.height - 70);
  return PRICES.slice(from, to)
    .map(
      (price, i) =>
        `${i ? "L" : "M"}${x(i + from).toFixed(1)} ${y(price).toFixed(1)}`,
    )
    .join("");
}

/** A price line to scrub along with the pointer, or the arrow keys. */
export function PriceLine({ className }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [at, setAt] = useState(START);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() =>
      setSize({ width: box.clientWidth, height: box.clientHeight }),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const price = PRICES[at] ?? 0;
  const pointX = (at / LAST) * size.width;
  const pointY = size.height - 24 - ((price - 88) / 50) * (size.height - 70);
  const steps: Record<string, number> = {
    ArrowLeft: -1,
    ArrowDown: -1,
    ArrowRight: 1,
    ArrowUp: 1,
    PageDown: -5,
    PageUp: 5,
  };

  function onKeyDown(event: KeyboardEvent) {
    let next: number | undefined;
    if (event.key in steps) next = at + (steps[event.key] ?? 0);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = LAST;
    if (next === undefined) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(LAST, next)));
  }

  return (
    <div
      ref={boxRef}
      className={`${className ?? ""} ${styles.chart}`}
      role="slider"
      tabIndex={0}
      aria-label="Sample price line"
      aria-valuemin={0}
      aria-valuemax={LAST}
      aria-valuenow={at}
      aria-valuetext={price.toFixed(2)}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const i = Math.round(((event.clientX - rect.left) / rect.width) * LAST);
        setAt(Math.max(0, Math.min(LAST, i)));
      }}
      onKeyDown={onKeyDown}
    >
      <svg
        viewBox={`0 0 ${size.width} ${size.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={path(size, 0, at + 1)} />
        <path d={path(size, at, PRICES.length)} stroke="var(--line)" />
        <circle
          cx={pointX}
          cy={pointY}
          r="4.5"
          fill="var(--ink)"
          stroke="none"
        />
      </svg>
      <output aria-hidden="true">{price.toFixed(2)}</output>
    </div>
  );
}
