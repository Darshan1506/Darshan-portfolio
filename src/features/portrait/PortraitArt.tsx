import styles from "./Portrait.module.css";

/**
 * The owner's portrait, drawn from his photo and used with his approval: do
 * not replace, redraw or regenerate it. Two versions of him in one SVG, as in
 * the approved design:
 *
 * - the sketch (`.ink`), in the theme's ink colour, whose eyes already blink
 *   and follow the cursor;
 * - the painting (`.paint`), revealed by eight thick brush strokes in an SVG
 *   mask from the shirt up. Back to front: the body, then the head holding
 *   its image, two vector eyes, the eyebrows and the glasses. The three
 *   images are 420 px and share the same frame.
 *
 * The head, glasses and irises follow `--x` and `--y`, set on the button.
 * Every line has pathLength="1", so a dash of 1 draws it.
 */

/** The painting's layers in public/, back to front. */
export const LAYERS = {
  body: "/portrait/body.webp",
  head: "/portrait/head.webp",
  glasses: "/portrait/glasses.webp",
} as const;

/** Brush strokes, bottom to top: each sweeps across the portrait in turn. */
const BRUSH = [
  "M16 105Q38 99 60 104T104 102",
  "M103 93Q81 87 59 92T15 90",
  "M18 81Q39 75 60 80T102 78",
  "M96 69Q78 63 60 68T24 66",
  "M24 57Q42 51 60 56T96 54",
  "M95 45Q78 39 60 44T25 42",
  "M26 33Q43 27 60 32T94 30",
  "M92 21Q76 15 61 20T30 18",
];

/** The sketch: shoulders, collar and neck. */
const BODY = [
  "M36 81C28 84.500 19 87 12 91",
  "M77 79C86 79 93 82 101 88C104 91.500 106.500 96 108.500 100",
  "M44 72C39 75 37 79 36 81C33 88 31 97 31 110C38 110 43 109 46 106C43 100 41 92 41 86",
  "M75 76C77 78 78 80 78.500 83C80 90 81 96 82 101C78 99 75 96 73 92C70 98 66 101 64 102C62 105 61 109 60 113",
  "M46 106C51 108 56 109 61 109",
  "M44.500 71C44.500 78 42 82 41.500 88",
  "M74.500 72C74.500 79 73 86 71 95",
];

/** The sketch: jaw, ears, hair, nose and mouth. */
const HEAD = [
  "M42 62C43 67 46 71 50 75C54 78 58 79 61 79C66 79 70 76 74 71C77 67 79 64 79.500 60",
  "M40 47C36 46 34.500 48 35 52C36 58 37 64 41 64C42 64 42.500 62 42 60",
  "M81 47C83 45 86 45 86 48C85.500 54 84 62 81 63C79.500 63 79 61 79.500 59",
  "M39 46C37 42 37.500 37 37 33C36 28 39 26 41 23C46 17 52 14 58 14.500C68 14 76 18 79 25C82 30 82.500 37 81.500 44",
  "M40.500 41C41 36 42 32 45 31C53 31 57 26 65 24.500C68 28 71 32.500 75 32.500C76.500 32 76 30 75.500 29",
  "M65 24.500C71 24 76 27 78 31C79.500 35 80 38 80 42",
  "M80 25C85 30 87 37 85 43",
  "M47 24C53 20 60 20 66 22",
  "M56 55C57 57 59 56 60 57C62 57 64 57 65.500 55",
  "M53 62.800C55 61 57.500 60.200 60 60.800",
  "M63.500 60.600C66 60 68.500 60.500 70 62",
  "M55.500 64.100C58 65.200 60.500 64.500 62 64.900C64 64.500 66.500 64.800 69 63",
  "M59 67.500Q62 68.900 65 67.300",
  "M60 71.500Q62 72.300 64 71.400",
];

/** The sketch: the glasses. */
const SPECS = [
  "M42.300 46.300a7.400 6.900 0 1 0 14.800 0a7.400 6.900 0 1 0-14.800 0",
  "M62.700 45a7.300 6.600 0 1 0 14.600 0a7.300 6.600 0 1 0-14.600 0",
  "M57 43.500Q60 41 63 43",
  "M42.500 44.500L39.500 45",
  "M77 42.500L82 45",
];

/** The painted eyes: the eye's outline, its upper lid line, the lower lid
 * shown while it is shut, and the iris's centre and highlight. */
