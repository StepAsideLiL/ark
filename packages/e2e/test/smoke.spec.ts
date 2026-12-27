import { expect, test } from "@playwright/test";

test.describe("playground shell", () => {
  test("loads the terminal page at the landing route under StrictMode", async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });
    page.on("console", (message) => {
      if (message.type() === "error") {
        consoleErrors.push(message.text());
      }
    });

    await page.goto("/");

    await expect(page).toHaveURL(/\/terminal$/);
    await expect(page).toHaveTitle(/Terminal/);
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Terminal" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pages", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Ubuntu terminal" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Terminal command input" })).toBeVisible();
    await expect(page.locator(".ark-editor")).toHaveCount(1);
    await expect(page.locator(".cm-editor")).toHaveCount(1);
    await expect(page.locator("header, footer")).toHaveCount(0);

    expect(pageErrors, "uncaught page errors during load").toEqual([]);
    expect(consoleErrors, "console.error messages during load").toEqual([]);
  });

  test("server-renders page markup, title and assets before hydration", async ({ request }) => {
    const response = await request.get("/terminal");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/html");
    const html = await response.text();
    expect(html).toContain('<div id="root">');
    expect(html).toContain("Ubuntu 24.04 LTS");
    expect(html).toContain("<title>Terminal · @ark/editor · ARK Playground</title>");
    expect(html).toMatch(/<script[^>]+src=/);

    const notFound = await request.get("/ternimal");
    expect(notFound.status()).toBe(404);
    expect(await notFound.text()).toContain("Page not found");
  });

  test("shows a not-found page for unknown routes and links back through Pages", async ({
    page,
  }) => {
    await page.goto("/ternimal");

    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await page.getByRole("button", { name: "Pages", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("link", { name: "terminal", exact: true }).click();
    await expect(page).toHaveURL(/\/terminal$/);
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Terminal command input" })).toBeVisible();
  });
});
