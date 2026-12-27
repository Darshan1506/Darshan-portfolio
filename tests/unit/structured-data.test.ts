import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "@/components/JsonLd";
import { site } from "@/content/site";
import { personJsonLd } from "@/lib/structured-data";

describe("personJsonLd", () => {
  it("describes the owner from site.ts", () => {
    const person = personJsonLd(site, "https://me.dev/");
    expect(person).toEqual({
      "@context": "https://schema.org",
      "@type": "Person",
      name: "Darshan Rajpurohit",
      url: "https://me.dev/",
      email: "mailto:darshanrajpurohit47@gmail.com",
      jobTitle: "Sr. software engineer",
      worksFor: {
        "@type": "Organization",
        name: "021.trade",
        url: "https://021.trade",
      },
      homeLocation: { "@type": "Place", name: "Mumbai, India" },
      sameAs: [
        "https://github.com/Darshan1506",
        "https://www.linkedin.com/in/darshan-rajpurohit-b9a0b01b7",
        "https://x.com/daarrsshhaannnn",
      ],
    });
  });

  it("names a workplace without a site, without a URL", () => {
    const person = personJsonLd(
      {
        ...site,
        jobs: [
          { when: "2023", place: { label: "Freelancing" }, role: "Freelancer" },
        ],
      },
      "https://me.dev/",
    );
    expect(person.worksFor).toEqual({
      "@type": "Organization",
      name: "Freelancing",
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
