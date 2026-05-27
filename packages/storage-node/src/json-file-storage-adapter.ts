import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  createStorageError,
  createValidationIssue,
  defaultStorageSensitiveDataPolicy,
  storageFailure,
  storageSuccess,
  validateCommandLibrary,
} from "@commandary/core";
import type {
  CommandLibraryStorageAdapter,
  CommandLibraryStorageSnapshot,
  StorageAvailability,
  StorageErrorCode,
  StorageOperationKind,
  StorageResult,
  ValidationIssue,
} from "@commandary/core";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

export interface JsonFileCommandLibraryStorageAdapterConfig {
  readonly filePath: string;
  readonly adapterId?: string;
}

interface SnapshotValidationSuccess {
  readonly ok: true;
  readonly snapshot: CommandLibraryStorageSnapshot;
}

interface SnapshotValidationFailure {
  readonly ok: false;
  readonly code: "storage.snapshot.invalid" | "storage.migration.required";
  readonly message: string;
  readonly recoverable: boolean;
  readonly validationIssues?: readonly ValidationIssue[];
}

type SnapshotValidationResult =
  | SnapshotValidationSuccess
  | SnapshotValidationFailure;

type ReadonlyRecord = Readonly<Record<string, unknown>>;

let temporaryWriteCounter = 0;

export function createJsonFileCommandLibraryStorageAdapter(
  config: JsonFileCommandLibraryStorageAdapterConfig,
): CommandLibraryStorageAdapter {
  const filePath = config.filePath;
  const adapterId = config.adapterId ?? "commandary.storage-node.json-file";

  return {
    kind: "command-library-storage-adapter",
    adapterId,
    async checkAvailability() {
      const configFailure = validateConfiguredFilePath<StorageAvailability>(
        filePath,
        "availability",
      );
      if (configFailure !== undefined) {
        return configFailure;
      }

      try {
        const rawSnapshot = await readFile(filePath, "utf8");
        const parsedSnapshot = parseJsonSnapshot(rawSnapshot);

        if (!parsedSnapshot.ok) {
          return storageFailure(
            createStorageError({
              code: "storage.snapshot.invalid",
              message: "Stored command library snapshot is not valid JSON.",
              operation: "availability",
              recoverable: true,
            }),
          );
        }

        const storageVersion = readSnapshotVersion(parsedSnapshot.value);
        if (storageVersion === undefined) {
          return storageFailure(
            createStorageError({
              code: "storage.snapshot.invalid",
              message:
                "Stored command library snapshot does not expose a valid storage version.",
              operation: "availability",
              recoverable: true,
            }),
          );
        }

        return storageSuccess({
          state: "available",
          initialized: true,
          currentStorageVersion: storageVersion,
        });
      } catch (error) {
        if (getSystemErrorCode(error) === "ENOENT") {
          return storageSuccess({
            state: "not-initialized",
            initialized: false,
          });
        }

        return fileSystemFailure("availability", error);
      }
    },
    async loadSnapshot() {
      const configFailure =
        validateConfiguredFilePath<CommandLibraryStorageSnapshot>(
          filePath,
          "load",
        );
      if (configFailure !== undefined) {
        return configFailure;
      }

      try {
        const rawSnapshot = await readFile(filePath, "utf8");
        const parsedSnapshot = parseJsonSnapshot(rawSnapshot);

        if (!parsedSnapshot.ok) {
          return storageFailure(
            createStorageError({
              code: "storage.snapshot.invalid",
              message: "Stored command library snapshot is not valid JSON.",
              operation: "load",
              recoverable: true,
            }),
          );
        }

        const validation = validateCommandLibraryStorageSnapshot(
          parsedSnapshot.value,
        );
        if (!validation.ok) {
          return snapshotValidationFailure("load", validation);
        }

        return storageSuccess(validation.snapshot);
      } catch (error) {
        return fileSystemFailure("load", error);
      }
    },
    async saveSnapshot(snapshot) {
      const configFailure =
        validateConfiguredFilePath<CommandLibraryStorageSnapshot>(
          filePath,
          "save",
        );
      if (configFailure !== undefined) {
        return configFailure;
      }

      const validation = validateCommandLibraryStorageSnapshot(snapshot);
      if (!validation.ok) {
        return snapshotValidationFailure("save", validation);
      }

      const temporaryFilePath = createTemporaryFilePath(filePath);
      let temporaryFileWritten = false;

      try {
        await mkdir(dirname(filePath), { recursive: true });
        await writeFile(temporaryFilePath, serializeSnapshot(snapshot), {
          encoding: "utf8",
          flag: "wx",
        });
        temporaryFileWritten = true;
        await rename(temporaryFilePath, filePath);

        return storageSuccess(snapshot);
      } catch (error) {
        if (temporaryFileWritten) {
          await removeTemporaryFile(temporaryFilePath);
        }

        return fileSystemFailure("save", error);
      }
    },
  };
}

