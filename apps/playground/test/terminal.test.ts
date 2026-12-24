import type { TerminalCommandContext, TerminalLine } from "../src/terminal/commands";

import { describe, expect, test } from "bun:test";

import {
  completeInput,
  executeCommand,
  formatPromptCwd,
  HOME_DIR,
  parseCommandLine,
  resolveVirtualPath,
} from "../src/terminal/commands";

function context(overrides: Partial<TerminalCommandContext> = {}): TerminalCommandContext {
  return {
    cwd: HOME_DIR,
    previousCwd: HOME_DIR,
    history: [],
    now: new Date("2026-12-24T10:30:05Z"),
    ...overrides,
  };
}

function output(lines: TerminalLine[]): string {
  return lines.map((line) => line.map((part) => part.text).join("")).join("\n");
}

describe("parseCommandLine", () => {
  test("splits arguments while respecting quotes and escapes", () => {
    expect(parseCommandLine(`echo "hello world" 'a b' c\\ d`)).toEqual([
      "echo",
      "hello world",
      "a b",
      "c d",
    ]);
    expect(parseCommandLine(`echo ""`)).toEqual(["echo", ""]);
    expect(parseCommandLine("   ")).toEqual([]);
  });

  test("reports an unterminated quote", () => {
    expect(() => parseCommandLine(`echo "oops`)).toThrow("unexpected EOF");
  });
});

describe("virtual paths and prompt", () => {
  test("resolves relative, parent, home and absolute paths", () => {
    expect(resolveVirtualPath(HOME_DIR, "playground")).toBe("/home/ark/playground");
    expect(resolveVirtualPath("/home/ark/playground", "..")).toBe("/home/ark");
    expect(resolveVirtualPath("/", "home/ark")).toBe("/home/ark");
    expect(resolveVirtualPath("/home/ark/playground", "~/notes.md")).toBe("/home/ark/notes.md");
    expect(resolveVirtualPath(HOME_DIR, "~")).toBe(HOME_DIR);
    expect(resolveVirtualPath(HOME_DIR, "/")).toBe("/");
  });

  test("formats the prompt path like Ubuntu", () => {
    expect(formatPromptCwd(HOME_DIR)).toBe("~");
    expect(formatPromptCwd("/home/ark/playground")).toBe("~/playground");
    expect(formatPromptCwd("/tmp")).toBe("/tmp");
  });
});

describe("completeInput", () => {
  test("completes a unique command and keeps ambiguous matches visible", () => {
    expect(completeInput("he", HOME_DIR)).toEqual({ value: "help ", matches: ["help"] });
    expect(completeInput("c", HOME_DIR)).toEqual({
      value: "c",
      matches: ["cat", "cd", "clear"],
    });
  });

  test("completes paths for cd, ls and cat", () => {
    expect(completeInput("cd pl", HOME_DIR)).toEqual({
      value: "cd playground/",
      matches: ["playground/"],
    });
    expect(completeInput("cat we", HOME_DIR)).toEqual({
      value: "cat welcome.md ",
      matches: ["welcome.md"],
    });
    expect(completeInput("ls ", HOME_DIR)).toEqual({
      value: "ls ",
      matches: ["notes.md", "playground/", "welcome.md"],
    });
    expect(completeInput("cat nope", HOME_DIR)).toEqual({ value: "cat nope", matches: [] });
  });

  test("completes the open target", () => {
    expect(completeInput("open e", HOME_DIR)).toEqual({
      value: "open editor",
      matches: ["editor"],
    });
  });
});

