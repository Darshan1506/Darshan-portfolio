import type { Metadata } from "next";
import { site } from "@/content/site";

type OpenGraph = NonNullable<Metadata["openGraph"]>;

const { role } = site.owner;

/** The share image (src/app/opengraph-image.tsx): its size and alt text. */
export const shareImage = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: `${site.owner.name}, ${role.charAt(0).toLowerCase()}${role.slice(1)}, over a drawing of the Bandra-Worli Sea Link at dusk`,
};

/** The owner's X handle, from his X link in site.ts, for share cards. */
const x = site.links.find((link) => new URL(link.href).hostname === "x.com");
export const xHandle = x && `@${new URL(x.href).pathname.slice(1)}`;

/**
 * Open Graph fields every page shares. A page's openGraph replaces the
 * layout's object instead of merging with it, and with it the root's share
 * image, so each page spreads these in.
 */
export function openGraph(fields: OpenGraph = {}): OpenGraph {
  return {
    type: "website",
    siteName: site.owner.name,
    title: site.title,
    description: site.description,
    images: [shareImage],
    ...fields,
  } as OpenGraph;
}