function validateConfiguredFilePath<TValue>(
  filePath: string,
  operation: StorageOperationKind,
): StorageResult<TValue> | undefined {
  if (filePath.trim().length > 0) {
    return undefined;
  }

  return storageFailure(
    createStorageError({
      code: "storage.operation.failed",
      message: "A non-empty storage file path must be provided by the caller.",
      operation,
      recoverable: true,
    }),
  );
}

function serializeSnapshot(snapshot: CommandLibraryStorageSnapshot): string {
  return `${JSON.stringify(snapshot, null, 2)}\n`;
}

function parseJsonSnapshot(
  rawSnapshot: string,
): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
  try {
    const parsed: unknown = JSON.parse(rawSnapshot);
    return { ok: true, value: parsed };
  } catch {
    return { ok: false };
  }
}

function validateCommandLibraryStorageSnapshot(
  snapshot: unknown,
): SnapshotValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    snapshot,
    "$",
    "storage_snapshot.type",
    "Command library storage snapshot",
    issues,
  );

  if (record === undefined) {
    return invalidSnapshot(issues);
  }

  validateLiteralField(
    record,
    "kind",
    "command-library-storage-snapshot",
    "$",
    "storage_snapshot.kind.unsupported",
    "Storage snapshot kind",
    issues,
  );

  const storageVersion = readSnapshotVersion(record);
  if (storageVersion === undefined) {
    issues.push(
      createValidationIssue({
        code: "storage_snapshot.storageVersion.type",
        path: "$.storageVersion",
        message: "Storage snapshot version must be an integer number.",
      }),
    );
  } else if (storageVersion !== CURRENT_COMMAND_LIBRARY_STORAGE_VERSION) {
    return {
      ok: false,
      code: "storage.migration.required",
      message:
        "Stored command library snapshot uses an unsupported storage version.",
      recoverable: true,
    };
  }

  issues.push(...validateCommandLibrary(record["library"], "$.library").issues);
  validateSnapshotMetadata(record["metadata"], "$.metadata", issues);
  validateSensitiveDataPolicy(
    record["sensitiveDataPolicy"],
    "$.sensitiveDataPolicy",
    issues,
  );

  if (issues.length > 0) {
    return invalidSnapshot(issues);
  }

  return {
    ok: true,
    snapshot: snapshot as CommandLibraryStorageSnapshot,
  };
}

function validateSnapshotMetadata(
  metadata: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecord(
    metadata,
    path,
    "storage_snapshot.metadata.type",
    "Storage snapshot metadata",
    issues,
  );

  if (record === undefined) {
    return;
  }

  validateOptionalStringField(
    record,
    "createdAt",
    path,
    "storage_snapshot.metadata.createdAt.type",
    "Storage snapshot creation timestamp",
    issues,
  );
  validateOptionalStringField(
    record,
    "updatedAt",
    path,
    "storage_snapshot.metadata.updatedAt.type",
    "Storage snapshot update timestamp",
    issues,
  );
  validateSnapshotMigrationMetadata(
    record["migration"],
    `${path}.migration`,
    issues,
  );
}

