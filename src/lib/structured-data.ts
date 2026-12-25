import type { Site } from "@/content/site";
import { site as defaultSite } from "@/content/site";
import { absoluteUrl } from "@/lib/url";

/** A real profile link, not a placeholder site root such as https://github.com. */
const isProfile = (href: string) => new URL(href).pathname.length > 1;

/** Placeholder addresses use domains reserved for examples. */
const isRealEmail = (email: string) => !/@example\.(com|org|net)$/i.test(email);

/**
 * schema.org Person for the home page, built only from site.ts. Placeholder
 * email and links are left out, so search engines aren't told this person
 * is github.com.
 */
export function personJsonLd(site: Site = defaultSite, url = absoluteUrl("/")) {
  const job = site.jobs[0];
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.owner.name,
    url,
    ...(isRealEmail(site.owner.email) && {
      email: `mailto:${site.owner.email}`,
    }),
    ...(job && {
      jobTitle: job.role,
      worksFor: {
        "@type": "Organization",
        name: job.company.label,
        url: job.company.href,
      },
    }),
    homeLocation: {
      "@type": "Place",
      name: "Mumbai, India",
    },
    sameAs: site.links.map((link) => link.href).filter(isProfile),
  };
}
