export type TerminalTone =
  | "default"
  | "muted"
  | "green"
  | "blue"
  | "dir"
  | "orange"
  | "yellow"
  | "error"
  | "cyan"
  | "purple"
  | "bold";

export interface TerminalSegment {
  text: string;
  tone?: TerminalTone;
}

export type TerminalLine = TerminalSegment[];

export interface TerminalCommandContext {
  cwd: string;
  previousCwd: string;
  history: readonly string[];
  now?: Date;
}

export interface TerminalCommandOutcome {
  lines: TerminalLine[];
  clear?: boolean;
  cwd?: string;
  previousCwd?: string;
  navigateTo?: "editor";
}

export interface TerminalCommandInfo {
  name: string;
  usage: string;
  description: string;
}

export interface CompletionResult {
  value: string;
  matches: string[];
}

export const USER_NAME = "ark";
export const HOST_NAME = "ubuntu";
export const HOME_DIR = `/home/${USER_NAME}`;

export const terminalCommands: readonly TerminalCommandInfo[] = [
  { name: "about", usage: "about", description: "About this playground" },
  { name: "ark", usage: "ark [--version]", description: "Show the @ark/editor version" },
  { name: "cat", usage: "cat <file>...", description: "Print file contents" },
  { name: "cd", usage: "cd [directory]", description: "Change the current directory" },
  { name: "clear", usage: "clear", description: "Clear the scrollback (Ctrl+L)" },
  { name: "date", usage: "date", description: "Show the current UTC date and time" },
  { name: "echo", usage: "echo [text...]", description: "Print text" },
  { name: "help", usage: "help [command]", description: "Show this command list" },
  { name: "history", usage: "history", description: "Show command history" },
  { name: "hostname", usage: "hostname", description: "Print the host name" },
  { name: "ls", usage: "ls [path]", description: "List directory contents" },
  { name: "neofetch", usage: "neofetch", description: "Show system info and Ubuntu art" },
  { name: "open", usage: "open <editor>", description: "Open another playground page" },
  { name: "pwd", usage: "pwd", description: "Print the working directory" },
  { name: "uname", usage: "uname [-a]", description: "Print system information" },
  { name: "whoami", usage: "whoami", description: "Print the current user" },
];

const commandNames = terminalCommands.map((command) => command.name);

interface VirtualFile {
  type: "file";
  content: string;
}

interface VirtualDirectory {
  type: "directory";
  children: Record<string, VirtualNode>;
}

type VirtualNode = VirtualFile | VirtualDirectory;

const welcomeMarkdown = `# Welcome to ARK Playground

This terminal is a small Ubuntu-inspired playground for @ark/editor.
The command line you are typing in is an @ark/editor code surface,
restyled to feel at home in GNOME Terminal.

Try:
  help          list every command
  neofetch      show system info and Ubuntu art
  cat notes.md  read a few terminal tips
  open editor   launch the rich editor playground
`;

const notesMarkdown = `Terminal tips
=============

  Tab            complete commands, directories and files
  Up / Down      walk through command history
  Ctrl+L         clear the scrollback and keep the current input
  Ctrl+C         cancel the current input and start a new prompt
  Ctrl+U         clear the current input

The virtual filesystem is intentionally tiny. Start with:

  ls
  cat welcome.md
  cd playground
  cat readme.md
  cd -
`;

const readmeMarkdown = `# @ark/editor

One mdast document, two editing surfaces:

  rich mode   ProseMirror editing with a formatting toolbar
  code mode   CodeMirror editing markdown or HTML source

The terminal page uses code mode for its command line. The editor page
shows the full rich and code playground.

Run "open editor" to switch to it.
`;

const virtualFileSystem: VirtualDirectory = {
  type: "directory",
  children: {
    home: {
      type: "directory",
      children: {
        [USER_NAME]: {
          type: "directory",
          children: {
            "welcome.md": { type: "file", content: welcomeMarkdown },
            "notes.md": { type: "file", content: notesMarkdown },
            playground: {
              type: "directory",
              children: {
                "readme.md": { type: "file", content: readmeMarkdown },
              },
            },
          },
        },
      },
    },
  },
};

const kernelRelease = "6.8.0-ark";
const machineHardware = "x86_64";

