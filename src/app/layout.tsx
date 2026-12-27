import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { site } from "@/content/site";
import { openGraph, xHandle } from "@/lib/metadata";
import { themeScript } from "@/lib/time";
import { siteUrl } from "@/lib/url";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: site.title, template: `%s · ${site.owner.name}` },
  description: site.description,
  openGraph: openGraph(),
  twitter: { card: "summary_large_image", creator: xHandle },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script sets data-sky before React hydrates, so <html> is the
    // one element allowed to differ from the server render.
    <html lang="en" className={geist.variable} suppressHydrationWarning>
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant from lib/time.ts, allowed by hash in the CSP
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body>
        <div className="mx-auto max-w-[960px] px-[clamp(18px,4vw,40px)] py-[clamp(20px,4vw,40px)]">
          {children}
        </div>
      </body>
    </html>
  );
}
