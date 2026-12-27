import { expect, test } from "@playwright/test";

test("shape playground creates and searches notes", async ({ page }) => {
  await page.goto("/shape");
  await expect(page.getByRole("heading", { level: 1, name: "Shape" })).toBeVisible();
  await expect(page.getByText("book", { exact: true }).first()).toBeVisible();

  const title = `Playground note ${Date.now()}`;
  const body = "A unique searchable phrase: nebula-lantern";
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByLabel("Body (Markdown)").fill(body);
  await page.getByRole("button", { name: "Create Note" }).click();

  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  await page.getByLabel("Full-text search").fill("nebula-lantern");
  const article = page.getByRole("article").filter({ hasText: title });
  await expect(article).toBeVisible();
  await article.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(0);
});
