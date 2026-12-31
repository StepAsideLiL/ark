import { expect, test, type Page } from "@playwright/test";

function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
  });
  return errors;
}

async function createWorkspace(page: Page, name: string): Promise<string> {
  await page.goto("/");
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await page.getByLabel("Workspace Name").fill(name);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page).toHaveURL(/\/w\//);
  const match = /\/w\/([^/]+)/.exec(page.url());
  if (!match?.[1]) {
    throw new Error("Workspace URL was not created.");
  }
  return decodeURIComponent(match[1]);
}

test("SSR response and empty registry chooser render without console errors", async ({
  page,
  request,
}) => {
  const errors = trackConsoleErrors(page);
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain("<title>ARK</title>");
  expect(html).toContain('<div id="root">');
  expect(html).toContain("Choose an ARK Workspace");

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "ARK", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create Workspace" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("creates a Workspace, creates and saves a Note, and persists it across reload", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const name = `e2e-note-${Date.now()}`;
  await createWorkspace(page, name);

  await expect(page.getByRole("navigation", { name: "Activity Bar" })).toBeVisible();
  await expect(page.getByRole("contentinfo", { name: "Status Bar" })).toBeVisible();
  await expect(page.getByText(name).first()).toBeVisible();

  await page.getByRole("button", { name: "New Note", exact: true }).first().click();
  await page.getByLabel("Title").fill("First Note");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("tab", { name: /First Note/ })).toBeVisible();

  await page.getByLabel("Title").fill("Updated title");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("tab", { name: /Updated title/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Updated title" }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("toggles Panel and Secondary Side Bar and restores layout", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await createWorkspace(page, `e2e-layout-${Date.now()}`);

  await expect(page.getByRole("tab", { name: "Problems" })).toBeVisible();
  await page.getByRole("button", { name: "Hide Panel" }).click();
  await expect(page.getByRole("button", { name: "Show Panel" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Problems" })).toHaveCount(0);
  await page.getByRole("button", { name: "Show Panel" }).click();
  await expect(page.getByRole("tab", { name: "Problems" })).toBeVisible();

  await expect(page.getByRole("heading", { name: "Inspector" })).toBeVisible();
  await page.getByRole("button", { name: "Hide Secondary Side Bar" }).click();
  await expect(page.getByRole("button", { name: "Show Secondary Side Bar" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Inspector" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Show Secondary Side Bar" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("creates a Shape, adds a Field, saves, and deletes a Note with confirmation", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await createWorkspace(page, `e2e-shape-${Date.now()}`);

  await page.getByRole("button", { name: "Shapes", exact: true }).click();
  await page.getByRole("button", { name: "New Shape", exact: true }).first().click();
  await page.getByLabel("Key").fill("book");
  await page.getByLabel("Label").fill("Book");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("tab", { name: /Book/ })).toBeVisible();

  await page.getByLabel("Shape label").fill("Books");
  await page.getByLabel("New field key").fill("pages");
  await page.getByLabel("New field label").fill("Pages");
  await page.getByRole("button", { name: "Add Field", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await page.getByRole("button", { name: "New Note", exact: true }).first().click();
  await page.getByLabel("Title").fill("A Book");
  await page.getByRole("combobox", { name: "Shape", exact: true }).click();
  await page.getByRole("option", { name: "Books" }).click();
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("tab", { name: /A Book/ })).toBeVisible();

  await page.getByRole("button", { name: "Delete Note" }).click();
  await page.getByRole("button", { name: "Delete Note", exact: true }).last().click();
  await expect(page.getByRole("button", { name: "A Book" })).toHaveCount(0);
  expect(errors).toEqual([]);
});
