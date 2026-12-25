import { expect, test } from "@playwright/test";
import { site } from "../../src/content/site";

for (const path of ["/", "/writing", "/writing/sample-post", "/missing"]) {
  for (const width of [360, 390, 720, 1200]) {
    test(`no sideways scroll on ${path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const scrollWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(scrollWidth).toBeLessThanOrEqual(width);
    });
  }
}

test("renders the content from site.ts", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: site.owner.name }),
  ).toBeVisible();
  for (const project of site.projects) {
    await expect(page.getByText(project.name, { exact: true })).toBeVisible();
  }
  for (const link of site.links) {
    await expect(
      page.getByRole("link", { name: link.label, exact: true }),
    ).toHaveAttribute("href", link.href);
  }
  await expect(
    page.getByRole("link", { name: site.owner.email }),
  ).toHaveAttribute("href", `mailto:${site.owner.email}`);
});
