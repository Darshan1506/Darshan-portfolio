// @ts-check
/**
 * The Content-Security-Policy for prerendered pages.
 *
 * Every page is static, so there is no request to attach a nonce to. Instead,
 * once the build has written each page's HTML, scripts/add-csp.mjs hashes
 * every inline script in it (Next.js's own and the theme script) and puts the
 * policy in a <meta> tag at the top of <head>. Nothing else may run: no
 * 'unsafe-inline'.
 *
 * A <meta> policy can't hold frame-ancestors, so that goes in the response
 * header (next.config.ts, HEADER_POLICY). Both policies apply.
 */
import { createHash } from "node:crypto";

/** Script types a browser runs. Anything else (application/ld+json) is data. */
const RUNNABLE = new Set([
  "",
  "text/javascript",
  "module",
  "application/javascript",
]);
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const META = /<meta http-equiv="Content-Security-Policy" content="[^"]*"\/?>/i;

/** The header's policy: what a <meta> policy can't express. */
export const HEADER_POLICY =
  "frame-ancestors 'none'; base-uri 'none'; object-src 'none'";

/**
 * The bodies of the inline scripts a browser would run, exactly as written.
 * @param {string} html
 * @returns {string[]}
 */
export function inlineScripts(html) {
  const bodies = [];
  for (const [, attrs = "", body = ""] of html.matchAll(SCRIPT)) {
    if (/\ssrc\s*=/i.test(attrs)) continue;
    const type =
      /\stype\s*=\s*"([^"]*)"/i.exec(attrs)?.[1]?.trim().toLowerCase() ?? "";
    if (RUNNABLE.has(type)) bodies.push(body);
  }
  return bodies;
}

/**
 * A CSP source for one script: 'sha256-…' of its UTF-8 text.
 * @param {string} body
 */
export function hashSource(body) {
  return `'sha256-${createHash("sha256").update(body, "utf8").digest("base64")}'`;
}

/** @type {Record<string, string>} */
const ENTITIES = {
  quot: '"',
  amp: "&",
  lt: "<",
  gt: ">",
  "#x27": "'",
  "#39": "'",
};

/** @param {string} value an attribute value as written in HTML */
function decodeAttribute(value) {
  return value.replace(
    /&(quot|amp|lt|gt|#x27|#39);/g,
    (match, /** @type {string} */ entity) => ENTITIES[entity] ?? match,
  );
}

/**
 * Hashes for a page's inline styles: <style> blocks, and style attributes
 * (which also need 'unsafe-hashes'). Only used for Next.js's own error page.
 * @param {string} html
 * @returns {string[]}
 */
export function inlineStyleSources(html) {
  const blocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(
    ([, body = ""]) => hashSource(body),
  );
  const attributes = [...html.matchAll(/<[a-z][^>]*?\sstyle="([^"]*)"/gi)].map(
    ([, value = ""]) => hashSource(decodeAttribute(value)),
  );
  return [
    ...blocks,
    ...(attributes.length ? ["'unsafe-hashes'", ...attributes] : []),
  ];
}

/**
 * The page's policy, allowing exactly these inline scripts (and, for the
 * error page alone, these inline styles).
 * @param {string[]} hashes from hashSource
 * @param {string[]} [styles] from inlineStyleSources
 */
export function pagePolicy(hashes, styles = []) {
  const scripts = [...new Set(hashes)].sort();
  return [
    "default-src 'self'",
    `script-src 'self' ${scripts.join(" ")}`.trim(),
    `style-src 'self' ${[...new Set(styles)].join(" ")}`.trim(),
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

/**
 * Refuses markup the policy would block silently, so the build fails instead.
 * @param {string} html
 * @param {string} name for the error message
 * @param {boolean} allowInlineStyles
 */
function assertNothingBlocked(html, name, allowInlineStyles) {
  const found =
    /<[a-z][^>]*\son[a-z]+\s*=/i.exec(html) ??
    /(?:href|src|action)\s*=\s*"\s*javascript:/i.exec(html) ??
    (allowInlineStyles
      ? null
      : (/<style\b/i.exec(html) ?? /<[a-z][^>]*\sstyle\s*=/i.exec(html)));
  if (found) {
    throw new Error(
      `${name}: "${found[0].slice(0, 80)}" would be blocked by the Content-Security-Policy. Move it to a file or a CSS class.`,
    );
  }
}

/**
 * The page with its policy as the first thing in <head> (replacing any
 * earlier one, so running twice is harmless).
 * @param {string} html
 * @param {{ name?: string, allowInlineStyles?: boolean }} [options]
 *   allowInlineStyles: hash the page's inline styles instead of refusing them.
 *   Only for Next.js's built-in error page, which can't be restyled without
 *   adding a client component.
 */
export function withPolicy(
  html,
  { name = "page", allowInlineStyles = false } = {},
) {
  const clean = html.replace(META, "");
  assertNothingBlocked(clean, name, allowInlineStyles);
  const policy = pagePolicy(
    inlineScripts(clean).map(hashSource),
    allowInlineStyles ? inlineStyleSources(clean) : [],
  );
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}"/>`;
  // Right after the charset, which must stay within the first 1024 bytes,
  // and before any script.
  const charset = /<meta charSet="utf-8"\/>/i.exec(clean);
  const at = charset
    ? charset.index + charset[0].length
    : clean.indexOf("<head>") + 6;
  if (
    at < 6 ||
    (clean.indexOf("<script") !== -1 && clean.indexOf("<script") < at)
  ) {
    throw new Error(
      `${name}: no <head> to put the Content-Security-Policy in, ahead of every script`,
    );
  }
  return clean.slice(0, at) + meta + clean.slice(at);
}
