// Renders the Sea Link still images used when the canvas can't draw.
//
//   npm run build && npm start -- --port 3100 &
//   node scripts/sea-link-stills.mjs [http://localhost:3100/]
//
// One WebP per theme, 2400 px wide, rendered by the engine itself with
// reduced motion (animation time 0) at a fixed Mumbai time.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:3100/";
const outDir = path.join(import.meta.dirname, "..", "public", "sea-link");
const stills = { dawn: 7, day: 12, dusk: 18.1, night: 22 };

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
for (const [sky, hour] of Object.entries(stills)) {
  const context = await browser.newContext({
    viewport: { width: 2400, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  // Mumbai is UTC+5:30.
  await page.clock.setFixedTime(
    Date.UTC(2026, 0, 15) + Math.round(hour * 60 - 330) * 60_000,
  );
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector("[data-ready]"));
  const dataUrl = await page.evaluate(() =>
    document.querySelector("canvas").toDataURL("image/webp", 0.85),
  );
  const file = path.join(outDir, `${sky}.webp`);
  fs.writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(
    `${path.relative(process.cwd(), file)}  ${fs.statSync(file).size} bytes`,
  );
  await context.close();
}
await browser.close();
