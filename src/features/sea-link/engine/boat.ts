/**
 * The fishing boat. It has weight: it speeds up slowly, drifts, leans into
 * turns and rocks at rest. It sails to a goal on the water, or where the
 * arrow keys point, and goes between the bridge's piers, never through them.
 *
 * Motion and collision are pure functions, so they can be tested without a
 * canvas. Constants are the approved design's, unchanged.
 */
import { css, type Look, mix, type RGB } from "./palette";
import { bend, EYE, LANE, type Point, type View } from "./projection";
import { foam } from "./ripples";
import {
  distanceAt,
  FAR,
  halfWidthAt,
  nearestWater,
  onWater,
  toBridge,
  toView,
} from "./sea";

export type Boat = {
  /** Metres across the view and away from us. */
  u: number;
  w: number;
  /** Heading, in radians: 0 points right, π/2 away from us. */
  th: number;
  /** Speed in metres per second. */
  v: number;
  /** Lean into the turn, in radians. */
  roll: number;
  /** Where it is sailing to, or null. */
  goal: Point | null;
  /** Seconds it has been held back from its goal by an obstacle or the edge. */
  stall?: number;
};

/** Give up on a goal after this long without getting closer while blocked. */
const STALL_LIMIT = 1;

/** Which arrow keys are held. */
export type Keys = {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
};

export const NO_KEYS: Keys = {
  left: false,
  right: false,
  up: false,
  down: false,
};

export function keysFrom(names: Iterable<string>): Keys {
  const held = new Set(names);
  return {
    left: held.has("ArrowLeft"),
    right: held.has("ArrowRight"),
    up: held.has("ArrowUp"),
    down: held.has("ArrowDown"),
  };
}

export const anyKey = (k: Keys): boolean => k.left || k.right || k.up || k.down;

/** A point in the boat's wake, left behind its stern. */
export type WakePoint = {
  u: number;
  w: number;
  th: number;
  s: number;
  t: number;
};

/** The tower block around both pylons, and each pier, as ellipses in bridge metres. */
export const TOWER_KEEP_OUT = { x: 0, y: 0, rx: 34, ry: 48 };
export const PIER_KEEP_OUT = { rx: 11, ry: 14 };
/** Piers stand every 50 m, except within the main spans. */
const PIER_SPACING = 50;
const MAIN_SPAN = 250;

/** Where the boat starts: left of the bridge, a third of the way down the water. */
export function startingBoat(view: View): Boat {
  const w = (view.F * EYE) / ((view.H - view.HY) * 0.36);
  return {
    u: (-Math.min(view.W * 0.27, view.H * 0.8) * w) / view.F,
    w,
    // Already at rest, side-on. (The design starts it at 0 and lets it swing
    // round in the first seconds, which would move the scene on load even
    // with reduced motion; this is where that swing ends.)
    th: restingHeading(0),
    v: 0,
    roll: 0,
    goal: null,
  };
}

/** The goal for a point on the canvas (device px), kept within reach. */
export function goalAt(view: View, x: number, y: number): Point {
  const w = Math.max(
    nearestWater(view),
    Math.min(FAR, distanceAt(view, Math.max(2 + view.HY, y))),
  );
  return reachable(view, [((x - view.CX) * w) / view.F, w]);
}

/**
 * A goal moved to where the boat can actually go: on the visible water and
 * outside the towers and piers (a tap at a pier's foot means "go to the pier").
 */
export function reachable(view: View, [gu, gw]: Point): Point {
  const w = clamp(gw, nearestWater(view), FAR);
  const lim = halfWidthAt(view, w);
  const [x, y] = toBridge(clamp(gu, -lim, lim), w);
  const clear = keepClear(x, y);
  return toView(clear.x, clear.y);
}

/**
 * The heading it settles on at rest: nearly side-on, bow still pointing the
 * way it was going (right, or left).
 */
export const restingHeading = (th: number): number =>
  Math.cos(th) >= 0 ? 0.14 : Math.PI - 0.14;

/** The shortest signed turn from heading a to heading b. */
const turn = (a: number, b: number) =>
  Math.atan2(Math.sin(b - a), Math.cos(b - a));

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

