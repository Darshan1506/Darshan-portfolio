import { expect, test } from "@playwright/test";
import { site } from "../../src/content/site";

test("the writing list links to each post", async ({ page }) => {
  await page.goto("/writing");
  await expect(page).toHaveTitle(`Writing · ${site.owner.name}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Writing" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "A sample post" }).click();
  await expect(page).toHaveURL(/\/writing\/sample-post$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "A sample post" }),
  ).toBeVisible();
  await expect(page.locator("article time")).toHaveAttribute(
    "datetime",
    "2026-12-26",
  );
  await expect(page.locator("article time")).toHaveText("26 Dec 2026");
});

test("a post renders its Markdown", async ({ page }) => {
  await page.goto("/writing/sample-post");
  const article = page.locator("article");
  await expect(
    article.getByRole("heading", { level: 2, name: "Adding a post" }),
  ).toBeVisible();
  await expect(article.locator("pre code")).toContainText(
    "export const metadata",
  );
  await expect(article.getByRole("listitem")).toHaveCount(3);
});

test("the header leads home", async ({ page }) => {
  await page.goto("/writing/sample-post");
  await page.getByRole("link", { name: site.owner.name }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("heading", { level: 1, name: site.owner.name }),
  ).toBeVisible();
});

test("unknown pages are a 404 with a way home", async ({ page }) => {
  for (const path of ["/missing", "/writing/missing"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Go to the home page" }),
    ).toHaveAttribute("href", "/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex",
    );
  }
});

test("the footer links to the writing", async ({ page }) => {
  await page.goto("/");
  const link = page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Writing", exact: true });
  await expect(link).toHaveAttribute("href", "/writing");
  await link.click();
  await expect(page).toHaveURL(/\/writing$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Writing" }),
  ).toBeVisible();
});
