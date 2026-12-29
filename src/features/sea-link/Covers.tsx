/**
 * A little cover for each tune, 42 x 42, in the player's order. The first
 * four are ported from the approved design; "My music" is the bridge itself,
 * its pylons and cables against a low sun.
 */
const Orbit = () => (
  <>
    <rect width="42" height="42" fill="#1a2347" />
    <circle cx="21" cy="21" r="7.5" fill="#f3e3b8" />
    <ellipse
      cx="21"
      cy="21"
      rx="16"
      ry="5"
      transform="rotate(-24 21 21)"
      fill="none"
      stroke="#8fa2e6"
      strokeWidth="1.3"
    />
    <circle cx="35.5" cy="14" r="1.7" fill="#fff" />
    <g fill="#fff" opacity=".7">
      <circle cx="7" cy="9" r=".7" />
      <circle cx="31" cy="34" r=".8" />
      <circle cx="12" cy="35" r=".6" />
      <circle cx="26" cy="6" r=".6" />
    </g>
  </>
);

const Ode = () => (
  <>
    <rect width="42" height="42" fill="#ffc83d" />
    <g fill="none" stroke="#e8562a" strokeWidth="2.6">
      <path d="M5 42a16 16 0 0 1 32 0M11 42a10 10 0 0 1 20 0" />
    </g>
    <circle cx="21" cy="42" r="4.5" fill="#e8562a" />
    <g stroke="#e8562a" strokeWidth="2" strokeLinecap="round">
      <path d="M21 19V13M10 23 6.5 18M32 23 35.5 18" />
    </g>
  </>
);

const Fifth = () => (
  <>
    <rect width="42" height="42" fill="#7d1730" />
    <g fill="#ffd9c2">
      <circle cx="8.5" cy="16" r="2.4" />
      <circle cx="15.5" cy="16" r="2.4" />
      <circle cx="22.5" cy="16" r="2.4" />
      <rect x="20" y="24.5" width="16" height="4.8" rx="2.4" />
    </g>
  </>
);

const Elise = () => (
  <>
    <rect width="42" height="42" fill="#cfe3dc" />
    <path
      d="M4 25Q8 12 12 21T20 21T28 21Q32 30 38 14"
      fill="none"
      stroke="#1f5e58"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="38" cy="13.5" r="2" fill="#e8705a" />
  </>
);

const Mine = () => (
  <>
    <rect width="42" height="42" fill="#f6e3cf" />
    <circle cx="31" cy="15" r="4.5" fill="#ee5a2f" />
    <g
      fill="none"
      stroke="#2e1a14"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 31H39" strokeWidth="2" />
      <path d="M17.5 8V31M21.5 8V31" strokeWidth="1.8" />
      <path
        d="M17.5 11 5 31M17.5 15 9 31M17.5 19 13 31M21.5 11 37 31M21.5 15 33 31M21.5 19 28 31"
        strokeWidth="1"
      />
    </g>
  </>
);

/** The covers, one per tune in the player's order. */
export const COVERS = [Orbit, Ode, Fifth, Elise, Mine];
