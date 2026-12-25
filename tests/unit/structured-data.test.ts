import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "@/components/JsonLd";
import { site } from "@/content/site";
import { personJsonLd } from "@/lib/structured-data";

describe("personJsonLd", () => {
  it("describes the owner from site.ts", () => {
    // Test values only, standing in for the owner's real details.
    const filled = {
      ...site,
      owner: { ...site.owner, email: "someone@test.dev" },
      links: [{ label: "GitHub", href: "https://github.com/someone" }],
    };
    const person = personJsonLd(filled, "https://me.dev/");
    expect(person).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Person",
      name: site.owner.name,
      url: "https://me.dev/",
      email: "mailto:someone@test.dev",
      jobTitle: site.jobs[0]?.role,
      worksFor: { "@type": "Organization", name: site.jobs[0]?.company.label },
      sameAs: ["https://github.com/someone"],
    });
  });

  it("leaves out the placeholder email and links", () => {
    const person = personJsonLd(site, "https://me.dev/");
    expect(person).not.toHaveProperty("email");
    expect(person.sameAs).toEqual([]);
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
