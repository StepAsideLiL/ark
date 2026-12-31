import envPaths from "env-paths";
import { join, resolve } from "node:path";

export interface CorePathOptions {
  /** Override the OS config directory (mostly for tests). */
  configDir?: string;
  /** Override the user data directory (mostly for tests). */
  dataDir?: string;
}

export interface CorePaths {
  configDir: string;
  dataDir: string;
  registryFile: string;
  defaultWorkspaceDir: string;
}

/** Resolve ARK's OS-level config and data locations. */
export function resolveCorePaths(options: CorePathOptions = {}): CorePaths {
  const paths = envPaths(".ark", { suffix: "" });
  const configDir = resolve(options.configDir ?? paths.config);
  const dataDir = resolve(options.dataDir ?? paths.data);
  return {
    configDir,
    dataDir,
    registryFile: join(configDir, "workspace.json"),
    defaultWorkspaceDir: join(dataDir, "workspaces"),
  };
}
