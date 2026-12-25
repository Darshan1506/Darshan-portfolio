import Link from "next/link";
import { site } from "@/content/site";

const quiet =
  "inline-flex min-h-11 items-center text-mute [text-decoration:none] hover:text-ink";

/** The header of the inner pages: the owner's name leads home. */
export function PageHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 pt-9">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center font-medium [text-decoration:none]"
      >
        {site.owner.name}
      </Link>
      <nav aria-label="Main" className="flex flex-wrap gap-x-5">
        <Link href="/writing" className={quiet}>
          Writing
        </Link>
        <Link href="/#contact" className={quiet}>
          Contact
        </Link>
      </nav>
    </header>
  );
}
