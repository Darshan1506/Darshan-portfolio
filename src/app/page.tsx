import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { Section } from "@/components/Section";
import { SiteFooter } from "@/components/SiteFooter";
import { site } from "@/content/site";
import { Portrait } from "@/features/portrait/Portrait";
import { SeaLink } from "@/features/sea-link/SeaLink";
import { openGraph } from "@/lib/metadata";
import { personJsonLd } from "@/lib/structured-data";

export const metadata: Metadata = {
  // The home page's title is the owner's name alone, without the template.
  title: { absolute: site.title },
  alternates: { canonical: "/" },
  openGraph: openGraph({ url: "/" }),
};

const nav = [
  { label: "Work", href: "#work" },
  { label: "Contact", href: "#contact" },
];

// Year and place keep their width; on narrow phones the position wraps instead.
const rows = "grid grid-cols-[auto_1fr] gap-x-5 gap-y-0.5 pb-3";

export default function Home() {
  const { owner } = site;
  return (
    <>
      <header className="flex flex-wrap justify-between gap-x-6 gap-y-1 pt-[62px]">
        <div>
          <Portrait />
          <h1>{owner.name}</h1>
          <p className="text-mute">{owner.role}</p>
        </div>
        <nav aria-label="Main" className="flex flex-wrap gap-x-5">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hit -mt-[9px] inline-flex min-h-11 items-center text-mute [text-decoration:none] hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      {/* Everything between header and footer is main content, for landmarks. */}
      <main>
        <SeaLink />

        <Section title="About">
          <div className="grid max-w-[54ch] gap-4">
            {site.about.map((paragraph) => (
              <p key={paragraph[0]?.text}>
                <RichText spans={paragraph} />
              </p>
            ))}
          </div>
        </Section>

        <Section id="work" title="Work">
          <ul>
            {site.jobs.map(({ when, place, role }) => (
              <li key={`${when} ${place.label}`} className={rows}>
                <span>
                  <span className="text-mute">{when} / </span>
                  {place.href ? (
                    <a href={place.href} className="hit">
                      {place.label}
                    </a>
                  ) : (
                    place.label
                  )}
                </span>
                <span className="text-right">{role}</span>
              </li>
            ))}
          </ul>
        </Section>
      </main>

      <SiteFooter />
      <JsonLd data={personJsonLd()} />
    </>
  );
}
