import { RichText } from "@/components/RichText";
import { Section } from "@/components/Section";
import { site } from "@/content/site";
import { CopyEmail } from "@/features/contact/CopyEmail";
import { HoldButton } from "@/features/pieces/HoldButton";
import { PriceLine } from "@/features/pieces/PriceLine";
import { RollingNumber } from "@/features/pieces/RollingNumber";
import { Portrait } from "@/features/portrait/Portrait";
import { SeaLink } from "@/features/sea-link/SeaLink";

const nav = [
  { label: "Projects", href: "#projects" },
  { label: "Pieces", href: "#pieces" },
  { label: "Contact", href: "#contact" },
];

/** The tile each piece sits in. */
const box =
  "grid h-[200px] place-items-center overflow-hidden rounded-lg bg-tile transition-[background] duration-500 ease-[ease] min-[641px]:h-[220px]";
const caption = "pt-2 text-[14px] text-mute";

const rows = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-0.5 pb-3";

export default function Home() {
  const { owner } = site;
  return (
    <>
      <header className="flex flex-wrap justify-between gap-x-6 gap-y-1 pt-9">
        <div>
          <Portrait />
          <h1>{owner.name}</h1>
          <p className="text-mute">{owner.role}</p>
        </div>
        <nav aria-label="Main" className="flex gap-5">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="-mt-[9px] inline-flex min-h-11 items-center text-mute [text-decoration:none] hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <SeaLink />

      <main>
        <Section title="About">
          <div className="grid max-w-[54ch] gap-4">
            {site.about.map((paragraph) => (
              <p key={paragraph[0]?.text}>
                <RichText spans={paragraph} />
              </p>
            ))}
          </div>
        </Section>

        <Section title="Work">
          <ul>
            {site.jobs.map((job) => (
              <li key={job.company.href} className={rows}>
                <span>
                  <span className="text-mute">{job.when} / </span>
                  <a href={job.company.href}>{job.company.label}</a>
                </span>
                <span>{job.role}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="projects" title="Projects">
          <div>
            <ul>
              {site.projects.map((project) => (
                <li key={project.name} className={rows}>
                  <span>{project.name}</span>
                  <span className="text-mute">{project.kind}</span>
                  <p className="col-span-full text-mute">{project.summary}</p>
                </li>
              ))}
            </ul>
            {site.projectsNote && (
              <p className="mt-1 text-[14px] text-mute">{site.projectsNote}</p>
            )}
          </div>
        </Section>
      </main>

      <Section id="pieces" title="Small pieces, try them" layout="stack">
        <div className="mt-3.5 grid grid-cols-1 gap-x-3.5 gap-y-6 min-[641px]:grid-cols-3">
          <figure>
            <PriceLine className={box} />
            <figcaption className={caption}>
              Move along the line, sample data
            </figcaption>
          </figure>
          <figure>
            <div className={box}>
              <HoldButton />
            </div>
            <figcaption className={caption}>One second, no pop-up</figcaption>
          </figure>
          <figure>
            <div className={box}>
              <RollingNumber />
            </div>
            <figcaption className={caption}>A number that rolls</figcaption>
          </figure>
        </div>
      </Section>

      <footer
        id="contact"
        className="mt-[clamp(44px,6vw,72px)] flex flex-wrap items-center gap-x-[22px] border-t border-line pt-[18px]"
      >
        <a
          href={`mailto:${owner.email}`}
          className="inline-flex min-h-11 items-center"
        >
          {owner.email}
        </a>
        <CopyEmail email={owner.email} />
        {site.links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="inline-flex min-h-11 items-center"
          >
            {link.label}
          </a>
        ))}
      </footer>
    </>
  );
}
