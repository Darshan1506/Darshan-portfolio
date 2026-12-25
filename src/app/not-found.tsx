import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <PageHeader />
      <main className="mt-[clamp(36px,5vw,56px)]">
        <h1>Page not found</h1>
        <p className="mt-2 text-mute">
          Nothing lives at this address.{" "}
          <Link href="/">Go to the home page</Link>.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
