# Store ARK Workspaces in a registry and their data in their directory

An **ARK Workspace** is a directory listed in the per-user OS Config file `<paths.config>/workspace.json` (`envPaths(".ark", { suffix: "" })`); registry membership is the only recognition, so there are no discovery markers or directory scans, and entries whose directory is missing are pruned on read. The registry stores `defaultWorkspaceDir` (default `<paths.data>/workspaces`, created on first run and changeable only for future pickers) and `workspaces` entries `{ id, name, workspace, createdAt }`; each Workspace's **Workspace** data lives inside its directory at `<workspace>/.ark/shape.db` via `@ark/shape`. Malformed registry files fail startup with validation issues rather than being silently reset, unregistering removes only the registry entry and leaves the directory untouched, and Workspace creation happens in the web UI through a server-spawned native folder picker (in-app folder browser as fallback), never in the CLI.

## Considered Options

- **OS Config registry + in-directory Shape database (chosen):** gives one user-level list and default creation location while keeping each Workspace's data self-contained and visible on disk.
- **Marker-based discovery without a registry:** makes folders self-describing, but requires scanning, creates stale markers when folders move or delete, and leaves no user-level default location.
- **Centralized Workspace data under `paths.data`:** keeps user folders clean, but separates data from the directory the user chose and contradicts the directory-bound Workspace model.

## Consequences

- Moving or deleting a registered directory removes its entry on the next registry read; re-registering the folder is required.
- `@ark/core` validates `workspace.json` with a strict Zod schema, writes atomically and initializes the Shape store as part of Workspace creation so failures surface before registration.
- Workspace creation uses a dialog with a name, a computed `<defaultWorkspaceDir>/<name>` directory, and a native folder picker; selecting a folder adopts that folder itself and sets the name to its basename. Computed default paths never adopt existing folders silently.