describe("executeCommand", () => {
  test("prints identity and simple output", () => {
    expect(output(executeCommand("whoami", context()).lines)).toBe("ark");
    expect(output(executeCommand("hostname", context()).lines)).toBe("ubuntu");
    expect(output(executeCommand("pwd", context()).lines)).toBe(HOME_DIR);
    expect(output(executeCommand(`echo "hello" world`, context()).lines)).toBe("hello world");
    expect(output(executeCommand("date", context()).lines)).toBe("Thu Dec 24 10:30:05 UTC 2026");
    expect(output(executeCommand("uname -a", context()).lines)).toBe(
      "Linux ubuntu 6.8.0-ark #1 SMP PREEMPT_DYNAMIC ARK x86_64 GNU/Linux",
    );
  });

  test("lists directories with colored directories", () => {
    const result = executeCommand("ls", context());
    const segments = result.lines[0] ?? [];
    expect(segments.map((part) => part.text).join("")).toBe("notes.md  playground  welcome.md");
    expect(segments.find((part) => part.text === "playground")?.tone).toBe("dir");

    expect(output(executeCommand("ls playground", context()).lines)).toBe("readme.md");
    expect(output(executeCommand("ls missing", context()).lines)).toContain("No such file");
  });

  test("reads files and reports missing files or directories", () => {
    expect(output(executeCommand("cat welcome.md", context()).lines)).toContain(
      "Welcome to ARK Playground",
    );
    expect(output(executeCommand("cat playground", context()).lines)).toBe(
      "cat: playground: Is a directory",
    );
    expect(output(executeCommand("cat missing.md", context()).lines)).toBe(
      "cat: missing.md: No such file or directory",
    );
  });

  test("changes directory, remembers the previous one and reports errors", () => {
    const changed = executeCommand("cd playground", context());
    expect(changed.cwd).toBe("/home/ark/playground");
    expect(changed.previousCwd).toBe(HOME_DIR);
    expect(changed.lines).toEqual([]);

    const back = executeCommand("cd -", context({ cwd: "/home/ark/playground" }));
    expect(back.cwd).toBe(HOME_DIR);
    expect(back.previousCwd).toBe("/home/ark/playground");
    expect(output(back.lines)).toBe("~");

    expect(output(executeCommand("cd nope", context()).lines)).toBe(
      "bash: cd: nope: No such file or directory",
    );
    expect(output(executeCommand("cd welcome.md", context()).lines)).toBe(
      "bash: cd: welcome.md: Not a directory",
    );
  });

  test("shows help, history, neofetch and about", () => {
    const help = output(executeCommand("help", context()).lines);
    expect(help).toContain("open <editor>");
    expect(help).toContain("Ctrl+L");

    expect(output(executeCommand("help cd", context()).lines)).toContain("Usage: cd [directory]");
    expect(output(executeCommand("help nope", context()).lines)).toContain("no help topics");

    const history = executeCommand("history", context({ history: ["pwd", "echo hi", "history"] }));
    expect(output(history.lines)).toBe("   1  pwd\n   2  echo hi\n   3  history");

    const neofetch = executeCommand("neofetch", context());
    const neofetchText = output(neofetch.lines);
    expect(neofetchText).toContain("Ubuntu 24.04 LTS x86_64");
    expect(neofetchText).toContain("@ark/editor");
    expect(neofetch.lines.some((line) => line.some((part) => part.tone === "orange"))).toBe(true);

    expect(output(executeCommand("about", context()).lines)).toContain("@ark/editor");
    expect(output(executeCommand("ark --version", context()).lines)).toBe(
      "@ark/editor playground 0.1.0",
    );
  });

  test("clears the screen and opens the editor page", () => {
    expect(executeCommand("clear", context())).toEqual({ lines: [], clear: true });

    const open = executeCommand("open editor", context());
    expect(open.navigateTo).toBe("editor");
    expect(output(open.lines)).toContain("Opening the ARK Playground editor");

    expect(output(executeCommand("open docs", context()).lines)).toContain("not available");
  });

  test("reports unknown commands and unterminated quotes", () => {
    const unknown = executeCommand("frobnicate", context());
    expect(output(unknown.lines)).toBe(
      "frobnicate: command not found\nType 'help' to see the available commands.",
    );
    expect(unknown.lines[0]?.[0]?.tone).toBe("error");

    expect(output(executeCommand(`echo "oops`, context()).lines)).toContain("bash:");
  });
});
