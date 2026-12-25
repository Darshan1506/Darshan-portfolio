import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/url";
import { allPosts } from "@/lib/writing";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await allPosts();
  return [
    { url: absoluteUrl("/") },
    { url: absoluteUrl("/writing"), lastModified: posts[0]?.date },
    ...posts.map((post) => ({
      url: absoluteUrl(`/writing/${post.slug}`),
      lastModified: post.date,
    })),
  ];
}
