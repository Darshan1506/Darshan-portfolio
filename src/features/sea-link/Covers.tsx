/**
 * A little cover for each tune, 42 x 42, in the player's order. The first
 * three are ported from the approved design; Zarathustra is the sun rising
 * over a planet's rim, the Valkyries a wing against a storm.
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

const Sunrise = () => (
  <>
    <rect width="42" height="42" fill="#0b0d16" />
    <circle cx="21" cy="29" r="8" fill="#ffd27a" opacity=".22" />
    <path d="M7 29H35" stroke="#fff3cf" strokeWidth=".8" opacity=".8" />
    <circle cx="21" cy="29" r="3.6" fill="#fff6dc" />
    <circle cx="21" cy="62" r="30" fill="#1d2b4a" />
    <path
      d="M-9 62a30 30 0 0 1 60 0"
      fill="none"
      stroke="#8fb0ff"
      strokeWidth="1"
      opacity=".7"
    />
  </>
);

const Valkyries = () => (
  <>
    <rect width="42" height="42" fill="#5b1626" />
    <path
      d="M27 6 21 20h6l-6 14"
      fill="none"
      stroke="#ffb35c"
      strokeWidth="1.6"
      strokeLinejoin="round"
      opacity=".55"
    />
    <g fill="none" stroke="#fbe3cf" strokeWidth="2.4" strokeLinecap="round">
      <path d="M8 31C10 21 17 15 27 13" />
      <path d="M10 33C13 25 19 21 28 19.5" />
      <path d="M12 35C16 29 21 26 29 26" />
    </g>
  </>
);

/** The covers, one per tune in the player's order. */
export const COVERS = [Orbit, Fifth, Elise, Sunrise, Valkyries];
