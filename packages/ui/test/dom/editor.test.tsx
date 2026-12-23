import type { Editor as EditorInstance } from "@ark/editor";

import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";

import { Editor } from "../../src/react/components/editor.tsx";
import { useTheme } from "../../src/react/hooks/use-theme.ts";
import { createContainer, setupDom, waitFor } from "../helpers/dom.ts";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

beforeAll(() => {
  setupDom();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  document.documentElement.classList.remove("dark");
  delete document.documentElement.dataset.theme;
});

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme}>
      {theme}
    </button>
  );
}

describe("Editor component", () => {
  test("mounts one editor, syncs theme changes and destroys on unmount", async () => {
    const container = createContainer();
    const root = createRoot(container);
    let instance: EditorInstance | null = null;
    const onEditor = (editor: EditorInstance | null) => {
      instance = editor;
    };

    await act(async () => {
      root.render(
        <Editor
          initial={{ format: "markdown", value: "# Hello" }}
          theme="light"
          ariaLabel="Test editor"
          onEditor={onEditor}
        />,
      );
    });

    await waitFor(() => instance);
    expect(container.querySelectorAll(".ark-editor")).toHaveLength(1);
    expect(container.querySelectorAll(".ProseMirror")).toHaveLength(1);
    expect(container.querySelector(".ark-editor")?.getAttribute("data-theme")).toBe("light");

    await act(async () => {
      root.render(
        <Editor
          initial={{ format: "markdown", value: "# Hello" }}
          theme="dark"
          ariaLabel="Test editor"
          onEditor={onEditor}
        />,
      );
    });

    expect(container.querySelector(".ark-editor")?.getAttribute("data-theme")).toBe("dark");

    await act(async () => {
      root.unmount();
    });
    expect(instance).toBeNull();
    container.remove();
  });

  test("useTheme toggles the dark class and data-theme on the document element", async () => {
    const container = createContainer();
    const root = createRoot(container);

    await act(async () => {
      root.render(<ThemeProbe />);
    });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    const button = container.querySelector("button");
    if (!button) {
      throw new Error("Theme probe button was not rendered.");
    }

    await act(async () => {
      button.click();
    });
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await act(async () => {
      button.click();
    });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