/**
 * Pushes a point (bridge metres) out of the towers and the nearest piers.
 * Returns the point and how many of them it had to be pushed out of.
 */
export function keepClear(
  x: number,
  y: number,
): { x: number; y: number; hits: number } {
  let px = x;
  let py = y;
  let hits = 0;
  const off = (cx: number, cy: number, rx: number, ry: number) => {
    const a = (px - cx) / rx;
    const b = (py - cy) / ry;
    const d = Math.hypot(a, b);
    if (d < 1 && d > 0) {
      px = cx + (a / d) * rx;
      py = cy + (b / d) * ry;
      hits++;
    }
  };
  const t = TOWER_KEEP_OUT;
  off(t.x, t.y, t.rx, t.ry);
  const p = Math.round(px / PIER_SPACING) * PIER_SPACING;
  if (Math.abs(p) >= MAIN_SPAN) {
    for (const lane of [-LANE, LANE]) {
      off(p, lane + bend(p), PIER_KEEP_OUT.rx, PIER_KEEP_OUT.ry);
    }
  }
  return { x: px, y: py, hits };
}

/** True when the boat is beyond the bridge, so the bridge is drawn over it. */
export function isBehindBridge(boat: Boat): boolean {
  const [x, y] = toBridge(boat.u, boat.w);
  return y > bend(x);
}

/** The boat after dt seconds: steering, weight, staying in view, missing the piers. */
export function stepBoat(boat: Boat, keys: Keys, dt: number, view: View): Boat {
  let { u, w, th, v, roll, goal } = boat;
  let stall = boat.stall ?? 0;
  const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const kw = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  // Arrow keys aim 60 m ahead, renewed every step while held.
  if (kx || kw) goal = [u + kx * 60, w + kw * 60];
  // A tapped goal stays reachable, also after the view changes size.
  else if (goal) goal = reachable(view, goal);

  let push = 0;
  let steer = 0;
  let before = Infinity;
  // How far it still has to go: it eases off as it arrives.
  let gap = Infinity;
  if (goal) {
    const du = goal[0] - u;
    const dw = goal[1] - w;
    const d = Math.hypot(du, dw);
    before = d;
    gap = d;
    if (d < 7) goal = null;
    else {
      const e = turn(th, Math.atan2(dw, du));
      steer = clamp(e * 1.6, -1, 1);
      // Faster on long trips: past 120 m it pushes up to 2.6 times harder.
      push =
        Math.min(1, d / 45) *
        (1 + Math.min(1.6, Math.max(0, d - 120) / 160)) *
        (0.35 + 0.65 * Math.max(0, Math.cos(e)));
    }
  }
  // Slow to gain speed, quicker to shed it, and never faster than 0.7 m/s
  // for each metre still to go, so it stops close to where it was sent.
  const want = Math.min(push * 27.4, gap * 0.7);
  v += (want - v) * (want < v ? 1.6 : 0.62) * dt;
  th += steer * dt * (0.55 + Math.min(1, v / 12) * 0.75);
  // At rest it swings round to show its side, so it never ends up end-on,
  // as a thin line.
  if (!goal && v < 5)
    th += turn(th, restingHeading(th)) * Math.min(1, dt * 1.1);
  roll += (-steer * Math.min(1, v / 14) * 0.26 - roll) * Math.min(1, dt * 2.2);
  u += Math.cos(th) * v * dt;
  w += Math.sin(th) * v * dt;

  // Stay in view, and go between the piers, not through them.
  const free: Point = [u, w];
  w = clamp(w, nearestWater(view), FAR);
  const lim = halfWidthAt(view, w);
  u = clamp(u, -lim, lim);
  const [x, y] = toBridge(u, w);
  const clear = keepClear(x, y);
  if (clear.hits) {
    // Each obstacle it touches takes a little speed off.
    v *= 0.96 ** clear.hits;
    [u, w] = toView(clear.x, clear.y);
  }

  // Held back and getting no closer (pressed against a pier, say): give up,
  // so the boat comes to rest instead of pushing for ever.
  const blocked = free[0] !== u || free[1] !== w;
  if (
    goal &&
    blocked &&
    Math.hypot(goal[0] - u, goal[1] - w) >= before - 1e-6
  ) {
    stall += dt;
  } else {
    stall = 0;
  }
  if (stall > STALL_LIMIT) {
    goal = null;
    stall = 0;
  }
  return { u, w, th, v, roll, goal, stall };
}

