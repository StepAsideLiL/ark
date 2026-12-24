import type { Page } from "@playwright/test";

import { expect, test } from "@playwright/test";

function trackPageErrors(page: Page): { pageErrors: string[]; consoleErrors: string[] } {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  return { pageErrors, consoleErrors };
}

async function selectSample(page: Page, label: string): Promise<void> {
  await page.getByRole("combobox", { name: "Sample document" }).click();
  await page.getByRole("option", { name: label, exact: true }).click();
}

async function loadEmptySample(page: Page): Promise<void> {
  await page.goto("/editor");
  await selectSample(page, "Empty");
  await expect(page.getByRole("textbox", { name: "Playground editor" })).toBeVisible();
}

async function markdownOutput(page: Page) {
  return page.getByRole("tabpanel", { name: "Output as markdown" });
}

async function selectOutputTab(page: Page, tab: "Markdown" | "HTML" | "mdast JSON") {
  await page.getByRole("tab", { name: tab, exact: true }).click();
}

test.describe("editor playground", () => {
  test("typing, bold shortcut and list input rule work in rich mode", async ({ page }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await loadEmptySample(page);

    const editor = page.getByRole("textbox", { name: "Playground editor" });
    await editor.click();
    await page.keyboard.type("Hello world");
    await expect(await markdownOutput(page)).toContainText("Hello world");

    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+b");
    await expect(await markdownOutput(page)).toContainText("**Hello world**");

    await page.keyboard.press("Control+a");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("- ");
    await page.keyboard.type("first item");
    await expect(await markdownOutput(page)).toContainText("- first item");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("formatting toolbar toggles marks through @ark/ui controls", async ({ page }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await loadEmptySample(page);

    const editor = page.getByRole("textbox", { name: "Playground editor" });
    await editor.click();
    await page.keyboard.type("Toolbar text");
    await page.keyboard.press("Control+a");

    const bold = page.getByRole("button", { name: "Bold", exact: true });
    await bold.click();
    await expect(await markdownOutput(page)).toContainText("**Toolbar text**");
    await expect(bold).toHaveAttribute("aria-pressed", "true");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("mode switch roundtrip keeps content and toggles source format and theme", async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await page.goto("/editor");
    await selectSample(page, "Paragraphs");

    const markdown = await markdownOutput(page);
    const original = (await markdown.textContent()) ?? "";
    expect(original).toContain("First paragraph");

    await page.getByRole("radio", { name: "Code", exact: true }).click();
    await expect(page.locator(".cm-editor")).toHaveCount(1);
    await expect(markdown).toHaveText(original);

    await page.getByRole("radio", { name: "HTML", exact: true }).click();
    await expect(page.getByRole("radio", { name: "HTML", exact: true })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await selectOutputTab(page, "HTML");
    const htmlPanel = page.getByRole("tabpanel", { name: "Output as html" });
    await expect(htmlPanel).toContainText("<p>First paragraph");

    await page.getByRole("radio", { name: "Markdown", exact: true }).click();
    await selectOutputTab(page, "Markdown");
    await expect(markdown).toHaveText(original);

    await expect(page.getByRole("button", { name: "Switch to dark theme" })).toHaveCount(0);
    await page.getByRole("button", { name: "Pages", exact: true }).click();
    const sidebar = page.getByRole("dialog");
    await sidebar.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator(".ark-editor")).toHaveAttribute("data-theme", "dark");
    await expect(
      sidebar.getByRole("button", { name: "Switch to light theme", exact: true }),
    ).toBeVisible();
    await sidebar.getByRole("button", { name: "Close sidebar" }).click();
    await expect(sidebar).toHaveCount(0);

    await page.getByRole("radio", { name: "Rich", exact: true }).click();
    await expect(page.locator(".ProseMirror")).toHaveCount(1);
    await expect(page.locator(".ark-editor")).toHaveCount(1);
    await expect(markdown).toHaveText(original);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("code block node view edits, undoes and escapes with arrow keys", async ({ page }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await page.goto("/editor");
    await selectSample(page, "Code Meta");
    await expect(page.locator(".ark-code-block .cm-editor")).toBeVisible();

    await page.locator(".ark-code-block .cm-content").click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(" // edited");
    const markdown = await markdownOutput(page);
    await expect(markdown).toContainText("export const value = 1; // edited");

    await page.keyboard.press("Control+z");
    await expect(markdown).toContainText("export const value = 1;");
    await expect(markdown).not.toContainText("// edited");

    await page.keyboard.press("Control+End");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.type("After block");
    await expect(markdown).toContainText("After block");
    const output = (await markdown.textContent()) ?? "";
    expect(output.indexOf("After block")).toBeGreaterThan(output.lastIndexOf("```"));

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("HTML source is sanitized before entering rich mode and scripts do not execute", async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await loadEmptySample(page);

    await page.getByRole("radio", { name: "Code", exact: true }).click();
    await page.getByRole("radio", { name: "HTML", exact: true }).click();
    await page.locator(".cm-content").click();
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText(
      '<h2>Safe heading</h2><p>Body <strong>bold</strong></p><script>window.arkPwned = true</script><img alt="safe" onerror="window.arkPwned = true"><a href="javascript:window.arkPwned = true">bad link</a>',
    );

    expect(
      await page.evaluate(() => (globalThis as unknown as { arkPwned?: boolean }).arkPwned),
    ).toBeUndefined();

    await page.getByRole("radio", { name: "Rich", exact: true }).click();
    await expect(page.locator(".ProseMirror")).toHaveCount(1);
    await selectOutputTab(page, "HTML");
    const htmlPanel = page.getByRole("tabpanel", { name: "Output as html" });
    await expect(htmlPanel).toContainText("Safe heading");
    const html = (await htmlPanel.textContent()) ?? "";
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("arkPwned");
    expect(
      await page.evaluate(() => (globalThis as unknown as { arkPwned?: boolean }).arkPwned),
    ).toBeUndefined();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
