import type { CommandRecord } from "./command.ts";
import type { EnvironmentMetadata, EnvironmentSource } from "./environment.ts";
import type { ImportExportBundlePlaceholder } from "./import-export.ts";
import type { LocalStorageReference } from "./storage.ts";
import type { Tag } from "./tag.ts";
import type { Workspace } from "./workspace.ts";

export type CommandLibraryId = string;

export interface CommandLibrary {
  readonly id: CommandLibraryId;
  readonly name: string;
  readonly description?: string;
  readonly commands: readonly CommandRecord[];
  readonly workspaces: readonly Workspace[];
  readonly tags: readonly Tag[];
  readonly environments: readonly EnvironmentMetadata[];
  readonly environmentSources: readonly EnvironmentSource[];
  readonly localStorage?: LocalStorageReference;
  readonly importExportBundle?: ImportExportBundlePlaceholder;
}

export interface CommandLibraryInput {
  readonly id: CommandLibraryId;
  readonly name: string;
  readonly description?: string;
  readonly commands?: readonly CommandRecord[];
  readonly workspaces?: readonly Workspace[];
  readonly tags?: readonly Tag[];
  readonly environments?: readonly EnvironmentMetadata[];
  readonly environmentSources?: readonly EnvironmentSource[];
  readonly localStorage?: LocalStorageReference;
  readonly importExportBundle?: ImportExportBundlePlaceholder;
}

export function defineCommandLibrary(
  input: CommandLibraryInput,
): CommandLibrary {
  return {
    id: input.id,
    name: input.name,
    ...(input.description === undefined ? {} : { description: input.description }),
    commands: [...(input.commands ?? [])],
    workspaces: [...(input.workspaces ?? [])],
    tags: [...(input.tags ?? [])],
    environments: [...(input.environments ?? [])],
    environmentSources: [...(input.environmentSources ?? [])],
    ...(input.localStorage === undefined
      ? {}
      : { localStorage: input.localStorage }),
    ...(input.importExportBundle === undefined
      ? {}
      : { importExportBundle: input.importExportBundle }),
  };
}
