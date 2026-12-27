import type { Site } from "@/content/site";
import { site as defaultSite } from "@/content/site";
import { absoluteUrl } from "@/lib/url";

/**
 * schema.org data for the home page, built only from site.ts: the site, whose
 * name Google shows in results, and its owner.
 */
export function personJsonLd(site: Site = defaultSite, url = absoluteUrl("/")) {
  const job = site.jobs[0];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}#website`,
        name: site.title,
        url,
        author: { "@id": `${url}#person` },
      },
      {
        "@type": "Person",
        "@id": `${url}#person`,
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
        homeLocation: { "@type": "Place", name: "Mumbai" },
        sameAs: site.links.map((link) => link.href),
      },
    ],
  };
}
