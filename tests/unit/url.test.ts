import { describe, expect, it } from "vitest";
import { PLACEHOLDER_URL, resolveSiteUrl } from "@/lib/url";

describe("resolveSiteUrl", () => {
  it("prefers SITE_URL", () => {
    expect(
      resolveSiteUrl({
        SITE_URL: "https://me.dev",
        VERCEL_PROJECT_PRODUCTION_URL: "me.vercel.app",
      }).href,
    ).toBe("https://me.dev/");
  });

  it("falls back to Vercel's production domain, adding https", () => {
    expect(
      resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "me.vercel.app" }).href,
    ).toBe("https://me.vercel.app/");
  });

  it("ignores blank values and ends at the placeholder", () => {
    expect(
      resolveSiteUrl({ SITE_URL: " ", VERCEL_PROJECT_PRODUCTION_URL: "" }).href,
    ).toBe(`${PLACEHOLDER_URL}/`);
    expect(resolveSiteUrl({}).href).toBe(`${PLACEHOLDER_URL}/`);
  });

  it("rejects a SITE_URL that isn't a URL", () => {
    expect(() => resolveSiteUrl({ SITE_URL: "me.dev" })).toThrow();
  });
});
