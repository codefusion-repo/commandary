import type {
  EnvironmentIssue,
  EnvironmentSourceIssue,
} from "../domain/environment.ts";
import {
  normalizeEnvironmentMetadata,
  normalizeEnvironmentSource,
} from "../domain/environment.ts";
import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import { fieldPath } from "./utils.ts";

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
  return validationResultFromIssues(
    normalizeEnvironmentSource(environmentSource).issues.map((issue) =>
      environmentSourceValidationIssue(issue, path),
    ),
  );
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

function environmentSourceValidationIssue(
  issue: EnvironmentSourceIssue,
  path: string,
): ValidationIssue {
  return createValidationIssue({
    code: issue.code,
    path: issue.field === undefined ? path : fieldPath(path, issue.field),
    message: issue.message,
  });
}
