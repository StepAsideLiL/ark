import { DirectoryPickerUnavailableError } from "@ark/core";

interface SpawnResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

async function run(command: string[], stdin?: string): Promise<SpawnResult | null> {
  try {
    const child = Bun.spawn({
      cmd: command,
      stdin: stdin === undefined ? "ignore" : new Blob([stdin]),
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    return { exitCode, stdout, stderr };
  } catch {
    return null;
  }
}

function quotePowerShell(value: string): string {
  return value.replaceAll("'", "''");
}

function quoteAppleScript(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

async function pickWindows(initialDirectory?: string): Promise<string | null> {
  const initial = initialDirectory
    ? `$dialog.SelectedPath = '${quotePowerShell(initialDirectory)}'; `
    : "";
  const script = [
    "Add-Type -AssemblyName System.Windows.Forms;",
    "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog;",
    "$dialog.Description = 'Select a folder for ARK';",
    "if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {",
    initial,
    "Write-Output $dialog.SelectedPath; exit 0;",
    "} else { exit 2; }",
  ].join(" ");
  const result = await run(["powershell.exe", "-NoProfile", "-STA", "-Command", script]);
  if (!result) {
    throw new DirectoryPickerUnavailableError("PowerShell folder picker is unavailable.");
  }
  if (result.exitCode === 2) {
    return null;
  }
  const selected = result.stdout.trim();
  if (result.exitCode !== 0 || selected.length === 0) {
    throw new DirectoryPickerUnavailableError(
      `The native folder picker failed${result.stderr.trim() ? `: ${result.stderr.trim()}` : "."}`,
    );
  }
  return selected;
}

async function pickMac(initialDirectory?: string): Promise<string | null> {
  const location = initialDirectory
    ? ` default location POSIX file "${quoteAppleScript(initialDirectory)}"`
    : "";
  const script = `POSIX path of (choose folder with prompt "Select a folder for ARK"${location})`;
  const result = await run(["osascript", "-e", script]);
  if (!result) {
    throw new DirectoryPickerUnavailableError("macOS folder picker is unavailable.");
  }
  if (result.exitCode !== 0) {
    if (/user canceled|-128/i.test(result.stderr)) {
      return null;
    }
    throw new DirectoryPickerUnavailableError(
      `The native folder picker failed: ${result.stderr.trim() || "unknown error"}`,
    );
  }
  const selected = result.stdout.trim().replace(/\/$/, "");
  return selected.length > 0 ? selected : null;
}

async function pickLinux(initialDirectory?: string): Promise<string | null> {
  if (Bun.which("zenity")) {
    const args = ["zenity", "--file-selection", "--directory", "--title=Select a folder for ARK"];
    if (initialDirectory) {
      args.push(`--filename=${initialDirectory.replace(/[/\\]+$/, "")}/`);
    }
    const result = await run(args);
    if (!result) {
      throw new DirectoryPickerUnavailableError("zenity folder picker failed to start.");
    }
    if (result.exitCode === 1) {
      return null;
    }
    const selected = result.stdout.trim();
    if (result.exitCode !== 0 || selected.length === 0) {
      throw new DirectoryPickerUnavailableError(
        `The native folder picker failed: ${result.stderr.trim() || "unknown error"}`,
      );
    }
    return selected;
  }

  if (Bun.which("kdialog")) {
    const result = await run([
      "kdialog",
      "--getexistingdirectory",
      initialDirectory ?? ".",
      "--title",
      "Select a folder for ARK",
    ]);
    if (!result) {
      throw new DirectoryPickerUnavailableError("kdialog folder picker failed to start.");
    }
    if (result.exitCode === 1) {
      return null;
    }
    const selected = result.stdout.trim();
    if (result.exitCode !== 0 || selected.length === 0) {
      throw new DirectoryPickerUnavailableError(
        `The native folder picker failed: ${result.stderr.trim() || "unknown error"}`,
      );
    }
    return selected;
  }

  throw new DirectoryPickerUnavailableError("No native folder picker is available.");
}

/** Open the OS-native folder picker; cancel resolves to null. */
export async function pickNativeDirectory(initialDirectory?: string): Promise<string | null> {
  if (process.platform === "win32") {
    return pickWindows(initialDirectory);
  }
  if (process.platform === "darwin") {
    return pickMac(initialDirectory);
  }
  if (process.platform === "linux") {
    return pickLinux(initialDirectory);
  }
  throw new DirectoryPickerUnavailableError(
    `Native folder picker is unavailable on ${process.platform}.`,
  );
}
