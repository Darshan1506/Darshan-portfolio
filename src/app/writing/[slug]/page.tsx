import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { openGraph } from "@/lib/metadata";
import { formatDate, getPost, postSlugs } from "@/lib/writing";

// Every post is prerendered; any other slug is a 404 without touching the disk.
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await postSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/writing/[slug]">): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  const url = `/writing/${post.slug}`;
  return {
    title: post.title,
    description: post.summary,
    alternates: { canonical: url },
    openGraph: openGraph({
      type: "article",
      title: post.title,
      description: post.summary,
      url,
      publishedTime: post.date,
    }),
  };
}

export default async function PostPage({
  params,
}: PageProps<"/writing/[slug]">) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const { Content } = post;
  return (
    <>
      <PageHeader />
      <main>
        <article className="mt-[clamp(36px,5vw,56px)] max-w-[62ch]">
          <h1 className="text-[clamp(1.375rem,3.2vw,1.75rem)] leading-tight">
            {post.title}
          </h1>
          <p className="mt-2 text-mute">
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </p>
          <div className="mt-8 grid gap-4">
            <Content />
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
