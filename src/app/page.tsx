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

// Work rows: three columns, the year muted in a fixed column that never
// wraps (7.4em: the space after "2024–present" is the column's own), then
// the place, then the position on the right. At 420px wide and below, the
// position moves under the place, muted.
//
// The list is a size container measured in its own text size, so a visitor
// with larger text gets the same steps sooner instead of words breaking
// mid-word: three columns need 23.5em (the longest row is about 23em; at
// normal size a 421px screen gives 24em), and below 14em (larger text on a
// small phone) the year goes on its own line above the place.
const list = "@container";
const rows =
  "grid grid-cols-[7.4em_minmax(0,1fr)] gap-y-0.5 pb-3 @max-[14em]:grid-cols-1 min-[421px]:@min-[23.5em]:grid-cols-[7.4em_minmax(0,1fr)_auto]";
const position =
  "col-start-2 text-mute @max-[14em]:col-start-1 min-[421px]:@min-[23.5em]:col-start-3 min-[421px]:@min-[23.5em]:pl-5 min-[421px]:@min-[23.5em]:text-right min-[421px]:@min-[23.5em]:text-ink";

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
          <ul className={list}>
            {site.jobs.map(({ when, place, role }) => (
              <li key={`${when} ${place.label}`} className={rows}>
                <span className="whitespace-nowrap text-mute">{when}</span>
                <span>
                  {place.href ? (
                    <a href={place.href} className="hit">
                      {place.label}
                    </a>
                  ) : (
                    place.label
                  )}
                </span>
                <span className={position}>{role}</span>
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
