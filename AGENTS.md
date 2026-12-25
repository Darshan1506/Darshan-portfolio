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

Lasting rules for this repository, taken from `docs/BRIEF.md`. The brief is the full specification; `docs/reference.html` is the approved design. Do not edit either.

### Design and content

- Match `docs/reference.html`: look, spacing, copy, colours and behaviour. Port its logic; do not redesign it, invent content, or paste it in as one component.
- Owner details, social links and projects are placeholders. Keep them in `src/content/site.ts`, marked `TODO`. Never invent real-looking replacements.
- "I work across the whole product, from the database to the button you press" is draft copy: keep it marked `TODO: confirm`.
- The portrait is a stand-in character. Keep it easy to swap.

### Stack and dependencies

- Next.js 16.5.3 or newer, App Router, React, TypeScript strict, Tailwind 4, Biome, Vitest, Playwright, MDX. Deploy target: Vercel.
- Read the bundled docs in `node_modules/next/dist/docs/` before using a Next.js API.
- No database, auth, CMS, state library, animation library, UI kit or monorepo. Ask before adding any other runtime dependency.
- Node 24.15 or newer (see `.nvmrc`).

### Structure

- Server components by default. The only client components are SeaLink, Portrait, the three pieces (PriceLine, HoldButton, RollingNumber) and the copy-email button.
- `src/features/sea-link/engine/` is plain TypeScript with no React imports.

### Time and themes

- Time is always Mumbai time (`Asia/Kolkata`), whatever the visitor's time zone.
- Themes by decimal hour: `night` before 5.5 and from 19.2, `dawn` 5.5 to 9, `day` 9 to 17, `dusk` 17 to 19.2. One function in `src/lib/time.ts` owns this.
- The four themes are CSS variables on `<html data-sky>`.
- Pages are static: the server never renders a time or theme from its own clock. An inline script in `<head>` sets `data-sky` before first paint. `suppressHydrationWarning` goes on `<html>` only. No colour flash, no hydration warnings.
- The clock text renders after mount, in space already reserved for it.
- Theme changes set the attribute directly and never re-render the page.

### Sea Link

- Engine public API: `mount(canvas, options)` returns `{ setHour(h), resize(), destroy() }`. React calls only these, and no React state changes per frame.
- All engine state lives in one scene object. `destroy()` removes every listener, observer and animation frame, and is safe under Strict Mode's double mount.
- The bridge is in real metres: 128 m towers, 250 m main spans, 264 cables at 6 m spacing, piers every 50 m. The two pylons stand side by side at ONE position along the road.
- Keep the seeded random numbers, and support a fixed clock for repeatable screenshots.
- Static layers (sky, skyline, bridge, reflection) redraw only when the hour or size changes. Water, cars and boat animate at about 25 fps.
- Pause when off screen or when the tab is hidden. Cap device pixel ratio at 2.
- Reduced motion: one still frame, redrawn when the slider moves.
- Page text never waits for the scene. Its height is reserved so nothing shifts. If canvas fails, show a still image.
- The slider is a real `<input type="range">` with a readable value such as "18:06". The sun or moon stays directly above its thumb.

### Portrait

- Inline SVG. Lines draw themselves on load. Hover grows it, floods colour in from the bottom and winks. Tap or Enter toggles the same state, with `aria-pressed`.
- With reduced motion, colour appears without movement.

### Quality bar

- Lighthouse mobile 95 or more in every category, on a production build.
- WCAG AA contrast in all four themes, visible focus, 44px touch targets, everything usable by keyboard.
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
