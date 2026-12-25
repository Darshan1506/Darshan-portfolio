// @ts-check
/**
 * Adds the Content-Security-Policy to every prerendered page. Runs straight
 * after `next build` (see the build script in package.json):
 *
 *   next build && node scripts/add-csp.mjs
 *
 * It rewrites the HTML in .next/server, where `next start` and Vercel's
 * build step read it. If a host has already copied the output into
 * .vercel/output during the build, it rewrites those copies too.
 * See scripts/csp.mjs for the policy itself.
 */
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { withPolicy } from "./csp.mjs";

const root = path.join(import.meta.dirname, "..");

/** @param {string} dir */
async function htmlFiles(dir) {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => !file.split(path.sep).includes("node_modules"))
    .sort();
}

/**
 * Next.js's built-in error page (copied to pages/500.html): the one page
 * allowed inline styles, by hash. Not the 404 page, which is ours.
 * @param {string} file
 */
export const isNextErrorPage = (file) =>
  /(^|[/\\])(500|_global-error)(\.prerender-fallback)?\.html$/.test(file);

const server = await htmlFiles(path.join(root, ".next", "server"));
if (server.length === 0) {
  throw new Error(
    "No prerendered pages in .next/server: run `next build` first.",
  );
}
// Only pages: a host's output can also hold other HTML files.
const hosted = (await htmlFiles(path.join(root, ".vercel", "output"))).filter(
  (file) => !file.includes(`${path.sep}_next${path.sep}`),
);

for (const file of [...server, ...hosted]) {
  const name = path.relative(root, file);
  const html = await readFile(file, "utf8");
  await writeFile(
    file,
    withPolicy(html, { name, allowInlineStyles: isNextErrorPage(file) }),
  );
}
console.log(
  `Content-Security-Policy added to ${server.length} pages in .next/server` +
    (hosted.length ? ` and ${hosted.length} in .vercel/output` : ""),
);
