import { describe, expect, it } from "vitest";
import { formatDate, parseMeta, postSlugs } from "@/lib/writing";

describe("parseMeta", () => {
  const good = { title: "T", date: "2026-12-26", summary: "S" };

  it("accepts complete metadata", () => {
    expect(parseMeta("post", good)).toEqual({ slug: "post", ...good });
  });

  it.each([
    ["missing metadata", undefined, /export const metadata/],
    ["a missing title", { ...good, title: undefined }, /metadata\.title/],
    ["a blank summary", { ...good, summary: "  " }, /metadata\.summary/],
    ["a date in another format", { ...good, date: "26/12/2026" }, /YYYY-MM-DD/],
    ["an impossible date", { ...good, date: "2026-13-40" }, /real date/],
    [
      "a day the month doesn't have",
      { ...good, date: "2026-02-30" },
      /real date/,
    ],
  ])("names the file and the problem for %s", (_, value, message) => {
    expect(() => parseMeta("post", value)).toThrow(message);
    expect(() => parseMeta("post", value)).toThrow(
      "src/content/writing/post.mdx",
    );
  });
});

describe("formatDate", () => {
  it("writes day, short month and year", () => {
    expect(formatDate("2026-12-26")).toBe("26 Dec 2026");
    expect(formatDate("2027-01-01")).toBe("1 Jan 2027");
  });
});

describe("postSlugs", () => {
  it("lists the MDX files in src/content/writing", async () => {
    expect(await postSlugs()).toContain("sample-post");
  });
});
