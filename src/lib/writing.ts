import { readdir } from "node:fs/promises";
import path from "node:path";
import type { ComponentType } from "react";

/**
 * Posts are MDX files in src/content/writing. The file name is the slug, and
 * each file exports its details:
 *
 *   export const metadata = { title: "…", date: "2026-12-26", summary: "…" };
 *
 * Only read at build time: every writing page is prerendered.
 */

export type PostMeta = {
  slug: string;
  title: string;
  /** Publication date, YYYY-MM-DD. */
  date: string;
  summary: string;
};

export type Post = PostMeta & { Content: ComponentType };

const DIR = path.join(process.cwd(), "src", "content", "writing");
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Checks a post's exported metadata, so a typo fails the build loudly. */
export function parseMeta(slug: string, value: unknown): PostMeta {
  const fail = (problem: string): never => {
    throw new Error(`src/content/writing/${slug}.mdx: ${problem}`);
  };
  if (typeof value !== "object" || value === null) {
    return fail("export const metadata = { title, date, summary }");
  }
  const meta = value as Record<string, unknown>;
  for (const key of ["title", "date", "summary"]) {
    const field = meta[key];
    if (typeof field !== "string" || !field.trim()) {
      fail(`metadata.${key} must be a non-empty string`);
    }
  }
  const date = meta.date as string;
  // Round-trip it: Date.parse("2026-02-30") quietly rolls over to March.
  const parsed = new Date(`${date}T00:00:00Z`);
  if (
    !DATE.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    fail(`metadata.date must be a real date written YYYY-MM-DD, not "${date}"`);
  }
  return {
    slug,
    title: meta.title as string,
    date,
    summary: meta.summary as string,
  };
}

export async function postSlugs(): Promise<string[]> {
  const files = await readdir(DIR);
  return files
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.slice(0, -".mdx".length))
    .sort();
}

export async function getPost(slug: string): Promise<Post | undefined> {
  if (!(await postSlugs()).includes(slug)) return undefined;
  const mod = await import(`@/content/writing/${slug}.mdx`);
  return { ...parseMeta(slug, mod.metadata), Content: mod.default };
}

/** Every post, newest first. */
export async function allPosts(): Promise<Post[]> {
  const posts = await Promise.all((await postSlugs()).map(getPost));
  return posts
    .filter((post): post is Post => post !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** "26 Dec 2026": fixed in UTC, so the build's own time zone can't shift it. */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}
