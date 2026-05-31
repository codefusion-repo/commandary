import type {
  EnvironmentIssue,
  EnvironmentSourceKind,
} from "../domain/environment.ts";
import { normalizeEnvironmentMetadata } from "../domain/environment.ts";
import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import {
  fieldPath,
  requireRecord,
  validateOptionalStringField,
  validateSupportedStringField,
} from "./utils.ts";

const ENVIRONMENT_SOURCE_KINDS = [
  "unspecified",
  "user-provided",
  "local-environment",
  "environment-file",
  "custom",
] as const satisfies readonly EnvironmentSourceKind[];

export function validateEnvironmentMetadata(
  environment: unknown,
  path = "$",
): ValidationResult {
  return validationResultFromIssues(
    normalizeEnvironmentMetadata(environment).issues.map((issue) =>
      environmentValidationIssue(issue, path),
    ),
  );
}

export function validateEnvironmentSource(
  environmentSource: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    environmentSource,
    path,
    "environment_source.type",
    "Environment source",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  validateSupportedStringField(
    record,
    "kind",
    path,
    "environment_source.kind.unsupported",
    "Environment source kind",
    ENVIRONMENT_SOURCE_KINDS,
    issues,
  );
  validateOptionalStringField(
    record,
    "label",
    path,
    "environment_source",
    "Environment source label",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "environment_source",
    "Environment source description",
    issues,
  );

  return validationResultFromIssues(issues);
}

function environmentValidationIssue(
  issue: EnvironmentIssue,
  path: string,
): ValidationIssue {
  return createValidationIssue({
    code: issue.code,
    path: issue.field === undefined ? path : fieldPath(path, issue.field),
    message: issue.message,
  });
}
