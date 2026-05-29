import type { ValidationIssue } from "../validation/result.ts";

export type StorageOperationKind = "availability" | "load" | "save";

export type StorageErrorCode =
  | "storage.unavailable"
  | "storage.not-initialized"
  | "storage.snapshot.invalid"
  | "storage.migration.required"
  | "storage.migration.failed"
  | "storage.conflict"
  | "storage.operation.failed";

export interface StorageWarning {
  readonly code: string;
  readonly message: string;
  readonly operation?: StorageOperationKind;
}

export interface StorageWarningInput {
  readonly code: string;
  readonly message: string;
  readonly operation?: StorageOperationKind;
}

export interface StorageError {
  readonly code: StorageErrorCode;
  readonly message: string;
  readonly operation: StorageOperationKind;
  readonly recoverable: boolean;
  readonly validationIssues?: readonly ValidationIssue[];
}

export interface StorageErrorInput {
  readonly code: StorageErrorCode;
  readonly message: string;
  readonly operation: StorageOperationKind;
  readonly recoverable?: boolean;
  readonly validationIssues?: readonly ValidationIssue[];
}

export interface SuccessfulStorageResult<TValue> {
  readonly ok: true;
  readonly value: TValue;
  readonly warnings: readonly StorageWarning[];
}

export interface FailedStorageResult {
  readonly ok: false;
  readonly error: StorageError;
  readonly warnings: readonly StorageWarning[];
}

export type StorageResult<TValue> =
  | SuccessfulStorageResult<TValue>
  | FailedStorageResult;

export function createStorageWarning(
  input: StorageWarningInput,
): StorageWarning {
  return {
    code: input.code,
    message: input.message,
    ...(input.operation === undefined ? {} : { operation: input.operation }),
  };
}

export function createStorageError(input: StorageErrorInput): StorageError {
  return {
    code: input.code,
    message: input.message,
    operation: input.operation,
    recoverable: input.recoverable ?? false,
    ...(input.validationIssues === undefined
      ? {}
      : { validationIssues: [...input.validationIssues] }),
  };
}

export function storageSuccess<TValue>(
  value: TValue,
  warnings: readonly StorageWarning[] = [],
): SuccessfulStorageResult<TValue> {
  return {
    ok: true,
    value,
    warnings: [...warnings],
  };
}

export function storageFailure(
  error: StorageError,
  warnings: readonly StorageWarning[] = [],
): FailedStorageResult {
  return {
    ok: false,
    error,
    warnings: [...warnings],
  };
}