function validateSnapshotMigrationMetadata(
  migration: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecord(
    migration,
    path,
    "storage_snapshot.metadata.migration.type",
    "Storage snapshot migration metadata",
    issues,
  );

  if (record === undefined) {
    return;
  }

  validateOptionalIntegerField(
    record,
    "originalVersion",
    path,
    "storage_snapshot.metadata.migration.originalVersion.type",
    "Original storage version",
    issues,
  );

  const appliedMigrations = record["appliedMigrations"];
  if (!Array.isArray(appliedMigrations)) {
    issues.push(
      createValidationIssue({
        code: "storage_snapshot.metadata.migration.appliedMigrations.type",
        path: `${path}.appliedMigrations`,
        message: "Applied storage migrations must be an array.",
      }),
    );
    return;
  }

  appliedMigrations.forEach((migrationEntry, index) => {
    validateAppliedMigrationMetadata(
      migrationEntry,
      `${path}.appliedMigrations[${index}]`,
      issues,
    );
  });
}

function validateAppliedMigrationMetadata(
  migration: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecord(
    migration,
    path,
    "storage_snapshot.metadata.migration.appliedMigration.type",
    "Applied storage migration metadata",
    issues,
  );

  if (record === undefined) {
    return;
  }

  requireNonEmptyStringField(
    record,
    "migrationId",
    path,
    "storage_snapshot.metadata.migration.appliedMigration.migrationId.type",
    "Applied storage migration id",
    issues,
  );
  requireIntegerField(
    record,
    "sourceVersion",
    path,
    "storage_snapshot.metadata.migration.appliedMigration.sourceVersion.type",
    "Applied storage migration source version",
    issues,
  );
  requireIntegerField(
    record,
    "targetVersion",
    path,
    "storage_snapshot.metadata.migration.appliedMigration.targetVersion.type",
    "Applied storage migration target version",
    issues,
  );
  validateOptionalStringField(
    record,
    "appliedAt",
    path,
    "storage_snapshot.metadata.migration.appliedMigration.appliedAt.type",
    "Applied storage migration timestamp",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "storage_snapshot.metadata.migration.appliedMigration.description.type",
    "Applied storage migration description",
    issues,
  );
}

function validateSensitiveDataPolicy(
  policy: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecord(
    policy,
    path,
    "storage_snapshot.sensitiveDataPolicy.type",
    "Storage sensitive data policy",
    issues,
  );

  if (record === undefined) {
    return;
  }

  validateLiteralField(
    record,
    "rawPromptedSensitiveRuntimeValues",
    defaultStorageSensitiveDataPolicy.rawPromptedSensitiveRuntimeValues,
    path,
    "storage_snapshot.sensitiveDataPolicy.rawPromptedSensitiveRuntimeValues.unsupported",
    "Raw prompted sensitive runtime value policy",
    issues,
  );
  validateLiteralField(
    record,
    "sensitiveMarkers",
    defaultStorageSensitiveDataPolicy.sensitiveMarkers,
    path,
    "storage_snapshot.sensitiveDataPolicy.sensitiveMarkers.unsupported",
    "Sensitive marker policy",
    issues,
  );
  validateLiteralField(
    record,
    "commandTemplates",
    defaultStorageSensitiveDataPolicy.commandTemplates,
    path,
    "storage_snapshot.sensitiveDataPolicy.commandTemplates.unsupported",
    "Command template policy",
    issues,
  );
  validateLiteralField(
    record,
    "nonSecretDefaults",
    defaultStorageSensitiveDataPolicy.nonSecretDefaults,
    path,
    "storage_snapshot.sensitiveDataPolicy.nonSecretDefaults.unsupported",
    "Non-secret default policy",
    issues,
  );
  validateLiteralField(
    record,
    "disclosure",
    defaultStorageSensitiveDataPolicy.disclosure,
    path,
    "storage_snapshot.sensitiveDataPolicy.disclosure.unsupported",
    "Storage disclosure policy",
    issues,
  );
}

function snapshotValidationFailure<TValue>(
  operation: StorageOperationKind,
  validation: SnapshotValidationFailure,
): StorageResult<TValue> {
  return storageFailure(
    createStorageError({
      code: validation.code,
      message: validation.message,
      operation,
      recoverable: validation.recoverable,
      ...(validation.validationIssues === undefined
        ? {}
        : { validationIssues: validation.validationIssues }),
    }),
  );
}