const ubuntuAscii = [
  "        .-+oooooo+-.",
  "     .+oooooooooooooo+.",
  "   .+ooo+`      `+ooo+.",
  "  +ooo+   .-oooo-.   +ooo+",
  " +ooo    +oooooooo+    ooo+",
  ".ooo    +ooo+  +ooo+    ooo.",
  ".ooo    +ooo+  +ooo+    ooo.",
  " +ooo    +oooooooo+    ooo+",
  "  +ooo+   `-oooo-'   +ooo+",
  "   `+ooo+        +ooo+'",
  "     `+oooooooooooooo+'",
  "        `-+oooooo+-'",
];

function segment(text: string, tone?: TerminalTone): TerminalSegment {
  return tone ? { text, tone } : { text };
}

function textLine(text = "", tone?: TerminalTone): TerminalLine {
  return [segment(text, tone)];
}

function line(...segments: Array<TerminalSegment | string>): TerminalLine {
  return segments.map((item) => (typeof item === "string" ? segment(item) : item));
}

function errorLine(text: string): TerminalLine {
  return textLine(text, "error");
}

/** Format a working directory the way the Ubuntu prompt does. */
export function formatPromptCwd(cwd: string): string {
  if (cwd === HOME_DIR) {
    return "~";
  }
  if (cwd.startsWith(`${HOME_DIR}/`)) {
    return `~${cwd.slice(HOME_DIR.length)}`;
  }
  return cwd;
}

/** Resolve `.`, `..`, relative paths and `~` against the virtual filesystem. */
export function resolveVirtualPath(cwd: string, target: string): string {
  let combined: string;

  if (target === "") {
    combined = cwd;
  } else if (target === "~") {
    combined = HOME_DIR;
  } else if (target.startsWith("~/")) {
    combined = `${HOME_DIR}/${target.slice(2)}`;
  } else if (target.startsWith("/")) {
    combined = target;
  } else {
    combined = `${cwd}/${target}`;
  }

  const parts: string[] = [];
  for (const part of combined.split("/")) {
    if (part === "" || part === ".") {
      continue;
    }
    if (part === "..") {
      parts.pop();
      continue;
    }
    parts.push(part);
  }

  return `/${parts.join("/")}`;
}

function nodeAt(path: string): VirtualNode | null {
  let current: VirtualNode = virtualFileSystem;

  for (const part of path.split("/")) {
    if (part === "") {
      continue;
    }
    if (current.type !== "directory") {
      return null;
    }
    const next: VirtualNode | undefined = current.children[part];
    if (!next) {
      return null;
    }
    current = next;
  }

  return current;
}

/** Split a command line into arguments, respecting quotes and backslashes. */
export function parseCommandLine(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;
  let tokenStarted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input.charAt(index);

    if (quote === "'") {
      if (character === "'") {
        quote = null;
      } else {
        current += character;
      }
      tokenStarted = true;
      continue;
    }

    if (quote === '"') {
      if (character === '"') {
        quote = null;
      } else if (character === "\\" && index + 1 < input.length) {
        index += 1;
        current += input.charAt(index);
      } else {
        current += character;
      }
      tokenStarted = true;
      continue;
    }

    if (character === "'" || character === '"') {
      quote = character;
      tokenStarted = true;
      continue;
    }

    if (character === "\\" && index + 1 < input.length) {
      index += 1;
      current += input.charAt(index);
      tokenStarted = true;
      continue;
    }

    if (/\s/.test(character)) {
      if (tokenStarted) {
        tokens.push(current);
        current = "";
        tokenStarted = false;
      }
      continue;
    }

    current += character;
    tokenStarted = true;
  }

  if (quote) {
    throw new Error(`unexpected EOF while looking for matching \`${quote}'`);
  }
  if (tokenStarted) {
    tokens.push(current);
  }

  return tokens;
}

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

function formatDate(date: Date): string {
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  return [
    weekdays[date.getUTCDay()],
    months[date.getUTCMonth()],
    padTwo(date.getUTCDate()),
    `${padTwo(date.getUTCHours())}:${padTwo(date.getUTCMinutes())}:${padTwo(date.getUTCSeconds())}`,
    "UTC",
    date.getUTCFullYear(),
  ].join(" ");
}

