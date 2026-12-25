import { expect, type Page, test } from "@playwright/test";
import { site } from "../../src/content/site";

// Built without SITE_URL, so absolute URLs use the placeholder address.
const origin = "https://example.com";

const meta = (page: Page, key: string) =>
  page
    .locator(`meta[property="${key}"], meta[name="${key}"]`)
    .getAttribute("content");

const pages = [
  { path: "/", canonical: origin, title: site.title, type: "website" },
  {
    path: "/writing",
    canonical: `${origin}/writing`,
    title: `Writing · ${site.owner.name}`,
    type: "website",
  },
  {
    path: "/writing/sample-post",
    canonical: `${origin}/writing/sample-post`,
    title: `A sample post · ${site.owner.name}`,
    type: "article",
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
    expect(await meta(page, "description")).toBeTruthy();
    expect(await meta(page, "og:type")).toBe(expected.type);
    expect(await meta(page, "og:url")).toBe(expected.canonical);
    expect(await meta(page, "og:image")).toBe(`${origin}/opengraph-image`);
    expect(await meta(page, "og:image:alt")).toContain(site.owner.name);
    expect(await meta(page, "twitter:card")).toBe("summary_large_image");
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

test("the home page describes its owner as a Person", async ({ page }) => {
  await page.goto("/");
  const blocks = page.locator('script[type="application/ld+json"]');
  await expect(blocks).toHaveCount(1);
  const data = JSON.parse((await blocks.textContent()) ?? "");
  expect(data).toMatchObject({
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.owner.name,
    url: `${origin}/`,
  });
  // The placeholder email and site-root links are left out until real.
  expect(data).not.toHaveProperty("email");
  expect(data.sameAs).toEqual([]);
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
  expect(urls).toEqual([
    `${origin}/`,
    `${origin}/writing`,
    `${origin}/writing/sample-post`,
  ]);
});
