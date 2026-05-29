import type { CommandLibrary } from "../domain/library.ts";

export type StorageSchemaVersion = number;

export const CURRENT_COMMAND_LIBRARY_STORAGE_VERSION = 1 as const;

export type StorageSnapshotTimestamp = string;

export interface AppliedStorageMigrationMetadata {
  readonly migrationId: string;
  readonly sourceVersion: StorageSchemaVersion;
  readonly targetVersion: StorageSchemaVersion;
  readonly appliedAt?: StorageSnapshotTimestamp;
  readonly description?: string;
}

export interface StorageSnapshotMigrationMetadata {
  readonly originalVersion?: StorageSchemaVersion;
  readonly appliedMigrations: readonly AppliedStorageMigrationMetadata[];
}

export interface StorageSnapshotMigrationMetadataInput {
  readonly originalVersion?: StorageSchemaVersion;
  readonly appliedMigrations?: readonly AppliedStorageMigrationMetadata[];
}

export interface StorageSnapshotMetadata {
  readonly createdAt?: StorageSnapshotTimestamp;
  readonly updatedAt?: StorageSnapshotTimestamp;
  readonly migration: StorageSnapshotMigrationMetadata;
}

export interface StorageSnapshotMetadataInput {
  readonly createdAt?: StorageSnapshotTimestamp;
  readonly updatedAt?: StorageSnapshotTimestamp;
  readonly migration?: StorageSnapshotMigrationMetadataInput;
}

export interface StorageSensitiveDataPolicy {
  readonly rawPromptedSensitiveRuntimeValues: "not-stored-by-default";
  readonly sensitiveMarkers: "stored";
  readonly commandTemplates: "stored";
  readonly nonSecretDefaults: "stored";
  readonly disclosure:
    "storage-may-expose-command-text-paths-metadata-and-defaults";
}

export interface CommandLibraryStorageSnapshot {
  readonly kind: "command-library-storage-snapshot";
  readonly storageVersion: StorageSchemaVersion;
  readonly library: CommandLibrary;
  readonly metadata: StorageSnapshotMetadata;
  readonly sensitiveDataPolicy: StorageSensitiveDataPolicy;
}

export type CommandLibraryStorageEnvelope = CommandLibraryStorageSnapshot;

export interface CommandLibraryStorageSnapshotInput {
  readonly storageVersion?: StorageSchemaVersion;
  readonly library: CommandLibrary;
  readonly metadata?: StorageSnapshotMetadataInput;
  readonly sensitiveDataPolicy?: StorageSensitiveDataPolicy;
}

export const defaultStorageSensitiveDataPolicy = {
  rawPromptedSensitiveRuntimeValues: "not-stored-by-default",
  sensitiveMarkers: "stored",
  commandTemplates: "stored",
  nonSecretDefaults: "stored",
  disclosure: "storage-may-expose-command-text-paths-metadata-and-defaults",
} as const satisfies StorageSensitiveDataPolicy;

export function defineStorageSnapshotMigrationMetadata(
  input: StorageSnapshotMigrationMetadataInput = {},
): StorageSnapshotMigrationMetadata {
  return {
    ...(input.originalVersion === undefined
      ? {}
      : { originalVersion: input.originalVersion }),
    appliedMigrations: [...(input.appliedMigrations ?? [])],
  };
}

export function defineStorageSnapshotMetadata(
  input: StorageSnapshotMetadataInput = {},
): StorageSnapshotMetadata {
  return {
    ...(input.createdAt === undefined ? {} : { createdAt: input.createdAt }),
    ...(input.updatedAt === undefined ? {} : { updatedAt: input.updatedAt }),
    migration: defineStorageSnapshotMigrationMetadata(input.migration),
  };
}

export function defineCommandLibraryStorageSnapshot(
  input: CommandLibraryStorageSnapshotInput,
): CommandLibraryStorageSnapshot {
  return {
    kind: "command-library-storage-snapshot",
    storageVersion:
      input.storageVersion ?? CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
    library: input.library,
    metadata: defineStorageSnapshotMetadata(input.metadata),
    sensitiveDataPolicy:
      input.sensitiveDataPolicy ?? defaultStorageSensitiveDataPolicy,
  };
}
