<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project rules

Lasting rules for this repository, taken from `docs/BRIEF-5.md` (which replaces the earlier briefs). The brief is the full specification. `docs/reference-5.html` is the approved design: the owner's content, the Sea Link interaction, its opening and music player, and his living portrait. Where the brief says `reference.html`, read `reference-5.html`. Do not edit any of them. `docs/` is kept locally and ignored by git.

The owner has since changed the content, and his changes win over the brief and the reference: his real name, role, About text, work history and links; a menu of Work and Contact only; and no Projects section, no interactive pieces (PriceLine, HoldButton, RollingNumber) and no writing pages or MDX. In the music player he replaced Ode to Joy with two pieces films made famous: Strauss's "Also sprach Zarathustra" (2001: A Space Odyssey) and Wagner's "Ride of the Valkyries" (Apocalypse Now).

### Design and content

- Match `docs/reference-5.html`: look, spacing, copy, colours and behaviour. Port its logic; do not redesign it, invent content, or paste it in as one component.
- All content lives in `src/content/site.ts`. It is the owner's final text: use it word for word, and don't rewrite, shorten or add to it. Never invent content.
- The portrait is final: the owner's own face, drawn from his photo and used with his approval. Do not replace, redraw or regenerate it.

### Stack and dependencies

- Next.js 16.5.3 or newer, App Router, React, TypeScript strict, Tailwind 4, Biome, Vitest, Playwright. Deploy target: Vercel.
- Read the bundled docs in `node_modules/next/dist/docs/` before using a Next.js API.
- No database, auth, CMS, state library, animation library, UI kit or monorepo. Ask before adding any other runtime dependency.
- Node 24.15 or newer (see `.nvmrc`).

### Structure

- Server components by default. The only client components are SeaLink (with its Player), Portrait and the copy-email button.
- `src/features/sea-link/engine/` is plain TypeScript with no React imports.

### Time and themes

- Time is always Mumbai time (`Asia/Kolkata`), whatever the visitor's time zone.
- Themes by decimal hour: `night` before 5.5 and from 19.2, `dawn` 5.5 to 9, `day` 9 to 17, `dusk` 17 to 19.2. One function in `src/lib/time.ts` owns this.
- The four themes are CSS variables on `<html data-sky>`.
- Pages are static: the server never renders a time or theme from its own clock. An inline script in `<head>` sets `data-sky` before first paint. `suppressHydrationWarning` goes on `<html>` only. No colour flash, no hydration warnings.
- The clock text renders after mount, in space already reserved for it.
- Theme changes set the attribute directly and never re-render the page.

### Sea Link

- Engine public API: `mount(canvas, options)` returns `{ setHour(h), setGoal(x, y), pluck(x, y), setKeys(keys), resize(), destroy() }`, plus `instrument()`, which lends the music player the scene's AudioContext, its cables and "touched". React calls only these, and no React state changes per frame. The engine listens for the canvas's own pointer and arrow-key events; `options.onFirstUse` and `options.onOpening` let React show and fade the hint through a ref.
- All engine state lives in one scene object. `destroy()` removes every listener, observer and animation frame, and is safe under Strict Mode's double mount.
- The bridge is in real metres: 128 m towers, 250 m main spans, 264 cables at 6 m spacing, piers every 50 m. The two pylons stand side by side at ONE position along the road.
- Keep the seeded random numbers, and support a fixed clock for repeatable screenshots.
- Static layers (sky, skyline, bridge, reflection, and the bare bridge drawn over the boat beyond it) redraw only when the hour or size changes. Water, cars and boat animate at about 25 fps, and at the full frame rate while the boat, a ripple or a cable moves.
- Pause when off screen or when the tab is hidden. Cap device pixel ratio at 2.
- Reduced motion: one still frame, redrawn when the slider moves. It animates only in response to the visitor (sailing, ripples, plucks), then stops.
- Page text never waits for the scene. Its height is reserved so nothing shifts. If canvas fails, show a still image.
- The slider is a real `<input type="range">` with a readable value such as "18:06". The sun or moon stays directly above its thumb.

### Sea Link interaction

- No score, timer, levels or losing.
- Tap, click or drag on the water sails the boat there. The arrow keys steer when the canvas has focus (`tabindex="0"`, role `application`). Port the motion constants as they are.
- The boat never passes through piers or towers, and beyond the bridge it is drawn behind the piers and legs.
- Touch ripples flatten with distance. Cables vibrate when plucked by click or drag, with a soft note: long cables low, short ones high.
- One AudioContext, shared by the cables and the player: created only on the first pluck or press of play, and closed in `destroy()`. Never play sound without a touch.
- `touch-action: pan-y` on the canvas, so vertical swipes still scroll. The hint line fades after first use.
- Before any click, with a mouse only: the cable under the pointer glows and small ripples follow it over the water. No sound, and it isn't a first use.
- Code lives in `engine/boat.ts`, `engine/ripples.ts` and `engine/cables.ts` (positions on the water in `engine/sea.ts`). Movement and collision are pure functions with unit tests.

### Sea Link opening

