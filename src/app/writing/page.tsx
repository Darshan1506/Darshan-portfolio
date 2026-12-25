import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { SiteFooter } from "@/components/SiteFooter";
import { openGraph } from "@/lib/metadata";
import { allPosts, formatDate } from "@/lib/writing";

const description = "Notes and longer pieces, newest first.";

export const metadata: Metadata = {
  title: "Writing",
  description,
  alternates: { canonical: "/writing" },
  openGraph: openGraph({ title: "Writing", description, url: "/writing" }),
};

const rows = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-0.5 pb-3";

export default async function WritingPage() {
  const posts = await allPosts();
  return (
    <>
      <PageHeader />
      <main>
        <Section as="h1" title="Writing">
          <ul>
            {posts.map((post) => (
              <li key={post.slug} className={rows}>
                <Link href={`/writing/${post.slug}`} className="hit">
                  {post.title}
                </Link>
                <time dateTime={post.date} className="text-mute tabular-nums">
                  {formatDate(post.date)}
                </time>
                <p className="col-span-full text-mute">{post.summary}</p>
              </li>
            ))}
          </ul>
        </Section>
      </main>
      <SiteFooter />
    </>
  );
}