const EYES = [
  {
    side: "l",
    shape: "M45.6 47.3Q50 43 54.3 47Q50 50.5 45.6 47.3Z",
    upper: "M45.6 47.3Q50 43 54.3 47",
    lid: "M45.8 47.2Q50 49.2 54.1 47",
    iris: [50, 46.7],
    shine: [50.7, 45.9],
  },
  {
    side: "r",
    shape:
      "M65.5 46.199999999999996Q69.9 41.9 74.2 45.9Q69.9 49.4 65.5 46.199999999999996Z",
    upper: "M65.5 46.199999999999996Q69.9 41.9 74.2 45.9",
    lid: "M65.7 46.1Q69.9 48.1 74.0 45.9",
    iris: [69.9, 45.6],
    shine: [70.60000000000001, 44.8],
  },
] as const;

/** The sketch's irises: where each sits. */
const INK_IRIS = { l: [50, 46.8], r: [69.9, 45.6] } as const;

/** Ids: the page has one portrait. */
const MASK = "portrait-brush";
const lidClip = (side: string) => `portrait-lid-${side}`;

const cx = (...names: string[]) => names.map((name) => styles[name]).join(" ");

const lines = (paths: readonly string[]) =>
  paths.map((d) => <path key={d} pathLength="1" d={d} />);

/**
 * `loaded` turns true once the painting should load (on idle, or when the
 * pointer comes near), so its images don't hold up the page.
 */
export function PortraitArt({ loaded }: { loaded: boolean }) {
  return (
    <svg viewBox="10 8 100 100" aria-hidden="true">
      <mask
        id={MASK}
        className={styles.brush}
        maskUnits="userSpaceOnUse"
        x="4"
        y="2"
        width="112"
        height="112"
      >
        {lines(BRUSH)}
      </mask>
      <g className={styles.paint} mask={`url(#${MASK})`}>
        {loaded && (
          <image x="10" y="8" width="100" height="100" href={LAYERS.body} />
        )}
        <g className={styles.head}>
          {loaded && (
            <image x="10" y="8" width="100" height="100" href={LAYERS.head} />
          )}
          {EYES.map((eye) => [
            <g key={eye.side} className={cx("eye", eye.side)}>
              <clipPath id={lidClip(eye.side)}>
                <path d={eye.shape} />
              </clipPath>
              <path d={eye.shape} fill="#f4e7da" />
              <g clipPath={`url(#${lidClip(eye.side)})`}>
                <g className={styles.iris}>
                  <circle
                    cx={eye.iris[0]}
                    cy={eye.iris[1]}
                    r="2.25"
                    fill="#2a120c"
                  />
                  <circle
                    cx={eye.iris[0]}
                    cy={eye.iris[1]}
                    r="1.8"
                    fill="#6b3a20"
                  />
                  <circle
                    cx={eye.iris[0]}
                    cy={eye.iris[1]}
                    r="1.05"
                    fill="#120818"
                  />
                  <circle
                    cx={eye.shine[0]}
                    cy={eye.shine[1]}
                    r=".55"
                    fill="#fff"
                  />
                </g>
              </g>
              <path
                d={eye.upper}
                fill="none"
                stroke="#1b1030"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
            </g>,
            <path
              key={`lid-${eye.side}`}
              className={cx("lid", eye.side)}
              d={eye.lid}
              fill="none"
              stroke="#1b1030"
              strokeWidth="1.25"
              strokeLinecap="round"
            />,
          ])}
          <g className={styles.brows} fill="none" strokeLinecap="round">
            <path
              d="M44.500 38.400C47 36.300 51 35.900 54.500 37.300M65.500 36.500C69 34.800 73 34.900 76 37"
              stroke="#1d1440"
              strokeWidth="2"
            />
            <path
              d="M46 37.400C48 36.300 50.500 36 53 36.600M67.500 35.600C70 34.900 72.500 35 74.500 35.900"
              stroke="#5a49a8"
              strokeWidth=".6"
            />
          </g>
          <g className={styles.specs}>
            {loaded && (
              <image
                x="10"
                y="8"
                width="100"
                height="100"
                href={LAYERS.glasses}
              />
            )}
          </g>
        </g>
      </g>
      <g className={styles.ink}>
        {lines(BODY)}
        <g className={styles.head}>
          {lines(HEAD)}
          {(["l", "r"] as const).map((side) => (
            <g key={side} className={cx("eye", side)}>
              <ellipse
                className={styles.iris}
                cx={INK_IRIS[side][0]}
                cy={INK_IRIS[side][1]}
                rx="1"
                ry="1.500"
              />
            </g>
          ))}
          <g className={styles.specs}>{lines(SPECS)}</g>
        </g>
      </g>
    </svg>
  );
}
