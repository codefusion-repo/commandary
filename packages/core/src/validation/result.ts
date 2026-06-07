export type ValidationSeverity = "error" | "warning";

export type ValidationIssueCategory =
  | "validation"
  | "placeholder"
  | "variable"
  | "default"
  | "option"
  | "promptRequirement"
  | "dynamicSource"
  | "safeOutput"
  | "command"
  | "workspace"
  | "tag"
  | "environment"
  | "safety"
  | "intent"
  | "storage"
  | "importExport";

export type ValidationAffectedKind =
  | "command"
  | "placeholder"
  | "variable"
  | "default"
  | "option"
  | "choice"
  | "dynamicSource"
  | "validation";

export type ValidationBlockingScope =
  | "add-edit"
  | "prompt-planning"
  | "redacted-preview"
  | "dynamic-discovery";

export interface ValidationIssue {
  readonly code: string;
  readonly path: string;
  readonly message: string;
  readonly severity: ValidationSeverity;
  readonly category?: ValidationIssueCategory;
  readonly affectedKind?: ValidationAffectedKind;
  readonly affectedId?: string;
  readonly occurrenceCount?: number;
  readonly firstOccurrenceOrder?: number;
  readonly blocks?: readonly ValidationBlockingScope[];
  readonly safeToLog?: boolean;
}

export interface ValidationIssueInput {
  readonly code: string;
  readonly path: string;
  readonly message: string;
  readonly severity?: ValidationSeverity;
  readonly category?: ValidationIssueCategory;
  readonly affectedKind?: ValidationAffectedKind | undefined;
  readonly affectedId?: string | undefined;
  readonly occurrenceCount?: number | undefined;
  readonly firstOccurrenceOrder?: number | undefined;
  readonly blocks?: readonly ValidationBlockingScope[];
  readonly safeToLog?: boolean;
}

export interface ValidValidationResult {
  readonly valid: true;
  readonly issues: readonly ValidationIssue[];
}

export interface InvalidValidationResult {
  readonly valid: false;
  readonly issues: readonly ValidationIssue[];
}

export type ValidationResult =
  | ValidValidationResult
  | InvalidValidationResult;

const EMPTY_VALIDATION_ISSUES: readonly ValidationIssue[] = Object.freeze([]);

const VALIDATION_SUCCESS: ValidValidationResult = Object.freeze({
  valid: true,
  issues: EMPTY_VALIDATION_ISSUES,
});

export function createValidationIssue(
  input: ValidationIssueInput,
): ValidationIssue {
  return Object.freeze({
    code: input.code,
    path: input.path,
    message: input.message,
    severity: input.severity ?? "error",
    category: input.category ?? "validation",
    ...(input.affectedKind === undefined
      ? {}
      : { affectedKind: input.affectedKind }),
    ...(input.affectedId === undefined ? {} : { affectedId: input.affectedId }),
    ...(input.occurrenceCount === undefined
      ? {}
      : { occurrenceCount: input.occurrenceCount }),
    ...(input.firstOccurrenceOrder === undefined
      ? {}
      : { firstOccurrenceOrder: input.firstOccurrenceOrder }),
    blocks: Object.freeze([...(input.blocks ?? [])]),
    safeToLog: input.safeToLog ?? true,
  });
}

export function validValidationResult(): ValidValidationResult {
  return VALIDATION_SUCCESS;
}

export function validationResultFromIssues(
  issues: readonly ValidationIssueInput[],
): ValidationResult {
  if (issues.length === 0) {
    return validValidationResult();
  }

  const frozenIssues = Object.freeze(
    issues.map((issue) => createValidationIssue(issue)),
  );

  return Object.freeze({
    valid: false,
    issues: frozenIssues,
  });
}

export function mergeValidationResults(
  results: readonly ValidationResult[],
): ValidationResult {
  return validationResultFromIssues(
    results.flatMap((result) => result.issues),
  );
}