function helpLines(args: readonly string[]): TerminalLine[] {
  const topic = args[0];
  if (topic) {
    const command = terminalCommands.find((item) => item.name === topic);
    return command
      ? [line(segment(`Usage: ${command.usage}`, "green")), line(command.description)]
      : [errorLine(`help: no help topics match '${topic}'`)];
  }

  return [
    line(segment("ARK Terminal", "bold"), segment(" · Ubuntu-inspired commands", "muted")),
    textLine(),
    ...terminalCommands.map((command) =>
      line(segment(`  ${command.usage.padEnd(17)}`, "green"), segment(command.description)),
    ),
    textLine(),
    line(
      segment("Shortcuts  ", "bold"),
      segment("Tab complete · ↑/↓ history · Ctrl+L clear · Ctrl+C cancel", "muted"),
    ),
  ];
}

function listLines(args: readonly string[], cwd: string): TerminalLine[] {
  const flags = args.filter((arg) => arg.startsWith("-"));
  const pathArgs = args.filter((arg) => !arg.startsWith("-"));
  const unknownFlag = flags.find(
    (arg) => arg !== "-a" && arg !== "-l" && arg !== "-al" && arg !== "-la",
  );
  if (unknownFlag) {
    return [errorLine(`ls: invalid option '${unknownFlag}'`)];
  }
  if (pathArgs.length > 1) {
    return [errorLine("ls: this terminal lists one path at a time")];
  }

  const target = pathArgs[0] ?? ".";
  const path = resolveVirtualPath(cwd, target);
  const node = nodeAt(path);
  if (!node) {
    return [errorLine(`ls: cannot access '${target}': No such file or directory`)];
  }
  if (node.type === "file") {
    return [textLine(target)];
  }

  const showHidden = flags.some((flag) => flag.includes("a"));
  const longFormat = flags.some((flag) => flag.includes("l"));
  const names = Object.keys(node.children)
    .filter((name) => showHidden || !name.startsWith("."))
    .toSorted((a, b) => a.localeCompare(b));

  if (longFormat) {
    return [
      textLine(`total ${names.length}`),
      ...names.map((name) => {
        const child = node.children[name];
        const suffix = child?.type === "directory" ? "drwxr-xr-x" : "-rw-r--r--";
        return line(segment(`${suffix} ${USER_NAME} ${USER_NAME} `, "muted"), segment(name));
      }),
    ];
  }

  if (names.length === 0) {
    return [];
  }

  const segments: TerminalSegment[] = [];
  names.forEach((name, index) => {
    if (index > 0) {
      segments.push(segment("  "));
    }
    const child = node.children[name];
    segments.push(segment(name, child?.type === "directory" ? "dir" : undefined));
  });
  return [segments];
}

function catLines(args: readonly string[], cwd: string): TerminalLine[] {
  if (args.length === 0) {
    return [errorLine("cat: missing operand")];
  }

  const lines: TerminalLine[] = [];
  for (const target of args) {
    const node = nodeAt(resolveVirtualPath(cwd, target));
    if (!node) {
      lines.push(errorLine(`cat: ${target}: No such file or directory`));
      continue;
    }
    if (node.type === "directory") {
      lines.push(errorLine(`cat: ${target}: Is a directory`));
      continue;
    }
    const content = node.content.endsWith("\n") ? node.content.slice(0, -1) : node.content;
    for (const contentLine of content.split("\n")) {
      lines.push([segment(contentLine)]);
    }
  }
  return lines;
}

function unameLines(args: readonly string[]): TerminalLine[] {
  const fields: Record<string, string> = {
    s: "Linux",
    n: HOST_NAME,
    r: kernelRelease,
    v: "#1 SMP PREEMPT_DYNAMIC ARK",
    m: machineHardware,
    o: "GNU/Linux",
  };

  if (args.length === 0) {
    return [textLine(fields.s ?? "Linux")];
  }

  const letters: string[] = [];
  for (const arg of args) {
    if (!arg.startsWith("-") || arg.length < 2) {
      return [errorLine(`uname: invalid option '${arg}'`)];
    }
    for (const letter of arg.slice(1)) {
      if (letter === "a") {
        letters.push("s", "n", "r", "v", "m", "o");
      } else if (letter in fields) {
        letters.push(letter);
      } else {
        return [errorLine(`uname: invalid option -- '${letter}'`)];
      }
    }
  }

  return [textLine(letters.map((letter) => fields[letter]).join(" "))];
}

