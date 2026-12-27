import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "@/components/JsonLd";
import { site } from "@/content/site";
import { personJsonLd } from "@/lib/structured-data";

describe("personJsonLd", () => {
  const graph = (data: ReturnType<typeof personJsonLd>) => data["@graph"];

  it("describes the site and its owner from site.ts", () => {
    const data = personJsonLd(site, "https://me.dev/");
    expect(data["@context"]).toBe("https://schema.org");
    expect(graph(data)).toEqual([
      {
        "@type": "WebSite",
        "@id": "https://me.dev/#website",
        name: "Darshan Rajpurohit",
        url: "https://me.dev/",
        author: { "@id": "https://me.dev/#person" },
      },
      {
        "@type": "Person",
        "@id": "https://me.dev/#person",
        name: "Darshan Rajpurohit",
        url: "https://me.dev/",
        email: "mailto:darshanrajpurohit47@gmail.com",
        jobTitle: "Sr. software engineer",
        worksFor: {
          "@type": "Organization",
          name: "021.trade",
          url: "https://021.trade",
        },
        homeLocation: { "@type": "Place", name: "Mumbai" },
        sameAs: [
          "https://github.com/Darshan1506",
          "https://www.linkedin.com/in/darshan-rajpurohit-b9a0b01b7",
          "https://x.com/daarrsshhaannnn",
        ],
      },
    ]);
  });

  it("names a workplace without a site, without a URL", () => {
    const data = personJsonLd(
      {
        ...site,
        jobs: [
          { when: "2023", place: { label: "Freelancing" }, role: "Freelancer" },
        ],
      },
      "https://me.dev/",
    );
    expect(graph(data)[1]).toHaveProperty("worksFor", {
      "@type": "Organization",
      name: "Freelancing",
    });
  });

  it("leaves out the job when there is none", () => {
    const person = graph(
      personJsonLd({ ...site, jobs: [] }, "https://me.dev/"),
    )[1];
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
