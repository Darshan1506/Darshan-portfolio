import { describe, expect, it } from "vitest";
import {
  type Boat,
  goalAt,
  isBehindBridge,
  isMoving,
  keepClear,
  keysFrom,
  NO_KEYS,
  PIER_KEEP_OUT,
  reachable,
  restingHeading,
  startingBoat,
  stepBoat,
  stepWake,
  TOWER_KEEP_OUT,
  type WakePoint,
} from "@/features/sea-link/engine/boat";
import { pierPositions } from "@/features/sea-link/engine/bridge";
import { bend, createView, LANE } from "@/features/sea-link/engine/projection";
import { createRandom } from "@/features/sea-link/engine/random";
import {
  FAR,
  halfWidthAt,
  nearestWater,
  toBridge,
  toView,
} from "@/features/sea-link/engine/sea";

/** Arriving (within 7 m of the goal), it is down to this speed, m/s. */
const ARRIVAL_SPEED = 10;
/** And it comes to rest within this many metres of the goal. */
const STOP_WITHIN = 5;

const views = [
  createView(1200 * 2, 400 * 2, 2),
  createView(390 * 2, 270 * 2, 2),
  createView(720, 270, 1),
];

/** How far inside an ellipse a point is: below 1 is inside. */
const inside = (
  x: number,
  y: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
) => Math.hypot((x - cx) / rx, (y - cy) / ry);

/** The smallest such value over the towers and every pier. */
function clearance(boat: Boat): number {
  const [x, y] = toBridge(boat.u, boat.w);
  const t = TOWER_KEEP_OUT;
  let least = inside(x, y, t.x, t.y, t.rx, t.ry);
  for (const p of pierPositions()) {
    for (const lane of [-LANE, LANE]) {
      least = Math.min(
        least,
        inside(x, y, p, lane + bend(p), PIER_KEEP_OUT.rx, PIER_KEEP_OUT.ry),
      );
    }
  }
  return least;
}

/** Sails for a while with random taps and arrow keys, checking every step. */
function voyage(
  seed: number,
  check: (boat: Boat, view: (typeof views)[number]) => void,
) {
  const random = createRandom(seed);
  for (const view of views) {
    let boat = startingBoat(view);
    let keys = NO_KEYS;
    for (let step = 0; step < 4000; step++) {
      const r = random();
      if (r < 0.01) {
        // A tap somewhere on the water.
        boat = {
          ...boat,
          goal: goalAt(
            view,
            random() * view.W,
            view.HY + random() * (view.H - view.HY),
          ),
        };
      } else if (r < 0.02) {
        const names = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
        keys = keysFrom(names.filter(() => random() < 0.35));
        if (!keys.left && !keys.right && !keys.up && !keys.down) {
          boat = { ...boat, goal: null };
        }
      }
      boat = stepBoat(boat, keys, 0.016 + random() * 0.044, view);
      check(boat, view);
    }
  }
}

