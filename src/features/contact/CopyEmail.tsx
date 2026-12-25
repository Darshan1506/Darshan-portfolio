"use client";

import { useEffect, useRef, useState } from "react";

const RESET_MS = 1600;

/** Copies the email address; the label says whether it worked. */
export function CopyEmail({ email }: { email: string }) {
  const [label, setLabel] = useState("Copy");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setLabel("Copied");
    } catch {
      setLabel("Select to copy");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLabel("Copy"), RESET_MS);
  }

  return (
    <button
      type="button"
      aria-live="polite"
      className="hit mr-auto inline-flex min-h-11 items-center p-0 text-mute hover:text-ink"
      onClick={copy}
    >
      {label}
    </button>
  );
}
