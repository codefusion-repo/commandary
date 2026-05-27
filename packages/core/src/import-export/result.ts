import type { ValidationIssue } from "../validation/result.js";

export type ImportExportOperationKind =
  | "bundle-validation"
  | "compatibility-check"
  | "import-planning"
  | "import-apply"
  | "export-planning"
  | "export-create";

export type ImportExportIssueSeverity = "info" | "warning" | "error";

export type ImportExportIssueCategory =
  | "compatibility"
  | "validation"
  | "sensitivity"
  | "safety"
  | "storage-boundary"
  | "conflict"
  | "contract"
  | "operation";

export interface ImportExportIssue {
  readonly code: string;
  readonly message: string;
  readonly severity: ImportExportIssueSeverity;
  readonly category: ImportExportIssueCategory;
  readonly operation?: ImportExportOperationKind;
  readonly path?: string;
  readonly field?: string;
  readonly recoverable: boolean;
  readonly blocking: boolean;
  readonly validationIssues?: readonly ValidationIssue[];
}

export interface ImportExportIssueInput {
  readonly code: string;
  readonly message: string;
  readonly severity?: ImportExportIssueSeverity;
  readonly category: ImportExportIssueCategory;
  readonly operation?: ImportExportOperationKind;
  readonly path?: string;
  readonly field?: string;
  readonly recoverable?: boolean;
  readonly blocking?: boolean;
  readonly validationIssues?: readonly ValidationIssue[];
}

export interface SuccessfulImportExportResult<TValue> {
  readonly ok: true;
  readonly value: TValue;
  readonly issues: readonly ImportExportIssue[];
}

export interface FailedImportExportResult {
  readonly ok: false;
  readonly error: ImportExportIssue;
  readonly issues: readonly ImportExportIssue[];
}

export type ImportExportResult<TValue> =
  | SuccessfulImportExportResult<TValue>
  | FailedImportExportResult;

export function createImportExportIssue(
  input: ImportExportIssueInput,
): ImportExportIssue {
  const severity = input.severity ?? "error";

  return Object.freeze({
    code: input.code,
    message: input.message,
    severity,
    category: input.category,
    ...(input.operation === undefined ? {} : { operation: input.operation }),
    ...(input.path === undefined ? {} : { path: input.path }),
    ...(input.field === undefined ? {} : { field: input.field }),
    recoverable: input.recoverable ?? false,
    blocking: input.blocking ?? severity === "error",
    ...(input.validationIssues === undefined
      ? {}
      : { validationIssues: Object.freeze([...input.validationIssues]) }),
  });
}

export function isBlockingImportExportIssue(
  issue: ImportExportIssue,
): boolean {
  return issue.blocking || issue.severity === "error";
}

export function importExportSuccess<TValue>(
  value: TValue,
  issues: readonly ImportExportIssue[] = [],
): SuccessfulImportExportResult<TValue> {
  return Object.freeze({
    ok: true,
    value,
    issues: freezeImportExportIssues(issues),
  });
}

export function importExportFailure(
  error: ImportExportIssue,
  issues: readonly ImportExportIssue[] = [],
): FailedImportExportResult {
  return Object.freeze({
    ok: false,
    error: createImportExportIssue(error),
    issues: freezeImportExportIssues(issues),
  });
}

export function partitionImportExportIssues(issues: readonly ImportExportIssue[]): {
  readonly warnings: readonly ImportExportIssue[];
  readonly blockingIssues: readonly ImportExportIssue[];
} {
  return Object.freeze({
    warnings: freezeImportExportIssues(
      issues.filter((issue) => issue.severity !== "error"),
    ),
    blockingIssues: freezeImportExportIssues(
      issues.filter((issue) => isBlockingImportExportIssue(issue)),
    ),
  });
}

function freezeImportExportIssues(
  issues: readonly ImportExportIssue[],
): readonly ImportExportIssue[] {
  return Object.freeze(issues.map((issue) => createImportExportIssue(issue)));
}