- 2 s after load, once on screen with the tab visible, three ripples land 2.7 s apart and the boat follows each 0.35 s later; the hint fades in 8.5 s after the start. Once per load, silent. Code in `engine/intro.ts`, timers cleared in `destroy()`.
- The first tap, drag, arrow key or press of play ends it for good: the hint stays hidden and the boat carries on. With reduced motion there is no opening and the hint shows at once.

### Music player

- A pill at the right of the clock row: folded 68 × 38 (cover and play icon, or four bars while playing), open 240 × 38. Port the reference's CSS, sizes, durations and easings exactly; animate only clip-path, transform, scale, opacity, filter and colour.
- Tunes, in order: Slow orbit, Symphony No. 5 and Für Elise (notes ported exactly from the reference), then "Zarathustra" (Strauss) and "Valkyries" (Wagner), short arrangements written for this site; the Valkyries' melody is taken note for note from a public B minor arrangement. Every note rings a real cable: low notes the long ones, the left hand the left side, a chord's notes all at once. Don't add other songs, and no audio files: every tune is notes the site plays itself. Only out-of-copyright music: no film scores, pop songs or covers of them.
- Notes and playback in `engine/tunes.ts` (no React); the pill in `Player.tsx`, all state through refs. Timers, listeners, the animation frame and the sound are cleaned up on unmount, also under Strict Mode.
- Its buttons keep the design's 28 × 38 (32 for play): the one exception to the 44px rule, at the owner's request. WCAG AA asks for 24px.
- "Back to now" sits beside the Mumbai time and shows only after the slider has moved.

### Portrait

- Port the SVG, CSS and script from the reference exactly, including the numbers.
- One inline SVG (`src/features/portrait/PortraitArt.tsx`) with two versions of him: the sketch (`.ink`) and the painting (`.paint`). The painting is layers, back to front: `public/portrait/body.webp`, then a head group holding `head.webp`, two vector eyes, eyebrows, and a glasses group holding `glasses.webp`. The three images are 420 px, share one frame and are byte for byte the ones the reference holds as data URIs. They load on idle or when the pointer comes near, so the first hover is never blank.
- At rest: the sketch only, in the theme's ink colour, 76px. It draws itself once on load. Its eyes already follow the cursor and blink.
- Hover grows it to 1.95x from the bottom left while an SVG mask of eight thick brush strokes reveals the painting from the shirt up; the lines fade once it is painted. The painted eyes stay shut until the face is in (760 ms), then open and blink. Leaving wipes it back.
- Gaze: `--x` and `--y` (-1 to 1) are set on the button from the cursor anywhere on the page. The head moves least, the glasses more, the irises most. With no cursor for 4 seconds, and always on touch, he glances around by himself.
- Blinks at random every 2.3 to 5.6 seconds, sometimes twice, never while the tab is hidden.
- Click, tap, Enter or Space toggles the painted state with `aria-pressed`. When painted, he lowers his glasses, raises his eyebrows and winks.
- The classes (`on`, `awake`, `blink`, `wink`) and the gaze variables are set through a ref, never through React state. Unmounting removes the listeners and clears every timer.
- Keep the space above it clear (the home header's 62px top padding) so the grown portrait is never cut off.
- With reduced motion, the painting and eyes appear at once, without movement. No blinking, following or winking.
- The design set the brush strokes' order with inline `style` attributes; here it lives in the stylesheet (`nth-child`), because the CSP forbids style attributes.

### Quality bar

- Lighthouse mobile 95 or more in every category, on a production build.
- WCAG AA contrast in all four themes, visible focus, 44px touch targets (except the music player's buttons, above), everything usable by keyboard.
- No sideways scroll at 360px. Check 360, 390, 720 and 1200.
- Metadata, canonical URL, share image, sitemap, robots, Person structured data.
- Security headers, including a Content-Security-Policy that allows the theme script by hash. No `unsafe-inline` for scripts.
  - How it works: `npm run build` runs `next build`, then `scripts/add-csp.mjs` hashes every inline script in each prerendered page into a `<meta>` policy (`scripts/csp.mjs`). The other headers, and `frame-ancestors`, are in `next.config.ts`. A plain `next build` gives pages without the policy.
  - Inline styles, `style` attributes, inline event handlers and `javascript:` links fail the build. Use CSS classes and React event props.
  - Don't set `adapterPath`: it moves the files Vercel's build step reads, and the build fails (checked with `vercel build`).
- Fonts through `next/font`.

### Tests and checks

- Vitest units live in `tests/unit`, Playwright specs in `tests/e2e`.
- Before calling work done, run `npm run typecheck`, `npm run lint`, `npm test` and `npm run e2e` (which builds first). `next build` does not lint.
- CI (`.github/workflows/ci.yml`) runs typecheck, lint, test, build and e2e on each pull request.
- Screenshot baselines are Linux-only (they skip on macOS). Run or update them with `npm run e2e:docker` (add `-- --update-snapshots` after an intended visual change); Docker must be running.
- If the scene's drawing changes, regenerate the fallback stills and the share image's bridge with `scripts/sea-link-stills.mjs` (instructions at the top of the file).

### Working agreements

- Commit in small steps.
- Do not deploy, push or create accounts without asking.