function neofetchLines(): TerminalLine[] {
  const info: Array<[string, string]> = [
    ["OS", "Ubuntu 24.04 LTS x86_64"],
    ["Host", "ARK Playground (browser)"],
    ["Kernel", kernelRelease],
    ["Shell", "ark-sh 1.0"],
    ["Editor", "@ark/editor"],
    ["Terminal", "Ubuntu-style React + Tailwind"],
    ["CPU", "Bun JavaScript Runtime"],
    ["Memory", "one command at a time"],
  ];

  return [
    ...ubuntuAscii.map((row) => textLine(row, "orange")),
    textLine(),
    line(segment(`${USER_NAME}@${HOST_NAME}`, "bold"), segment("  -----------------", "muted")),
    textLine(),
    ...info.map(([label, value]) =>
      line(segment("  "), segment(label.padEnd(9), "cyan"), segment(value)),
    ),
  ];
}

function aboutLines(): TerminalLine[] {
  return [
    line(
      segment("ARK Playground", "bold"),
      segment(" — a terminal-flavoured demo for ", "default"),
      segment("@ark/editor", "green"),
    ),
    textLine(),
    textLine("This shell is a small Ubuntu-inspired playground. The prompt is an"),
    textLine("@ark/editor code surface restyled as a terminal input; the commands,"),
    textLine("scrollback and virtual files live in React state."),
    textLine(),
    line(segment("  help          ", "green"), segment("explore the terminal commands")),
    line(segment("  open editor   ", "green"), segment("try the full rich-text editor playground")),
  ];
}

function historyLines(history: readonly string[]): TerminalLine[] {
  if (history.length === 0) {
    return [textLine("No commands yet.", "muted")];
  }
  return history.map((command, index) =>
    line(segment(`${String(index + 1).padStart(4)}  `, "muted"), segment(command)),
  );
}

