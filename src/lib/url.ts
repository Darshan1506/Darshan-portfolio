/**
 * The site's public address, used for canonical URLs, the sitemap, robots.txt,
 * share links and structured data. Only read at build time.
 *
 * Order: SITE_URL if set, then Vercel's production domain (so a deploy needs
 * no setting), then the local server for builds on this machine.
 */
export const LOCAL_URL = "http://localhost:3000";

type Env = Record<string, string | undefined>;

export function resolveSiteUrl(env: Env): URL {
  const explicit = env.SITE_URL?.trim();
  if (explicit) return new URL(explicit);
  // Vercel gives the domain without a scheme, for example "name.vercel.app".
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return new URL(`https://${vercel}`);
  return new URL(LOCAL_URL);
}

export const siteUrl = resolveSiteUrl(process.env);

/** An absolute URL for a path on this site, such as "/". */
export function absoluteUrl(path: string): string {
  return new URL(path, siteUrl).toString();
}
