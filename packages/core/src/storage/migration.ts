import type { ValidationIssue } from "../validation/result.js";
import type {
  CommandLibraryStorageSnapshot,
  StorageSchemaVersion,
} from "./snapshot.js";

export type StorageMigrationId = string;

export type StorageMigrationDestructiveBehavior =
  | "none"
  | "requires-explicit-approval";

export type StorageMigrationErrorCode =
  | "storage_migration.version_mismatch"
  | "storage_migration.snapshot_invalid"
  | "storage_migration.destructive_approval_required"
  | "storage_migration.failed";

export interface StorageMigrationWarning {
  readonly code: string;
  readonly message: string;
  readonly migrationId?: StorageMigrationId;
}

export interface StorageMigrationWarningInput {
  readonly code: string;
  readonly message: string;
  readonly migrationId?: StorageMigrationId;
}

export interface StorageMigrationError {
  readonly code: StorageMigrationErrorCode;
  readonly message: string;
  readonly recoverable: boolean;
  readonly migrationId?: StorageMigrationId;
  readonly validationIssues?: readonly ValidationIssue[];
}

export interface StorageMigrationErrorInput {
  readonly code: StorageMigrationErrorCode;
  readonly message: string;
  readonly recoverable?: boolean;
  readonly migrationId?: StorageMigrationId;
  readonly validationIssues?: readonly ValidationIssue[];
}

export interface StorageMigrationRecoveryMetadata {
  readonly rollbackAvailable: boolean;
  readonly backupRecommendedBeforeApply: boolean;
  readonly description?: string;
}

export interface StorageMigrationInput {
  readonly snapshot: CommandLibraryStorageSnapshot;
  readonly dryRun?: boolean;
  readonly allowDestructiveChanges?: boolean;
}

export interface StorageMigrationDefinition {
  readonly id: StorageMigrationId;
  readonly name: string;
  readonly description: string;
  readonly sourceVersion: StorageSchemaVersion;
  readonly targetVersion: StorageSchemaVersion;
  readonly destructiveBehavior: StorageMigrationDestructiveBehavior;
  migrate(input: StorageMigrationInput): Promise<StorageMigrationResult>;
}

export interface SuccessfulStorageMigrationResult {
  readonly ok: true;
  readonly migrationId: StorageMigrationId;
  readonly sourceVersion: StorageSchemaVersion;
  readonly targetVersion: StorageSchemaVersion;
  readonly snapshot: CommandLibraryStorageSnapshot;
  readonly warnings: readonly StorageMigrationWarning[];
  readonly recovery: StorageMigrationRecoveryMetadata;
}

export interface FailedStorageMigrationResult {
  readonly ok: false;
  readonly migrationId: StorageMigrationId;
  readonly sourceVersion: StorageSchemaVersion;
  readonly targetVersion: StorageSchemaVersion;
  readonly error: StorageMigrationError;
  readonly warnings: readonly StorageMigrationWarning[];
  readonly recovery: StorageMigrationRecoveryMetadata;
}

export type StorageMigrationResult =
  | SuccessfulStorageMigrationResult
  | FailedStorageMigrationResult;

export interface StorageMigrationSuccessInput {
  readonly migrationId: StorageMigrationId;
  readonly sourceVersion: StorageSchemaVersion;
  readonly targetVersion: StorageSchemaVersion;
  readonly snapshot: CommandLibraryStorageSnapshot;
  readonly warnings?: readonly StorageMigrationWarning[];
  readonly recovery?: StorageMigrationRecoveryMetadata;
}

export interface StorageMigrationFailureInput {
  readonly migrationId: StorageMigrationId;
  readonly sourceVersion: StorageSchemaVersion;
  readonly targetVersion: StorageSchemaVersion;
  readonly error: StorageMigrationError;
  readonly warnings?: readonly StorageMigrationWarning[];
  readonly recovery?: StorageMigrationRecoveryMetadata;
}

export const defaultStorageMigrationRecoveryMetadata = {
  rollbackAvailable: false,
  backupRecommendedBeforeApply: true,
} as const satisfies StorageMigrationRecoveryMetadata;

export function createStorageMigrationWarning(
  input: StorageMigrationWarningInput,
): StorageMigrationWarning {
  return {
    code: input.code,
    message: input.message,
    ...(input.migrationId === undefined
      ? {}
      : { migrationId: input.migrationId }),
  };
}

export function createStorageMigrationError(
  input: StorageMigrationErrorInput,
): StorageMigrationError {
  return {
    code: input.code,
    message: input.message,
    recoverable: input.recoverable ?? false,
    ...(input.migrationId === undefined
      ? {}
      : { migrationId: input.migrationId }),
    ...(input.validationIssues === undefined
      ? {}
      : { validationIssues: [...input.validationIssues] }),
  };
}

export function storageMigrationSuccess(
  input: StorageMigrationSuccessInput,
): SuccessfulStorageMigrationResult {
  return {
    ok: true,
    migrationId: input.migrationId,
    sourceVersion: input.sourceVersion,
    targetVersion: input.targetVersion,
    snapshot: input.snapshot,
    warnings: [...(input.warnings ?? [])],
    recovery: input.recovery ?? defaultStorageMigrationRecoveryMetadata,
  };
}

export function storageMigrationFailure(
  input: StorageMigrationFailureInput,
): FailedStorageMigrationResult {
  return {
    ok: false,
    migrationId: input.migrationId,
    sourceVersion: input.sourceVersion,
    targetVersion: input.targetVersion,
    error: input.error,
    warnings: [...(input.warnings ?? [])],
    recovery: input.recovery ?? defaultStorageMigrationRecoveryMetadata,
  };
}
