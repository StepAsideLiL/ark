import type { Locator, Page } from "@playwright/test";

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

function terminal(page: Page): Locator {
  return page.getByRole("region", { name: "Ubuntu terminal" });
}

function commandInput(page: Page): Locator {
  return page.getByRole("textbox", { name: "Terminal command input" });
}

async function openTerminal(page: Page): Promise<Locator> {
  await page.goto("/terminal");
  const input = commandInput(page);
  await expect(input).toBeVisible();
  await input.click();
  return input;
}

async function runCommand(page: Page, command: string): Promise<void> {
  const input = commandInput(page);
  await input.click();
  await page.keyboard.type(command);
  await page.keyboard.press("Enter");
}

async function expectInput(page: Page, value: string): Promise<void> {
  await expect.poll(async () => (await commandInput(page).innerText()).trim()).toBe(value);
}

test.describe("terminal playground", () => {
  test("boots as an Ubuntu-style terminal and runs commands against the virtual filesystem", async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    const input = await openTerminal(page);

    await expect(input).toBeFocused();
    await expect(terminal(page)).toContainText("Welcome to Ubuntu 24.04 LTS");
    await expect(terminal(page)).toContainText("ark@ubuntu:~$");

    await page.keyboard.type("whoami");
    await page.keyboard.press("Enter");
    await expect(terminal(page)).toContainText("ark@ubuntu:~$ whoami");
    await expect(terminal(page).getByText("ark", { exact: true })).toBeVisible();

    await runCommand(page, "echo hello from ubuntu");
    await expect(terminal(page).getByText("hello from ubuntu", { exact: true })).toBeVisible();

    await runCommand(page, "pwd");
    await expect(terminal(page).getByText("/home/ark", { exact: true })).toBeVisible();

    await runCommand(page, "ls");
    await expect(terminal(page).getByText("notes.md", { exact: true })).toBeVisible();
    await expect(terminal(page).getByText("playground", { exact: true })).toBeVisible();
    await expect(terminal(page).getByText("welcome.md", { exact: true })).toBeVisible();

    await runCommand(page, "cat missing.md");
    await expect(terminal(page)).toContainText("cat: missing.md: No such file or directory");

    await runCommand(page, "frobnicate");
    await expect(terminal(page)).toContainText("frobnicate: command not found");

    await runCommand(page, "neofetch");
    await expect(terminal(page)).toContainText("Ubuntu 24.04 LTS x86_64");
    await expect(terminal(page)).toContainText("one command at a time");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("completes commands and paths, changes directory and walks history", async ({ page }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await openTerminal(page);

    await page.keyboard.type("he");
    await page.keyboard.press("Tab");
    await expectInput(page, "help");
    await page.keyboard.press("Enter");
    await expect(terminal(page)).toContainText("open <editor>");

    await page.keyboard.type("cd pl");
    await page.keyboard.press("Tab");
    await expectInput(page, "cd playground/");
    await page.keyboard.press("Enter");
    await expect(terminal(page)).toContainText("ark@ubuntu:~/playground$");
    await expect(terminal(page)).toContainText("ark@ubuntu: ~/playground");

    await runCommand(page, "pwd");
    await expect(terminal(page).getByText("/home/ark/playground", { exact: true })).toBeVisible();

    await runCommand(page, "cat readme.md");
    await expect(terminal(page)).toContainText("One mdast document, two editing surfaces");

    await runCommand(page, "cd -");
    await expect(terminal(page)).toContainText("ark@ubuntu:~$");

    await page.keyboard.type("c");
    await page.keyboard.press("Tab");
    await expectInput(page, "c");
    await expect(terminal(page).getByText("cat  cd  clear", { exact: true })).toBeVisible();
    await page.keyboard.press("Control+u");
    await expectInput(page, "");

    await runCommand(page, "echo alpha");
    await runCommand(page, "echo beta");

    await page.keyboard.press("ArrowUp");
    await expectInput(page, "echo beta");
    await page.keyboard.press("ArrowUp");
    await expectInput(page, "echo alpha");
    await page.keyboard.press("ArrowDown");
    await expectInput(page, "echo beta");
    await page.keyboard.press("ArrowDown");
    await expectInput(page, "");

    await page.keyboard.type("echo draft");
    await page.keyboard.press("ArrowUp");
    await expectInput(page, "echo beta");
    await page.keyboard.type("!");
    await expectInput(page, "echo beta!");
    await page.keyboard.press("Enter");
    await expect(terminal(page).getByText("beta!", { exact: true })).toBeVisible();

    await page.keyboard.press("ArrowUp");
    await expectInput(page, "echo beta!");
    await page.keyboard.press("ArrowDown");
    await expectInput(page, "");

    await page.keyboard.type("echo draft");
    await page.keyboard.press("ArrowUp");
    await expectInput(page, "echo beta!");
    await page.keyboard.press("ArrowDown");
    await expectInput(page, "echo draft");
    await page.keyboard.press("Control+u");

    await runCommand(page, "history");
    await expect(terminal(page)).toContainText("cd playground/");
    await expect(terminal(page)).toContainText("cat readme.md");
    await expect(terminal(page)).toContainText("echo beta!");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("supports Ctrl+C, Ctrl+L, Ctrl+U and the clear command", async ({ page }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    const input = await openTerminal(page);

    await page.keyboard.type("echo cancel me");
    await page.keyboard.press("Control+c");
    await expect(terminal(page)).toContainText("echo cancel me^C");
    await expectInput(page, "");
    await expect(input).toBeFocused();

    await page.keyboard.type("pwd");
    await page.keyboard.press("Control+l");
    await expect(terminal(page)).not.toContainText("Welcome to Ubuntu");
    await expectInput(page, "pwd");
    await page.keyboard.press("Enter");
    await expect(terminal(page).getByText("/home/ark", { exact: true })).toBeVisible();

    await runCommand(page, "echo keep me");
    await expect(terminal(page).getByText("keep me", { exact: true })).toBeVisible();

    await runCommand(page, "clear");
    await expect(terminal(page)).not.toContainText("keep me");
    await expect(terminal(page)).toContainText("ark@ubuntu:~$");
    await expectInput(page, "");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("open editor switches to the editor page and Pages switches back", async ({ page }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await openTerminal(page);

    await page.keyboard.type("open editor");
    await page.keyboard.press("Enter");
    await expect(terminal(page)).toContainText("Opening the ARK Playground editor...");

    await expect(page).toHaveURL(/\/editor$/);
    await expect(page).toHaveTitle(/Editor/);
    await expect(page.getByRole("textbox", { name: "Playground editor" })).toBeVisible();
    await expect(page.locator("header, footer")).toHaveCount(0);

    await page.getByRole("button", { name: "Pages", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("treeitem", { name: "editor/", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await dialog.getByRole("link", { name: "terminal", exact: true }).click();
    await expect(page).toHaveURL(/\/terminal$/);
    await expect(page).toHaveTitle(/Terminal/);
    await expect(dialog).toHaveCount(0);
    await expect(terminal(page)).toBeVisible();
    await expect(commandInput(page)).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
