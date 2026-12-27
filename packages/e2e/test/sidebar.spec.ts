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

function pagesButton(page: Page) {
  return page.getByRole("button", { name: "Pages", exact: true });
}

async function openSidebar(page: Page) {
  await pagesButton(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

interface PageStep {
  label: string;
  path: string;
  heading: string;
}

const pageSteps: readonly PageStep[] = [
  { label: "button", path: "/ui/button", heading: "Button" },
  { label: "segmented-control", path: "/ui/segmented-control", heading: "Segmented Control" },
  { label: "select", path: "/ui/select", heading: "Select" },
  { label: "tabs", path: "/ui/tabs", heading: "Tabs" },
  { label: "toggle", path: "/ui/toggle", heading: "Toggle" },
  { label: "toolbar", path: "/ui/toolbar", heading: "Toolbar" },
  { label: "editor/", path: "/editor", heading: "Editor" },
  { label: "terminal", path: "/terminal", heading: "Terminal" },
];

async function rotationOf(locator: Locator): Promise<string> {
  return locator.evaluate((element) => {
    const style = element.ownerDocument.defaultView?.getComputedStyle(element);
    if (!style) {
      throw new Error("Indicator has no window.");
    }
    return style.rotate;
  });
}

async function visitPage(page: Page, step: PageStep): Promise<void> {
  const dialog = await openSidebar(page);
  const tree = dialog.getByRole("tree", { name: "Package pages" });
  await tree.getByRole("link", { name: step.label, exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`${step.path}$`));
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: step.heading })).toBeVisible();
  if (step.path === "/editor") {
    await expect(page.getByRole("textbox", { name: "Playground editor" })).toBeVisible();
  } else if (step.path === "/terminal") {
    await expect(page.getByRole("textbox", { name: "Terminal command input" })).toBeVisible();
  }
  await expect(page.locator("header, footer")).toHaveCount(0);

  const reopened = await openSidebar(page);
  await expect(
    reopened
      .getByRole("tree", { name: "Package pages" })
      .getByRole("treeitem", { name: step.label, exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await reopened.getByRole("button", { name: "Close sidebar" }).click();
  await expect(reopened).toHaveCount(0);
}

async function visitAllPages(page: Page, index: number): Promise<void> {
  const step = pageSteps[index];
  if (!step) {
    return;
  }
  await visitPage(page, step);
  await visitAllPages(page, index + 1);
}

test.describe("playground pages sidebar", () => {
  test("Pages is a fixed round bottom-left button that opens the sidebar and closes with its close button", async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await page.goto("/terminal");
    await expect(page.getByRole("textbox", { name: "Terminal command input" })).toBeVisible();

    const button = pagesButton(page);
    await expect(button).toBeVisible();
    const box = await button.boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (!box || !viewport) {
      throw new Error("Missing Pages button or viewport size.");
    }
    expect(box.x).toBeLessThan(40);
    expect(viewport.height - (box.y + box.height)).toBeLessThan(40);
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    const buttonStyle = await button.evaluate((element) => {
      const style = element.ownerDocument.defaultView?.getComputedStyle(element);
      if (!style) {
        throw new Error("Pages button has no window.");
      }
      return {
        position: style.position,
        borderRadius: Number.parseFloat(style.borderRadius),
      };
    });
    expect(buttonStyle.position).toBe("fixed");
    expect(buttonStyle.borderRadius).toBeGreaterThanOrEqual(box.width / 2);
    await expect(button).toHaveAttribute("aria-keyshortcuts", /p/i);

    await button.hover();
    const tooltip = page.getByRole("tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText("Toggle pages");
    await expect(tooltip).toContainText("P");

    const dialog = await openSidebar(page);
    const tree = dialog.getByRole("tree", { name: "Package pages" });
    await expect(tree).toBeVisible();
    const treeText = (await tree.innerText())
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
    expect(treeText).toBe(
      [
        "@ark/editor",
        "editor/",
        "terminal",
        "@ark/shape",
        "shape",
        "@ark/ui",
        "button",
        "segmented-control",
        "select",
        "tabs",
        "toggle",
        "toolbar",
      ].join("\n"),
    );
    await expect(tree.getByRole("treeitem", { name: "terminal", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(tree.getByRole("link", { name: "terminal", exact: true })).toHaveAttribute(
      "data-current",
    );
    await expect(dialog.getByRole("button", { name: "Close sidebar" })).toBeVisible();

    await dialog.getByRole("button", { name: "Close sidebar" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("P toggles the sidebar, Escape closes it and typing p in the terminal stays typing", async ({
    page,
  }) => {
    await page.goto("/ui/button");
    await expect(page.getByRole("heading", { level: 1, name: "Button" })).toBeVisible();

    const dialog = page.getByRole("dialog");
    await page.keyboard.press("p");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("tree", { name: "Package pages" })).toBeVisible();
    await page.keyboard.press("p");
    await expect(dialog).toHaveCount(0);

    await page.keyboard.press("p");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    await page.goto("/terminal");
    const input = page.getByRole("textbox", { name: "Terminal command input" });
    await expect(input).toBeVisible();
    await input.click();
    await page.keyboard.type("p");
    await expect(dialog).toHaveCount(0);
    await expect.poll(async () => (await input.innerText()).trim()).toBe("p");
  });

  test("package chevrons rotate 90 degrees between down and right", async ({ page }) => {
    await page.goto("/terminal");
    await expect(page.getByRole("textbox", { name: "Terminal command input" })).toBeVisible();

    const dialog = await openSidebar(page);
    const tree = dialog.getByRole("tree", { name: "Package pages" });
    const packageItem = tree.getByRole("treeitem", { name: "@ark/editor", exact: true });
    const indicator = packageItem.locator('[data-slot="tree-indicator"]');

    await expect(packageItem).toHaveAttribute("data-expanded");
    await expect.poll(async () => rotationOf(indicator)).toBe("0deg");

    await tree.getByText("@ark/editor", { exact: true }).click();
    await expect(packageItem).not.toHaveAttribute("data-expanded");
    await expect.poll(async () => rotationOf(indicator)).toBe("-90deg");

    await tree.getByText("@ark/editor", { exact: true }).click();
    await expect(packageItem).toHaveAttribute("data-expanded");
    await expect.poll(async () => rotationOf(indicator)).toBe("0deg");
  });

  test("the sidebar theme switch updates the whole app and stays available across pages", async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await page.goto("/ui/button");
    await expect(page.getByRole("heading", { level: 1, name: "Button" })).toBeVisible();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    let dialog = await openSidebar(page);
    await dialog.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(
      dialog.getByRole("button", { name: "Switch to light theme", exact: true }),
    ).toBeVisible();
    await expect(dialog).toBeVisible();

    await dialog.getByRole("link", { name: "terminal", exact: true }).click();
    await expect(page).toHaveURL(/\/terminal$/);
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("heading", { level: 1, name: "Terminal" })).toBeVisible();

    dialog = await openSidebar(page);
    await dialog.getByRole("button", { name: "Switch to light theme", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await dialog.getByRole("button", { name: "Close sidebar" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("clicking every page navigates, closes the sidebar and renders without a page header or footer", async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = trackPageErrors(page);
    await page.goto("/terminal");
    await expect(page.getByRole("textbox", { name: "Terminal command input" })).toBeVisible();

    await visitAllPages(page, 0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