/** Run one shell command against the terminal's virtual filesystem. */
export function executeCommand(
  input: string,
  context: TerminalCommandContext,
): TerminalCommandOutcome {
  let tokens: string[];
  try {
    tokens = parseCommandLine(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { lines: [errorLine(`bash: ${message}`)] };
  }

  const [name, ...args] = tokens;
  if (!name) {
    return { lines: [] };
  }

  switch (name) {
    case "about":
      return { lines: aboutLines() };

    case "ark":
      if (args[0] === "--version" || args[0] === "-v") {
        return { lines: [textLine("@ark/editor playground 0.1.0")] };
      }
      if (args.length === 0) {
        return { lines: aboutLines() };
      }
      return { lines: [errorLine(`ark: unsupported option '${args[0]}'`)] };

    case "cat":
      return { lines: catLines(args, context.cwd) };

    case "cd": {
      const target = args[0] ?? "~";
      if (target === "-") {
        return {
          cwd: context.previousCwd,
          previousCwd: context.cwd,
          lines: [textLine(formatPromptCwd(context.previousCwd), "cyan")],
        };
      }

      const nextPath = resolveVirtualPath(context.cwd, target);
      const node = nodeAt(nextPath);
      if (!node) {
        return {
          lines: [errorLine(`bash: cd: ${target}: No such file or directory`)],
        };
      }
      if (node.type === "file") {
        return { lines: [errorLine(`bash: cd: ${target}: Not a directory`)] };
      }
      if (nextPath === context.cwd) {
        return { lines: [] };
      }
      return { cwd: nextPath, previousCwd: context.cwd, lines: [] };
    }

    case "clear":
      return { lines: [], clear: true };

    case "date":
      return { lines: [textLine(formatDate(context.now ?? new Date()))] };

    case "echo":
      return { lines: [textLine(args.join(" "))] };

    case "help":
      return { lines: helpLines(args) };

    case "history":
      return { lines: historyLines(context.history) };

    case "hostname":
      return { lines: [textLine(HOST_NAME)] };

    case "ls":
      return { lines: listLines(args, context.cwd) };

    case "neofetch":
      return { lines: neofetchLines() };

    case "open": {
      const target = args[0];
      if (!target) {
        return { lines: [errorLine("open: missing page (try 'open editor')")] };
      }
      if (target !== "editor") {
        return {
          lines: [errorLine(`open: '${target}' is not available; try 'open editor'`)],
        };
      }
      return {
        lines: [
          line(segment("Opening the "), segment("ARK Playground editor", "bold"), segment("...")),
        ],
        navigateTo: "editor",
      };
    }

    case "pwd":
      return { lines: [textLine(context.cwd)] };

    case "uname":
      return { lines: unameLines(args) };

    case "whoami":
      return { lines: [textLine(USER_NAME)] };

    default:
      return {
        lines: [
          errorLine(`${name}: command not found`),
          textLine("Type 'help' to see the available commands.", "muted"),
        ],
      };
  }
}

function longestCommonPrefix(values: readonly string[]): string {
  const first = values[0];
  if (first === undefined) {
    return "";
  }

  let prefix = first;
  for (const value of values.slice(1)) {
    while (!value.startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
      if (prefix === "") {
        return "";
      }
    }
  }
  return prefix;
}

function completePathToken(
  input: string,
  beforeToken: string,
  token: string,
  cwd: string,
): CompletionResult {
  const separator = token.lastIndexOf("/");
  const directoryPart = separator >= 0 ? token.slice(0, separator + 1) : "";
  const namePrefix = separator >= 0 ? token.slice(separator + 1) : token;
  const directory = nodeAt(resolveVirtualPath(cwd, directoryPart || "."));
  if (!directory || directory.type !== "directory") {
    return { value: input, matches: [] };
  }

  const matches = Object.keys(directory.children)
    .filter((name) => name.startsWith(namePrefix))
    .toSorted((a, b) => a.localeCompare(b));
  if (matches.length === 0) {
    return { value: input, matches: [] };
  }

  const labels = matches.map((name) => {
    const node = directory.children[name];
    return `${directoryPart}${name}${node?.type === "directory" ? "/" : ""}`;
  });

  if (matches.length === 1) {
    const [match] = matches;
    if (match === undefined) {
      return { value: input, matches: [] };
    }
    const node = directory.children[match];
    const suffix = node?.type === "directory" ? "/" : " ";
    return {
      value: `${beforeToken}${directoryPart}${match}${suffix}`,
      matches: labels,
    };
  }

  return {
    value: `${beforeToken}${directoryPart}${longestCommonPrefix(matches)}`,
    matches: labels,
  };
}

/**
 * Complete the command or path at the end of the input, mirroring one Tab press
 * in a shell. `matches` lets the caller list ambiguous candidates.
 */
export function completeInput(input: string, cwd: string): CompletionResult {
  const leadingWhitespace = /^\s*/.exec(input)?.[0] ?? "";
  const body = input.slice(leadingWhitespace.length);

  if (body === "" || !/\s/.test(body)) {
    const matches = commandNames.filter((name) => name.startsWith(body));
    if (matches.length === 0) {
      return { value: input, matches: [] };
    }
    if (matches.length === 1) {
      return { value: `${leadingWhitespace}${matches[0]} `, matches };
    }
    return {
      value: `${leadingWhitespace}${longestCommonPrefix(matches)}`,
      matches: [...matches],
    };
  }

  const trimmedEnd = body.trimEnd();
  const hasTrailingWhitespace = trimmedEnd.length !== body.length;
  let beforeToken = body;
  let token = "";

  if (!hasTrailingWhitespace) {
    const tokenStart = trimmedEnd.search(/\S+$/);
    if (tokenStart <= 0) {
      return { value: input, matches: [] };
    }
    beforeToken = trimmedEnd.slice(0, tokenStart);
    token = trimmedEnd.slice(tokenStart);
  }

  const commandName = body.trimStart().split(/\s+/)[0] ?? "";
  if (commandName === "open") {
    const matches = ["editor"].filter((name) => name.startsWith(token));
    if (matches.length === 0) {
      return { value: input, matches: [] };
    }
    return { value: `${beforeToken}editor`, matches };
  }

  if (commandName === "cd" || commandName === "ls" || commandName === "cat") {
    return completePathToken(input, beforeToken, token, cwd);
  }

  return { value: input, matches: [] };
}
