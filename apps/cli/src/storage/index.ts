import {
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
} from "@commandary/core";
import type {
  CommandLibraryStorageAdapter,
  CommandLibraryStorageSnapshot,
  StorageResult,
  StorageSnapshotMetadataInput,
} from "@commandary/core";
import { createJsonFileCommandLibraryStorageAdapter } from "@commandary/storage-node";

export interface CliStorageContextInput {
  readonly storagePath: string;
}

export interface CliStorageContext {
  readonly storagePath: string;
  readonly commandLibraryStorage: CommandLibraryStorageAdapter;
}

export interface LoadCliCommandLibraryInput extends CliStorageContextInput {}

export interface SaveCliCommandLibraryInput extends CliStorageContextInput {
  readonly snapshot: CommandLibraryStorageSnapshot;
}

export interface CreateEmptyCliCommandLibrarySnapshotInput {
  readonly libraryId?: string;
  readonly libraryName?: string;
  readonly libraryDescription?: string;
  readonly metadata?: StorageSnapshotMetadataInput;
}

export function createCliStorageContext(
  input: CliStorageContextInput,
): CliStorageContext {
  return Object.freeze({
    storagePath: input.storagePath,
    commandLibraryStorage: createJsonFileCommandLibraryStorageAdapter({
      filePath: input.storagePath,
    }),
  });
}

export async function loadCliCommandLibrary(
  input: LoadCliCommandLibraryInput,
): Promise<StorageResult<CommandLibraryStorageSnapshot>> {
  const context = createCliStorageContext(input);

  return context.commandLibraryStorage.loadSnapshot();
}

export async function saveCliCommandLibrary(
  input: SaveCliCommandLibraryInput,
): Promise<StorageResult<CommandLibraryStorageSnapshot>> {
  const context = createCliStorageContext(input);

  return context.commandLibraryStorage.saveSnapshot(input.snapshot);
}

export function createEmptyCliCommandLibrarySnapshot(
  input: CreateEmptyCliCommandLibrarySnapshotInput = {},
): CommandLibraryStorageSnapshot {
  return defineCommandLibraryStorageSnapshot({
    library: defineCommandLibrary({
      id: input.libraryId ?? "library:local",
      name: input.libraryName ?? "Commandary command library",
      ...(input.libraryDescription === undefined
        ? {}
        : { description: input.libraryDescription }),
    }),
    ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
  });
}
