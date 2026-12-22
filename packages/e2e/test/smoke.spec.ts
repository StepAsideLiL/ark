import { expect, test } from "@playwright/test";

test.describe("playground shell", () => {
  test("loads with an accessible title, main landmark, heading and one editor under StrictMode", async ({
    page,
  }) => {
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

    await expect(page).toHaveTitle(/\S/);
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "ARK Playground" })).toBeVisible();
    await expect(page.locator(".ark-editor")).toHaveCount(1);
    await expect(page.locator(".ProseMirror")).toHaveCount(1);

    expect(pageErrors, "uncaught page errors during load").toEqual([]);
    expect(consoleErrors, "console.error messages during load").toEqual([]);
  });
});