/** True while anything still moves: sailing, drifting, swinging round to
 * rest side-on, or a wake fading. */
export function isMoving(boat: Boat, wake: WakePoint[]): boolean {
  return (
    boat.goal !== null ||
    Math.abs(turn(boat.th, restingHeading(boat.th))) > 0.02 ||
    boat.v > 0.15 ||
    wake.length > 0
  );
}

const WAKE_LIFE = 5;

/** The wake after dt seconds: a new point behind the stern while under way. */
export function stepWake(
  wake: WakePoint[],
  boat: Boat,
  dt: number,
): WakePoint[] {
  const next = [...wake];
  if (boat.v > 1.2) {
    const last = next[next.length - 1];
    if (!last || Math.hypot(last.u - boat.u, last.w - boat.w) > 1.6) {
      next.push({
        u: boat.u - Math.cos(boat.th) * 3.4,
        w: boat.w - Math.sin(boat.th) * 3.4,
        th: boat.th,
        s: Math.min(1, boat.v / 14),
        t: 0,
      });
    }
  }
  return next
    .map((p) => ({ ...p, t: p.t + dt }))
    .filter((p) => p.t <= WAKE_LIFE);
}

function paintWake(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  wake: WakePoint[],
): void {
  const { F } = view;
  const c = foam(look);
  for (const e of [-1, 1]) {
    const edge = (q: WakePoint) => {
      const k = 0.7 + q.t * 2.1;
      return onWater(
        view,
        q.u - Math.sin(q.th) * e * k,
        q.w + Math.cos(q.th) * e * k,
        0,
      );
    };
    for (let i = 1; i < wake.length; i++) {
      const a = wake[i - 1] as WakePoint;
      const b = wake[i] as WakePoint;
      if (Math.hypot(a.u - b.u, a.w - b.w) > 9) continue;
      g.strokeStyle = css(c, 0.6 * b.s * (1 - b.t / 5) ** 1.4);
      g.lineWidth = Math.max(0.6, (F / b.w) * (0.16 + b.t * 0.06));
      g.beginPath();
      g.moveTo(...edge(a));
      g.lineTo(...edge(b));
      g.stroke();
    }
  }
  // Churned water right behind the stern.
  for (let i = wake.length - 1; i >= 0 && (wake[i] as WakePoint).t < 1.8; i--) {
    const q = wake[i] as WakePoint;
    const [X, Y] = onWater(view, q.u, q.w, 0);
    const r = (F / q.w) * (0.5 + q.t * 0.8);
    g.fillStyle = css(c, 0.3 * q.s * (1 - q.t / 1.8));
    g.beginPath();
    g.ellipse(X, Y, r * 1.4, Math.max(0.6, r * 0.2), 0, 0, 7);
    g.fill();
  }
}

