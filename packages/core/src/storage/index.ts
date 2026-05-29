export {
  createStorageError,
  createStorageWarning,
  storageFailure,
  storageSuccess,
} from "./result.ts";
export type {
  FailedStorageResult,
  StorageError,
  StorageErrorCode,
  StorageErrorInput,
  StorageOperationKind,
  StorageResult,
  StorageWarning,
  StorageWarningInput,
  SuccessfulStorageResult,
} from "./result.ts";

export {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  defaultStorageSensitiveDataPolicy,
  defineCommandLibraryStorageSnapshot,
  defineStorageSnapshotMetadata,
  defineStorageSnapshotMigrationMetadata,
} from "./snapshot.ts";
export type {
  AppliedStorageMigrationMetadata,
  CommandLibraryStorageEnvelope,
  CommandLibraryStorageSnapshot,
  CommandLibraryStorageSnapshotInput,
  StorageSchemaVersion,
  StorageSensitiveDataPolicy,
  StorageSnapshotMetadata,
  StorageSnapshotMetadataInput,
  StorageSnapshotMigrationMetadata,
  StorageSnapshotMigrationMetadataInput,
  StorageSnapshotTimestamp,
} from "./snapshot.ts";

export type {
  CommandLibraryStorageAdapter,
  StorageAvailability,
  StorageAvailabilityState,
} from "./adapter.ts";

export {
  createStorageMigrationError,
  createStorageMigrationWarning,
  defaultStorageMigrationRecoveryMetadata,
  storageMigrationFailure,
  storageMigrationSuccess,
} from "./migration.ts";
export type {
  FailedStorageMigrationResult,
  StorageMigrationDefinition,
  StorageMigrationDestructiveBehavior,
  StorageMigrationError,
  StorageMigrationErrorCode,
  StorageMigrationErrorInput,
  StorageMigrationId,
  StorageMigrationInput,
  StorageMigrationRecoveryMetadata,
  StorageMigrationResult,
  StorageMigrationSuccessInput,
  StorageMigrationWarning,
  StorageMigrationWarningInput,
  SuccessfulStorageMigrationResult,
} from "./migration.ts";
