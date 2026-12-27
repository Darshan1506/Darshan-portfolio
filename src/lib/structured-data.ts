import type { Site } from "@/content/site";
import { site as defaultSite } from "@/content/site";
import { absoluteUrl } from "@/lib/url";

/** schema.org Person for the home page, built only from site.ts. */
export function personJsonLd(site: Site = defaultSite, url = absoluteUrl("/")) {
  const job = site.jobs[0];
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.owner.name,
    url,
    email: `mailto:${site.owner.email}`,
    ...(job && {
      jobTitle: job.role,
      worksFor: {
        "@type": "Organization",
        name: job.place.label,
        ...(job.place.href && { url: job.place.href }),
      },
    }),
    homeLocation: {
      "@type": "Place",
      name: "Mumbai, India",
    },
    sameAs: site.links.map((link) => link.href),
  };
}
