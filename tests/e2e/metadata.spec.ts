import { expect, type Page, test } from "@playwright/test";
import { site } from "../../src/content/site";
import { LOCAL_URL } from "../../src/lib/url";

// Built without SITE_URL, so absolute URLs use the local server's address.
const origin = LOCAL_URL;

const meta = (page: Page, key: string) =>
  page
    .locator(`meta[property="${key}"], meta[name="${key}"]`)
    .getAttribute("content");

const pages = [
  {
    path: "/",
    canonical: origin,
    title: "Darshan Rajpurohit",
    type: "website",
  },
];

for (const expected of pages) {
  test(`${expected.path} has its title, canonical URL and share details`, async ({
    page,
  }) => {
    await page.goto(expected.path);
    await expect(page).toHaveTitle(expected.title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      expected.canonical,
    );
    expect(await meta(page, "description")).toBe("Full stack engineer");
    expect(await meta(page, "og:type")).toBe(expected.type);
    expect(await meta(page, "og:url")).toBe(expected.canonical);
    expect(await meta(page, "og:image")).toBe(`${origin}/opengraph-image`);
    expect(await meta(page, "og:image:alt")).toContain(site.owner.name);
    expect(await meta(page, "twitter:card")).toBe("summary_large_image");
    expect(await meta(page, "twitter:creator")).toBe("@daarrsshhaannnn");
    // Exactly one share image per page.
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  });
}

test("the share image is a 1200×630 PNG", async ({ request }) => {
  const response = await request.get("/opengraph-image");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  const png = await response.body();
  // The IHDR chunk holds width and height as big-endian 32-bit numbers.
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);
});

test("the home page names the site and describes its owner", async ({
  page,
}) => {
  await page.goto("/");
  const blocks = page.locator('script[type="application/ld+json"]');
  await expect(blocks).toHaveCount(1);
  const data = JSON.parse((await blocks.textContent()) ?? "");
  expect(data["@context"]).toBe("https://schema.org");
  expect(data["@graph"]).toMatchObject([
    { "@type": "WebSite", name: "Darshan Rajpurohit", url: `${origin}/` },
    {
      "@type": "Person",
      name: "Darshan Rajpurohit",
      url: `${origin}/`,
      email: "mailto:darshanrajpurohit47@gmail.com",
      jobTitle: "Sr. software engineer",
      sameAs: site.links.map((link) => link.href),
    },
  ]);
});

test("the 404 page has its own title", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle(/^Page not found/);
});

test("robots.txt allows everything and points to the sitemap", async ({
  request,
}) => {
  const text = await (await request.get("/robots.txt")).text();
  expect(text).toContain("User-Agent: *");
  expect(text).toContain("Allow: /");
  expect(text).toContain(`Sitemap: ${origin}/sitemap.xml`);
});

test("the sitemap lists every page", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const xml = await response.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls).toEqual([`${origin}/`]);
});
