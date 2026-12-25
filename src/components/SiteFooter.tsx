import Link from "next/link";
import { site } from "@/content/site";
import { CopyEmail } from "@/features/contact/CopyEmail";

/** Email, copy button, writing and social links: the end of every page. */
export function SiteFooter() {
  const { owner } = site;
  return (
    <footer
      id="contact"
      className="mt-[clamp(44px,6vw,72px)] flex flex-wrap items-center gap-x-[22px] border-t border-line pt-[18px]"
    >
      <a
        href={`mailto:${owner.email}`}
        className="hit inline-flex min-h-11 items-center"
      >
        {owner.email}
      </a>
      <CopyEmail email={owner.email} />
      <Link href="/writing" className="hit inline-flex min-h-11 items-center">
        Writing
      </Link>
      {site.links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          className="hit inline-flex min-h-11 items-center"
        >
          {link.label}
        </a>
      ))}
    </footer>
  );
}
