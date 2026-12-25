import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "@/components/JsonLd";
import { site } from "@/content/site";
import { personJsonLd } from "@/lib/structured-data";

describe("personJsonLd", () => {
  it("describes the owner from site.ts", () => {
    const person = personJsonLd(site, "https://me.dev/");
    expect(person).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Person",
      name: site.owner.name,
      url: "https://me.dev/",
      email: `mailto:${site.owner.email}`,
      jobTitle: site.jobs[0]?.role,
      worksFor: { "@type": "Organization", name: site.jobs[0]?.company.label },
      sameAs: site.links.map((link) => link.href),
    });
  });

  it("leaves out the job when there is none", () => {
    const person = personJsonLd({ ...site, jobs: [] }, "https://me.dev/");
    expect(person).not.toHaveProperty("jobTitle");
    expect(person).not.toHaveProperty("worksFor");
  });
});

describe("serializeJsonLd", () => {
  it("escapes < so a value can't close the script element", () => {
    const text = serializeJsonLd({ name: "</script><script>alert(1)" });
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual({ name: "</script><script>alert(1)" });
  });
});
