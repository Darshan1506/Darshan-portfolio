import styles from "./Portrait.module.css";

/**
 * The owner's portrait, drawn from his photo and used with his approval: do
 * not replace, redraw or regenerate it. Two aligned layers, as in the approved
 * design: the painting (public/portrait.webp, 420 px), revealed by eight
 * thick brush strokes in an SVG mask from the shirt up to the hair, and the
 * line drawing on top. Every path has pathLength="1", so a dash of 1 draws it.
 */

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

/** The line drawing, in the theme's ink colour. */
const LINES = [
  "M36 81C28 84.500 19 87 12 91",
  "M77 79C86 79 93 82 101 88C104 91.500 106.500 96 108.500 100",
  "M44 72C39 75 37 79 36 81C33 88 31 97 31 110C38 110 43 109 46 106C43 100 41 92 41 86",
  "M75 76C77 78 78 80 78.500 83C80 90 81 96 82 101C78 99 75 96 73 92C70 98 66 101 64 102C62 105 61 109 60 113",
  "M46 106C51 108 56 109 61 109",
  "M44.500 71C44.500 78 42 82 41.500 88",
  "M74.500 72C74.500 79 73 86 71 95",
  "M42 62C43 67 46 71 50 75C54 78 58 79 61 79C66 79 70 76 74 71C77 67 79 64 79.500 60",
  "M40 47C36 46 34.500 48 35 52C36 58 37 64 41 64C42 64 42.500 62 42 60",
  "M81 47C83 45 86 45 86 48C85.500 54 84 62 81 63C79.500 63 79 61 79.500 59",
  "M39 46C37 42 37.500 37 37 33C36 28 39 26 41 23C46 17 52 14 58 14.500C68 14 76 18 79 25C82 30 82.500 37 81.500 44",
  "M40.500 41C41 36 42 32 45 31C53 31 57 26 65 24.500C68 28 71 32.500 75 32.500C76.500 32 76 30 75.500 29",
  "M65 24.500C71 24 76 27 78 31C79.500 35 80 38 80 42",
  "M80 25C85 30 87 37 85 43",
  "M47 24C53 20 60 20 66 22",
  "M42.300 46.300a7.400 6.900 0 1 0 14.800 0a7.400 6.900 0 1 0-14.800 0",
  "M62.700 45a7.300 6.600 0 1 0 14.600 0a7.300 6.600 0 1 0-14.600 0",
  "M57 43.500Q60 41 63 43",
  "M42.500 44.500L39.500 45",
  "M77 42.500L82 45",
  "M56 55C57 57 59 56 60 57C62 57 64 57 65.500 55",
  "M53 62.800C55 61 57.500 60.200 60 60.800",
  "M63.500 60.600C66 60 68.500 60.500 70 62",
  "M55.500 64.100C58 65.200 60.500 64.500 62 64.900C64 64.500 66.500 64.800 69 63",
  "M59 67.500Q62 68.900 65 67.300",
  "M60 71.500Q62 72.300 64 71.400",
];

/** The mask's id: the page has one portrait. */
const MASK = "portrait-brush";

/**
 * `painting` is the image's address once it should load (on idle, or when the
 * pointer comes near), and null before that, so it doesn't hold up the page.
 */
export function PortraitArt({ painting }: { painting: string | null }) {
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
        {BRUSH.map((d) => (
          <path key={d} pathLength="1" d={d} />
        ))}
      </mask>
      {painting && (
        <image
          mask={`url(#${MASK})`}
          x="10"
          y="8"
          width="100"
          height="100"
          href={painting}
        />
      )}
      <g className={styles.ink}>
        {LINES.map((d) => (
          <path key={d} pathLength="1" d={d} />
        ))}
      </g>
    </svg>
  );
}
