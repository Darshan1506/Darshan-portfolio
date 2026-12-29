import { type RefObject, useEffect, useRef } from "react";
import { site } from "@/content/site";
import { COVERS } from "./Covers";
import type { SeaLinkScene } from "./engine";
import { barFor, createPlayer, createTunes } from "./engine/tunes";
import styles from "./Player.module.css";

/** Folds this long after the last tap on a touch screen. */
const FOLD_AFTER_MS = 2800;
const EASE = "cubic-bezier(.23,1,.32,1)";

const cls = (name: string) => styles[name] ?? name;

/** The tune showing before any press: the first. */
const first = createTunes(site.owner.name)[0];

/**
 * The music player: a small pill at the right end of the line under the
 * scene. The bridge is the instrument: every note rings a real cable.
 *
 * No React state. The open and playing states, the progress ring, the bars
 * and the cover and name swaps are all set through refs, and the tunes play
 * from engine/tunes.ts. The scene lends its sound and cables only when play
 * is pressed, so nothing sounds without a touch.
 */
export function Player({ scene }: { scene: RefObject<SeaLinkScene | null> }) {
  const tuneRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const prevRef = useRef<HTMLButtonElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const arcRef = useRef<SVGCircleElement>(null);
  const eqRef = useRef<HTMLSpanElement>(null);
  const coversRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const tune = tuneRef.current;
    const pill = pillRef.current;
    const art = artRef.current;
    const title = titleRef.current;
    const prev = prevRef.current;
    const go = goRef.current;
    const next = nextRef.current;
    const arc = arcRef.current;
    const eq = eqRef.current;
    const covers = coversRef.current;
    if (
      !tune ||
      !pill ||
      !art ||
      !title ||
      !prev ||
      !go ||
      !next ||
      !arc ||
      !eq ||
      !covers
    ) {
      return;
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const bars = [...eq.querySelectorAll("i")];
    const listen = new AbortController();
    const { signal } = listen;
    let frame = 0;
    let fold = 0;
    let shown = 0;

    /** The progress ring: how far through the tune. */
    const mark = () => {
      const v = player.progress();
      arc.style.setProperty("--left", String(1 - v));
      arc.style.opacity = v > 0.004 ? "1" : "0";
    };

    const spin = () => {
      frame = 0;
      if (!player.playing()) return;
      mark();
      player.listen();
      frame = requestAnimationFrame(spin);
    };

    /** The old cover or name leaves one way while the new one arrives from the other. */
    const swap = (
      box: HTMLElement,
      el: HTMLElement,
      dir: number,
      far: number,
    ) => {
      const old = [...box.children];
      box.append(el);
      if (!old.length) return;
      if (calm.matches || !el.animate) {
        for (const o of old) o.remove();
        return;
      }
      const pose = (x: number, k: number) => ({
        opacity: 0,
        transform: `translateX(${x}px) scale(${k})`,
        filter: "blur(3px)",
      });
      const rest = { opacity: 1, transform: "none", filter: "blur(0)" };
      for (const o of old) {
        o.getAnimations().forEach((a) => {
          a.cancel();
        });
        o.animate([rest, pose(-far * dir, 0.96)], {
          duration: 160,
          easing: EASE,
          fill: "forwards",
        }).onfinish = () => o.remove();
      }
      el.animate([pose(far * dir, 0.96), rest], {
        duration: 240,
        easing: EASE,
      });
    };

    /** Shows the tune and whether it plays. */
    const face = (dir: 1 | -1 | 0) => {
      const on = player.playing();
      tune.toggleAttribute("data-on", on);
      go.setAttribute("aria-label", on ? "Pause" : "Play");
      if (on && !frame) frame = requestAnimationFrame(spin);
      mark();
      const cur = player.current();
      if (cur === shown) return;
      shown = cur;
      const t = player.tunes[cur];
      if (!t) return;
      const name = document.createElement("span");
      name.textContent = t.name;
      swap(title, name, dir || 1, 12);
      const cover = document.createElement("span");
      const svg = covers.children[cur]?.cloneNode(true);
      if (svg) cover.append(svg);
      swap(art, cover, dir || 1, 5);
      pill.title = `${t.name}, ${t.by}`;
    };

    /** The four little bars jump with the real notes, low on the left, high on the right. */
    const jump = (n: number) => {
      if (calm.matches) return;
      const k = barFor(n);
      bars.forEach((bar, i) => {
        const a = Math.abs(i - k);
        if (a >= 2 || !bar.animate) return;
        bar.animate(
          [
            { transform: `scaleY(${a ? 0.55 : 1})` },
            { transform: "scaleY(.18)" },
          ],
          { duration: a ? 340 : 520, easing: EASE },
        );
      });
    };

    const player = createPlayer(site.owner.name, {
      instrument: () => scene.current?.instrument() ?? null,
      onChange: face,
      onNote: jump,
    });

    // Mouse: opens on hover. Touch: the first tap opens it and plays, then it
    // folds away by itself. Keyboard: opens with visible focus.
    const unfold = (open: boolean) => {
      window.clearTimeout(fold);
      tune.toggleAttribute("data-open", open);
    };
    const later = () => {
      window.clearTimeout(fold);
      fold = window.setTimeout(() => unfold(false), FOLD_AFTER_MS);
    };
    const on = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement,
      type: K,
      fn: (event: HTMLElementEventMap[K]) => void,
    ) => el.addEventListener(type, fn as EventListener, { signal });

    on(tune, "pointerenter", (e) => {
      if (e.pointerType === "mouse") unfold(true);
    });
    on(tune, "pointerleave", (e) => {
      if (e.pointerType === "mouse" && !tune.querySelector(":focus-visible")) {
        unfold(false);
      }
    });
    on(tune, "focusin", (e) => {
      if ((e.target as Element).matches(":focus-visible")) unfold(true);
    });
    on(tune, "focusout", (e) => {
      if (!tune.contains(e.relatedTarget as Node) && !tune.matches(":hover")) {
        unfold(false);
      }
    });
    let wasOpen = false;
    let touch = false;
    on(pill, "pointerdown", (e) => {
      wasOpen = tune.hasAttribute("data-open");
      touch = e.pointerType !== "mouse";
    });
    on(pill, "click", (e) => {
      if (touch) later();
      const target = e.target as Element;
      if (target.closest("button")) return;
      if (!wasOpen) {
        unfold(true);
        if (touch) later();
        player.play();
      } else if (target.closest(`.${cls("art")}`)) {
        player.toggle();
      }
    });
    on(go, "click", () => player.toggle());
    on(next, "click", () => player.next());
    on(prev, "click", () => player.previous());
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) player.pause();
      },
      { signal },
    );

    face(0);
    return () => {
      listen.abort();
      window.clearTimeout(fold);
      cancelAnimationFrame(frame);
      player.destroy();
    };
  }, [scene]);

  const First = COVERS[0];

  return (
    <div ref={tuneRef} className={cls("tune")} data-player="">
      {/* biome-ignore lint/a11y/useSemanticElements: the design's group of player controls, not a form fieldset. */}
      <div
        ref={pillRef}
        className={cls("pill")}
        role="group"
        aria-label="Tunes on the cables"
        title={first && `${first.name}, ${first.by}`}
      >
        <span ref={artRef} className={cls("art")} aria-hidden="true">
          <span>
            {First && (
              <svg viewBox="0 0 42 42" aria-hidden="true">
                <First />
              </svg>
            )}
          </span>
        </span>
        <span ref={titleRef} className={cls("title")} aria-live="polite">
          <span>{first?.name}</span>
        </span>
        <span className={cls("ctl")}>
          <button ref={prevRef} type="button" aria-label="Previous tune">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path className={cls("f")} d="M18 6.5V17.5L9.5 12Z" />
              <path d="M6.5 6.5V17.5" />
            </svg>
          </button>
          <button
            ref={goRef}
            type="button"
            className={cls("go")}
            aria-label="Play"
          >
            <svg className={cls("ring")} viewBox="0 0 30 30" aria-hidden="true">
              <circle cx="15" cy="15" r="13.5" />
              <circle
                ref={arcRef}
                className={cls("arc")}
                cx="15"
                cy="15"
                r="13.5"
                pathLength={1}
              />
            </svg>
            <svg className={cls("ip")} viewBox="0 0 24 24" aria-hidden="true">
              <path className={cls("f")} d="M9 6V18L18.5 12Z" />
            </svg>
            <svg className={cls("is")} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 7V17M15 7V17" />
            </svg>
          </button>
          <button ref={nextRef} type="button" aria-label="Next tune">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path className={cls("f")} d="M6 6.5V17.5L14.5 12Z" />
              <path d="M17.5 6.5V17.5" />
            </svg>
          </button>
        </span>
        <span ref={eqRef} className={cls("eq")} aria-hidden="true">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path className={cls("f")} d="M9 6V18L18.5 12Z" />
          </svg>
          <i />
          <i />
          <i />
          <i />
        </span>
      </div>
      <span ref={coversRef} className={cls("covers")} aria-hidden="true">
        {COVERS.map((Cover, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, never reordered.
          <svg key={i} viewBox="0 0 42 42" aria-hidden="true">
            <Cover />
          </svg>
        ))}
      </span>
    </div>
  );
}
