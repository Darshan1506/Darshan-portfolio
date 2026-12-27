import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/url";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: absoluteUrl("/") }];
}