function invalidSnapshot(
  validationIssues: readonly ValidationIssue[],
): SnapshotValidationFailure {
  return {
    ok: false,
    code: "storage.snapshot.invalid",
    message:
      "Stored command library snapshot does not match the storage snapshot contract.",
    recoverable: true,
    validationIssues,
  };
}

function fileSystemFailure<TValue>(
  operation: StorageOperationKind,
  error: unknown,
): StorageResult<TValue> {
  const errorCode = getSystemErrorCode(error);

  if (operation === "load" && errorCode === "ENOENT") {
    return storageFailure(
      createStorageError({
        code: "storage.not-initialized",
        message: "Storage snapshot has not been initialized.",
        operation,
        recoverable: true,
      }),
    );
  }

  return storageFailure(
    createStorageError({
      code: mapSystemErrorCode(errorCode),
      message: "Storage file system operation failed.",
      operation,
      recoverable: true,
    }),
  );
}

function mapSystemErrorCode(errorCode: string | undefined): StorageErrorCode {
  if (errorCode === "EEXIST") {
    return "storage.conflict";
  }

  return "storage.operation.failed";
}

async function removeTemporaryFile(temporaryFilePath: string): Promise<void> {
  try {
    await rm(temporaryFilePath, { force: true });
  } catch {
    // Cleanup failure is intentionally ignored so the original storage result wins.
  }
}

function createTemporaryFilePath(filePath: string): string {
  temporaryWriteCounter += 1;
  return join(
    dirname(filePath),
    `.${basename(filePath)}.${Date.now()}.${temporaryWriteCounter}.tmp`,
  );
}

function readSnapshotVersion(snapshot: unknown): number | undefined {
  if (!isRecord(snapshot)) {
    return undefined;
  }

  const storageVersion = snapshot["storageVersion"];
  if (typeof storageVersion !== "number" || !Number.isInteger(storageVersion)) {
    return undefined;
  }

  return storageVersion;
}

function isRecord(value: unknown): value is ReadonlyRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(
  value: unknown,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): ReadonlyRecord | undefined {
  if (isRecord(value)) {
    return value;
  }

  issues.push(
    createValidationIssue({
      code,
      path,
      message: `${label} must be an object.`,
    }),
  );
  return undefined;
}

function requireNonEmptyStringField(
  record: ReadonlyRecord,
  field: string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): string | undefined {
  const value = record[field];

  if (typeof value !== "string" || value.trim().length === 0) {
    issues.push(
      createValidationIssue({
        code,
        path: `${path}.${field}`,
        message: `${label} must be a non-empty string.`,
      }),
    );
    return undefined;
  }

  return value;
}

function requireIntegerField(
  record: ReadonlyRecord,
  field: string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): number | undefined {
  const value = record[field];

  if (typeof value !== "number" || !Number.isInteger(value)) {
    issues.push(
      createValidationIssue({
        code,
        path: `${path}.${field}`,
        message: `${label} must be an integer number.`,
      }),
    );
    return undefined;
  }

  return value;
}

function validateOptionalIntegerField(
  record: ReadonlyRecord,
  field: string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): void {
  const value = record[field];

  if (value !== undefined && (typeof value !== "number" || !Number.isInteger(value))) {
    issues.push(
      createValidationIssue({
        code,
        path: `${path}.${field}`,
        message: `${label} must be an integer number when present.`,
      }),
    );
  }
}

function validateOptionalStringField(
  record: ReadonlyRecord,
  field: string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): void {
  const value = record[field];

  if (value !== undefined && typeof value !== "string") {
    issues.push(
      createValidationIssue({
        code,
        path: `${path}.${field}`,
        message: `${label} must be a string when present.`,
      }),
    );
  }
}

function validateLiteralField(
  record: ReadonlyRecord,
  field: string,
  expectedValue: string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): void {
  if (record[field] === expectedValue) {
    return;
  }

  issues.push(
    createValidationIssue({
      code,
      path: `${path}.${field}`,
      message: `${label} must be ${expectedValue}.`,
    }),
  );
}

function getSystemErrorCode(error: unknown): string | undefined {
  if (!isRecord(error)) {
    return undefined;
  }

  const code = error["code"];
  return typeof code === "string" ? code : undefined;
}
