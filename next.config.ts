import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import { HEADER_POLICY } from "./scripts/csp.mjs";

/**
 * Sent with every response. Each page's own policy, which limits scripts by
 * hash, is a <meta> tag added after the build by scripts/add-csp.mjs.
 */
const securityHeaders = [
  // frame-ancestors, base-uri and object-src; scripts are limited by the page's policy.
  { key: "Content-Security-Policy", value: HEADER_POLICY },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// MDX for posts in src/content/writing (imported by the writing pages).
const withMDX = createMDX();

export default withMDX(nextConfig);
