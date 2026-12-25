import styles from "./Portrait.module.css";

/**
 * The stand-in character. To swap in a real portrait, replace this file's
 * SVG and keep its four hooks:
 *   - `styles.paint`: the coloured fill, revealed from the bottom on hover;
 *   - `styles.ink`: the line drawing; every child needs pathLength="1" so it draws itself in;
 *   - `styles.open` and `styles.shut` (with `styles.wink`): the eye that winks.
 * Lines are drawn in the theme's ink colour; fills are fixed colours.
 */
export function PortraitArt() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <g className={styles.paint}>
        <circle cx="60" cy="60" r="55" fill="#ffc22e" />
        <path
          fill="#ff9d1f"
          d="M60 60 40 9A55 55 0 0 1 80 9ZM60 60 111 40A55 55 0 0 1 111 80ZM60 60 9 80A55 55 0 0 1 9 40Z"
        />
        <path
          fill="#12a594"
          d="M10 120C12 97 32 92 47 88Q60 102 73 88C88 92 108 97 110 120Z"
        />
        <path fill="#0b7d74" d="M73 88C88 92 108 97 110 120H84Q86 100 73 88Z" />
        <path fill="#96552f" d="M48 74V89Q60 101 72 89V74Z" />
        <path
          fill="#c17e50"
          d="M36 48C36 74 46 84 60 84S84 74 84 48C84 14 36 14 36 48Z"
        />
        <path fill="#a96a40" d="M84 48C84 74 74 84 60 84 74 78 76 62 76 42Z" />
        <path
          fill="#2b2166"
          d="M34 52C28 24 44 12 62 14C82 12 94 28 86 52C84 42 78 38 74 32C64 40 46 38 40 40C37 44 36 48 34 52Z"
        />
        <path fill="#5a49c4" d="M42 30C46 20 58 17 68 20 58 21 50 25 46 33Z" />
        <g fill="#f7ebe4">
          <rect x="41" y="48" width="16" height="13" rx="5" />
          <rect x="63" y="48" width="16" height="13" rx="5" />
        </g>
        <rect x="25" y="47" width="10" height="21" rx="5" fill="#ef3f6b" />
        <rect x="85" y="47" width="10" height="21" rx="5" fill="#ef3f6b" />
      </g>
      <g className={styles.ink}>
        <path
          pathLength={1}
          d="M10 120C12 97 32 92 47 88Q60 102 73 88C88 92 108 97 110 120"
        />
        <path pathLength={1} d="M48 81V88M72 81V88M53 97V110M67 97V110" />
        <path pathLength={1} d="M36 52C37 74 47 84 60 84S83 74 84 52" />
        <path
          pathLength={1}
          d="M34 52C28 24 44 12 62 14C82 12 94 28 86 52C84 42 78 38 74 32C64 40 46 38 40 40C37 44 36 48 34 52Z"
        />
        <path pathLength={1} d="M30 47C25 2 95 2 90 47" />
        <rect pathLength={1} x="25" y="47" width="10" height="21" rx="5" />
        <rect pathLength={1} x="85" y="47" width="10" height="21" rx="5" />
        <rect pathLength={1} x="41" y="48" width="16" height="13" rx="5" />
        <rect pathLength={1} x="63" y="48" width="16" height="13" rx="5" />
        <path pathLength={1} d="M57 53Q60 51 63 53" />
        <path pathLength={1} d="M60 58 57.500 66Q60 68 62 67" />
        <path pathLength={1} d="M51 73Q60 80 69 73" />
        <path pathLength={1} d="M49 53V56" />
        <path
          pathLength={1}
          className={`${styles.wink} ${styles.open}`}
          d="M71 53V56"
        />
        <path
          pathLength={1}
          className={`${styles.wink} ${styles.shut}`}
          d="M67 55Q71 52 75 55"
        />
      </g>
    </svg>
  );
}
