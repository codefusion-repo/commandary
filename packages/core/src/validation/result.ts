export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  readonly code: string;
  readonly path: string;
  readonly message: string;
  readonly severity: ValidationSeverity;
}

export interface ValidationIssueInput {
  readonly code: string;
  readonly path: string;
  readonly message: string;
  readonly severity?: ValidationSeverity;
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