/** The boat, its wake, reflection and shadow; clock (seconds) drives the rocking. */
export function paintBoat(
  g: CanvasRenderingContext2D,
  view: View,
  look: Look,
  boat: Boat,
  wake: WakePoint[],
  clock: number,
): void {
  paintWake(g, view, look, wake);
  const { W, H, F } = view;
  const { shade: SH, horizon: HZ, water: WA, orb: OR, night: NT } = look;
  const ct = Math.cos(boat.th);
  const st = Math.sin(boat.th);
  const bob = Math.sin(clock * 1.25) * 0.09;
  const rl = boat.roll + Math.sin(clock * 0.9) * 0.035;
  const cr = Math.cos(rl);
  const sr = Math.sin(rl);
  const pit =
    Math.sin(clock * 1.05 + 1) * 0.018 + Math.min(0.05, boat.v * 0.003);
  const scale = F / boat.w;

  /** A colour as lit by the hour: shaded, darker at night, hazier far away. */
  const lit = (c: RGB, k: number) =>
    css(
      mix(
        mix(c, SH, 0.18 + 0.45 * NT).map((v) => v * (1 - 0.42 * NT)) as RGB,
        HZ,
        Math.min(0.55, boat.w / 2200),
      ).map((v) => v * k) as RGB,
    );

  /** The hull and everything on it; m = 1 upright, -1 its reflection. */
  const hull = (m: 1 | -1) => {
    /** l metres along the boat, b across, z up, rolled and pitched. */
    const T = (l: number, b: number, z: number): Point => {
      const y = b * cr - z * sr;
      const h = b * sr + z * cr + bob + l * pit;
      return onWater(
        view,
        boat.u + l * ct - y * st,
        boat.w + l * st + y * ct,
        h * m,
      );
    };
    const poly = (p: Point[], fill: string) => {
      g.beginPath();
      for (const a of p) g.lineTo(a[0], a[1]);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    const line = (p: Point[], stroke: string, width: number) => {
      g.beginPath();
      for (const a of p) g.lineTo(a[0], a[1]);
      g.strokeStyle = stroke;
      g.lineWidth = Math.max(0.6, scale * width);
      g.stroke();
    };
    const N = 14;
    const at = (i: number) => -1 + (2 * i) / N;
    const hb = (t: number) =>
      1.12 * Math.max(0, 1 - Math.abs(t) ** (t > 0 ? 2.1 : 4.5)) ** 0.8;
    const zs = (t: number) => 0.72 + (t > 0 ? 1.05 * t ** 2.6 : 0.28 * t * t);
    const L = (t: number) => t * 3.7;
    /** One line along the hull: f = height (0 keel, 1 gunwale), e = side. */
    const row = (f: number, e: number, k?: number) =>
      Array.from({ length: N + 1 }, (_, i) => {
        const t = at(i);
        return T(
          L(t) * (k ? 1 - 0.11 * (1 - f) : 1),
          e * hb(t) * (0.72 + 0.28 * f),
          zs(t) * f - 0.05,
        );
      });

    const rim = row(1, -1).concat(row(1, 1).reverse());
    poly(rim, lit([70, 48, 36], 0.62));
    // Thwarts, net and the fisherman sit inside the hull.
    for (const l of [-1.9, -0.2, 1.3]) {
      poly(
        [
          T(l, -1, 0.62),
          T(l + 0.3, -1, 0.62),
          T(l + 0.3, 1, 0.62),
          T(l, 1, 0.62),
        ],
        lit([150, 108, 72], 0.95),
      );
    }
    const side = (e: number) => {
      poly(
        row(1, e, 1).concat(row(0, e, 1).reverse()),
        lit([38, 104, 140], e * ct > 0 ? 0.72 : 1),
      );
      poly(
        row(1, e, 1).concat(row(0.8, e, 1).reverse()),
        lit([232, 120, 52], e * ct > 0 ? 0.8 : 1.05),
      );
      line(row(0.52, e, 1), lit([238, 232, 214], 0.95), 0.05);
    };
    const crew = () => {
      const z = 0.55;
      line(
        [T(-2.3, 0.15, z), T(-2.25, 0.1, z + 0.75)],
        lit([48, 52, 70], 1),
        0.34,
      );
      line(
        [T(-2.25, 0.1, z + 0.65), T(-2.2, 0.1, z + 1.25)],
        lit([222, 208, 184], 1),
        0.42,
      );
      line(
        [T(-2.2, 0.1, z + 1.15), T(-2.8, 0, z + 0.72)],
        lit([130, 84, 58], 1),
        0.12,
      );
      const head = T(-2.18, 0.1, z + 1.52);
      g.fillStyle = lit([112, 72, 50], 1);
      g.beginPath();
      g.arc(head[0], head[1], Math.max(0.8, scale * 0.17), 0, 7);
      g.fill();
      line([T(-2.8, 0, z + 0.75), T(-3.9, 0, 0.1)], lit([90, 66, 48], 1), 0.08);
    };
    // The wind fills the sail to the side we lean away from.
    const rig = () => {
      const full =
        0.55 + Math.min(0.5, boat.v * 0.035) + Math.sin(clock * 1.7) * 0.05;
      const sg = rl > 0 ? -1 : 1;
      const A = T(2.55, 0, 1.5);
      const B = T(-0.9, 0.1 * sg, 7.1);
      const E = T(-2.3, 0.5 * sg, 1.9);
      const q = (p: Point, o: Point, k: number): Point => [
        (p[0] + o[0]) / 2 + k * scale * (st * 0.9 - ct * 0.35) * sg,
        (p[1] + o[1]) / 2 + k * scale * 0.18,
      ];
      line([T(0.6, 0, 0.5), T(0.6, 0, 5.5)], lit([110, 80, 56], 1), 0.13);
      const m1 = q(B, E, full * 0.8);
      const m2 = q(E, A, full * 1.3);
      g.beginPath();
      g.moveTo(...A);
      g.lineTo(...B);
      g.quadraticCurveTo(...m1, ...E);
      g.quadraticCurveTo(m2[0], m2[1] + scale * 0.25, ...A);
      const G = g.createLinearGradient(A[0], A[1], E[0], E[1]);
      G.addColorStop(
        0,
        lit(mix([244, 232, 206], OR, NT > 0.5 ? 0 : 0.12), 1.02),
      );
      G.addColorStop(0.55, lit([226, 208, 176], 0.95));
      G.addColorStop(1, lit([188, 164, 134], 0.86));
      g.fillStyle = G;
      g.fill();
      // Seams across the sail.
      g.strokeStyle = lit([120, 98, 76], 1);
      g.globalAlpha *= 0.35;
      g.lineWidth = Math.max(0.5, scale * 0.03);
      for (const k of [0.25, 0.5, 0.75]) {
        const from: Point = [
          A[0] + (B[0] - A[0]) * k,
          A[1] + (B[1] - A[1]) * k,
        ];
        const to: Point = [A[0] + (E[0] - A[0]) * k, A[1] + (E[1] - A[1]) * k];
        g.beginPath();
        g.moveTo(...from);
        g.quadraticCurveTo(...q(from, to, full * 0.6), ...to);
        g.stroke();
      }
      g.globalAlpha /= 0.35;
      line([A, T(-1.05, 0.1 * sg, 7.35)], lit([96, 68, 48], 1), 0.11);
      line(
        [T(-2.3, 0.5 * sg, 1.9), T(-2.4, 0, 1.3)],
        lit([90, 80, 70], 1),
        0.03,
      );
    };

    const nearSide = ct >= 0 ? -1 : 1;
    crew();
    rig();
    side(-nearSide * (Math.abs(st) > 0.9 ? 1 : 0) || nearSide);
    side(nearSide);
    // A lantern at the stern after dark (not in the reflection).
    if (NT > 0.2 && m > 0) {
      const p = T(-3.1, 0, 2.3);
      line([T(-3.1, 0, 0.8), p], lit([90, 70, 50], 1), 0.06);
      const R = scale * 5;
      const G = g.createRadialGradient(...p, 0, ...p, R);
      G.addColorStop(0, css([255, 232, 175], NT));
      G.addColorStop(0.12, css([255, 190, 95], 0.6 * NT));
      G.addColorStop(1, "rgba(255,170,70,0)");
      g.fillStyle = G;
      g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R);
    }
  };

  const base = onWater(view, boat.u, boat.w, 0);
  // Reflection, faint and only below the waterline.
  g.save();
  g.globalAlpha = 0.3;
  g.beginPath();
  g.rect(0, base[1] - scale * 0.4, W, H);
  g.clip();
  hull(-1);
  g.restore();
  // Shadow on the water.
  g.fillStyle = css(mix(WA, [8, 16, 34], 0.65), 0.4);
  g.beginPath();
  g.ellipse(
    base[0],
    base[1] + scale * 0.1,
    scale * (0.9 + 2.9 * Math.abs(ct)),
    Math.max(1, scale * (0.12 + 0.12 * Math.abs(st))),
    0,
    0,
    7,
  );
  g.fill();
  // Lantern light on the water.
  if (NT > 0.2) {
    const R = scale * 7;
    g.save();
    g.translate(base[0], base[1] + scale * 0.5);
    g.scale(1, 0.2);
    const G = g.createRadialGradient(0, 0, 0, 0, 0, R);
    G.addColorStop(0, css([255, 190, 100], 0.4 * NT));
    G.addColorStop(1, "rgba(255,170,70,0)");
    g.fillStyle = G;
    g.fillRect(-R, -R, 2 * R, 2 * R);
    g.restore();
  }
  hull(1);
}
