import {
  createStorageError,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  storageFailure,
} from "@commandary/core";
import type {
  CommandLibraryStorageAdapter,
  CommandLibraryStorageSnapshot,
  StorageOperationKind,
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

export interface InitializeCliCommandLibraryInput extends CliStorageContextInput {}

export interface CreateEmptyCliCommandLibrarySnapshotInput {
  readonly libraryId?: string;
  readonly libraryName?: string;
  readonly libraryDescription?: string;
  readonly metadata?: StorageSnapshotMetadataInput;
}

const BLANK_STORAGE_PATH_MESSAGE =
  "A non-empty CLI storage file path must be provided by the caller.";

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
  const pathValidation = validateCliStoragePath<CommandLibraryStorageSnapshot>(
    input.storagePath,
    "load",
  );
  if (pathValidation !== undefined) {
    return pathValidation;
  }

  const context = createCliStorageContext(input);

  return context.commandLibraryStorage.loadSnapshot();
}

export async function saveCliCommandLibrary(
  input: SaveCliCommandLibraryInput,
): Promise<StorageResult<CommandLibraryStorageSnapshot>> {
  const pathValidation = validateCliStoragePath<CommandLibraryStorageSnapshot>(
    input.storagePath,
    "save",
  );
  if (pathValidation !== undefined) {
    return pathValidation;
  }

  const context = createCliStorageContext(input);

  return context.commandLibraryStorage.saveSnapshot(input.snapshot);
}

export async function initializeCliCommandLibrary(
  input: InitializeCliCommandLibraryInput,
): Promise<StorageResult<CommandLibraryStorageSnapshot>> {
  const pathValidation = validateCliStoragePath<CommandLibraryStorageSnapshot>(
    input.storagePath,
    "availability",
  );
  if (pathValidation !== undefined) {
    return pathValidation;
  }

  const context = createCliStorageContext(input);
  const availability = await context.commandLibraryStorage.checkAvailability();

  if (!availability.ok) {
    return storageFailure(availability.error, availability.warnings);
  }

  if (availability.value.state !== "not-initialized") {
    return storageFailure(
      createStorageError({
        code:
          availability.value.state === "available"
            ? "storage.conflict"
            : "storage.unavailable",
        message:
          availability.value.state === "available"
            ? "Storage path already contains an initialized command library."
            : "Storage path is not available for initialization.",
        operation: "save",
        recoverable: true,
      }),
      availability.warnings,
    );
  }

  return context.commandLibraryStorage.saveSnapshot(
    createEmptyCliCommandLibrarySnapshot(),
  );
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

function validateCliStoragePath<TValue>(
  storagePath: string,
  operation: StorageOperationKind,
): StorageResult<TValue> | undefined {
  if (storagePath.trim().length > 0) {
    return undefined;
  }

  return storageFailure(
    createStorageError({
      code: "storage.operation.failed",
      message: BLANK_STORAGE_PATH_MESSAGE,
      operation,
      recoverable: true,
    }),
  );
}