describe("the boat", () => {
  it("starts on the water, left of centre, at rest", () => {
    for (const view of views) {
      const boat = startingBoat(view);
      expect(boat.u).toBeLessThan(0);
      expect(boat.w).toBeGreaterThan(nearestWater(view));
      expect(boat.v).toBe(0);
      expect(boat.goal).toBeNull();
    }
  });

  it("sails to where the water was tapped, then stops", () => {
    const view = views[0] as (typeof views)[number];
    const goal = goalAt(
      view,
      view.W * 0.7,
      view.HY + (view.H - view.HY) * 0.45,
    );
    let boat: Boat = { ...startingBoat(view), goal };
    for (let i = 0; i < 2000 && boat.goal; i++)
      boat = stepBoat(boat, NO_KEYS, 0.04, view);
    expect(boat.goal).toBeNull();
    expect(Math.hypot(boat.u - goal[0], boat.w - goal[1])).toBeLessThan(7);
    for (let i = 0; i < 500; i++) boat = stepBoat(boat, NO_KEYS, 0.04, view);
    expect(boat.v).toBeLessThan(0.15);
  });

  it("speeds up slowly: it has weight", () => {
    const view = views[0] as (typeof views)[number];
    let boat: Boat = {
      ...startingBoat(view),
      goal: goalAt(view, view.W, view.H * 0.9),
    };
    boat = stepBoat(boat, NO_KEYS, 0.06, view);
    expect(boat.v).toBeGreaterThan(0);
    // It gains 62% of the way to its speed per second, so a first step of
    // 0.06 s is only a few per cent of it.
    expect(boat.v).toBeLessThan(1.5);
    for (let i = 0; i < 10; i++) boat = stepBoat(boat, NO_KEYS, 0.06, view);
    expect(boat.v).toBeLessThan(15);
  });

  it("goes faster on long trips than on short ones", () => {
    const view = views[0] as (typeof views)[number];
    // Straight out across the water, away from us: 60 m, then 400 m.
    const top = (metres: number) => {
      const start = startingBoat(view);
      let boat: Boat = {
        ...start,
        th: Math.PI / 2,
        goal: [start.u, start.w + metres],
      };
      let fastest = 0;
      for (let i = 0; i < 3000 && boat.goal; i++) {
        boat = stepBoat(boat, NO_KEYS, 0.04, view);
        fastest = Math.max(fastest, boat.v);
      }
      return fastest;
    };
    expect(top(400)).toBeGreaterThan(top(60) * 2);
  });

  it("eases off as it arrives, and stops close to where it was sent", () => {
    const random = createRandom(7);
    let arrivals = 0;
    for (const view of views) {
      for (let trip = 0; trip < 20; trip++) {
        let boat = startingBoat(view);
        const goal = goalAt(
          view,
          random() * view.W,
          view.HY + 6 * view.D + random() * (view.H - view.HY - 6 * view.D),
        );
        boat = { ...boat, goal };
        for (let i = 0; i < 3000 && boat.goal; i++) {
          boat = stepBoat(boat, NO_KEYS, 0.04, view);
        }
        const target = reachable(view, goal);
        const gap = Math.hypot(boat.u - target[0], boat.w - target[1]);
        // Some goals can't be reached (behind a pier, say); it gives up on
        // those. On arrival it has already slowed right down.
        if (gap < 7) {
          arrivals++;
          expect(boat.v).toBeLessThan(ARRIVAL_SPEED);
          // Then it coasts to a stop close by, not far past.
          for (let i = 0; i < 500; i++) {
            boat = stepBoat(boat, NO_KEYS, 0.04, view);
          }
          expect(
            Math.hypot(boat.u - target[0], boat.w - target[1]),
          ).toBeLessThan(STOP_WITHIN);
        }
      }
    }
    expect(arrivals).toBeGreaterThan(40);
  });

  it("always settles side-on, whichever way it was heading", () => {
    for (const view of views) {
      for (let k = 0; k < 24; k++) {
        const heading = (k / 24) * Math.PI * 2 - Math.PI;
        let boat: Boat = { ...startingBoat(view), th: heading };
        for (let i = 0; i < 400; i++)
          boat = stepBoat(boat, NO_KEYS, 0.04, view);
        // Nearly side-on (8 degrees off), never end-on.
        const side = Math.abs(Math.sin(boat.th));
        expect(Math.abs(Math.cos(boat.th))).toBeGreaterThan(0.98);
        expect(side).toBeLessThan(0.2);
        // Bow still the way it was going: right stays right, left stays left.
        if (Math.abs(Math.cos(heading)) > 0.05) {
          expect(Math.sign(Math.cos(boat.th))).toBe(
            Math.sign(Math.cos(heading)),
          );
        }
        const off = boat.th - restingHeading(boat.th);
        expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(
          0.02,
        );
        expect(isMoving(boat, [])).toBe(false);
      }
    }
  });

  it("goes right while the right arrow is held", () => {
    const view = views[0] as (typeof views)[number];
    let boat = startingBoat(view);
    const start = boat.u;
    for (let i = 0; i < 100; i++)
      boat = stepBoat(boat, keysFrom(["ArrowRight"]), 0.04, view);
    expect(boat.u).toBeGreaterThan(start + 5);
  });

  it("goes away from us while the up arrow is held", () => {
    const view = views[0] as (typeof views)[number];
    let boat = startingBoat(view);
    const start = boat.w;
    for (let i = 0; i < 200; i++)
      boat = stepBoat(boat, keysFrom(["ArrowUp"]), 0.04, view);
    expect(boat.w).toBeGreaterThan(start + 5);
  });

  it("stays on the visible water, whatever it is asked to do", () => {
    for (const seed of [1, 2, 3, 11]) {
      voyage(seed, (boat, view) => {
        expect(boat.w).toBeGreaterThanOrEqual(nearestWater(view) - 1e-9);
        // A pier near the far limit can nudge it a hair further, as in
        // the design.
        expect(boat.w).toBeLessThanOrEqual(FAR + 1);
        expect(Math.abs(boat.u)).toBeLessThanOrEqual(
          halfWidthAt(view, boat.w) + 1e-9,
        );
        expect(Number.isFinite(boat.th)).toBe(true);
      });
    }
  });

  it("never enters a pier or the towers", () => {
    for (const seed of [1, 2, 3, 11]) {
      voyage(seed, (boat) => {
        expect(clearance(boat)).toBeGreaterThanOrEqual(1 - 1e-9);
      });
    }
  });

  it("is pushed out of a pier it is placed in, and slowed", () => {
    const view = views[0] as (typeof views)[number];
    // The pier under the far carriageway at -250 m: the nearest pier within
    // the boat's reach (760 m out, inside the visible width).
    const p = -250;
    const [u, w] = toView(p, -LANE + bend(p) + 2);
    const boat: Boat = { u, w, th: 0, v: 10, roll: 0, goal: null };
    const next = stepBoat(boat, NO_KEYS, 0, view);
    expect(clearance(next)).toBeGreaterThanOrEqual(1 - 1e-9);
    expect(next.v).toBeLessThan(10);
  });

  it("comes to rest after any tap on the water, even where it can't go", () => {
    const random = createRandom(5);
    for (const view of views) {
      let boat = startingBoat(view);
      for (let tap = 0; tap < 60; tap++) {
        // Anywhere on the water: edges, pier feet and the pylons included.
        const x = random() * view.W;
        const y = view.HY + 3 * view.D + random() * (view.H - view.HY);
        boat = { ...boat, goal: goalAt(view, x, y) };
        for (let i = 0; i < 3000 && boat.goal; i++) {
          boat = stepBoat(boat, NO_KEYS, 0.04, view);
        }
        expect(boat.goal).toBeNull();
      }
    }
  });

  it("can sail between the piers, under the bridge", () => {
    const p = -275;
    // Halfway between two piers, on the bridge's centre line.
    expect(keepClear(p, bend(p)).hits).toBe(0);
  });

  it("is behind the bridge beyond it, in front of it on our side", () => {
    const [u1, w1] = toView(-600, bend(-600) + 60);
    const [u2, w2] = toView(-600, bend(-600) - 60);
    const boat = startingBoat(views[0] as (typeof views)[number]);
    expect(isBehindBridge({ ...boat, u: u1, w: w1 })).toBe(true);
    expect(isBehindBridge({ ...boat, u: u2, w: w2 })).toBe(false);
  });
});

describe("the wake", () => {
  it("is left only while under way, and fades within five seconds", () => {
    const view = views[0] as (typeof views)[number];
    // At rest and already side-on.
    const boat = { ...startingBoat(view), th: restingHeading(0) };
    expect(stepWake([], boat, 0.04)).toEqual([]);

    let wake: WakePoint[] = [];
    let moving: Boat = { ...boat, v: 8 };
    for (let i = 0; i < 50; i++) {
      moving = { ...moving, u: moving.u + 0.4 };
      wake = stepWake(wake, moving, 0.04);
    }
    expect(wake.length).toBeGreaterThan(5);
    expect(isMoving(boat, wake)).toBe(true);
    for (let i = 0; i < 130; i++) wake = stepWake(wake, boat, 0.04);
    expect(wake).toEqual([]);
    expect(isMoving(boat, wake)).toBe(false);
  });
});
