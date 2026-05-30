import { normalizeTag } from "../domain/tag.ts";
import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type { TagIssue } from "../domain/tag.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import { fieldPath } from "./utils.ts";

export function validateTag(tag: unknown, path = "$"): ValidationResult {
  return validationResultFromIssues(
    normalizeTag(tag).issues.map((issue) => tagValidationIssue(issue, path)),
  );
}

function tagValidationIssue(issue: TagIssue, path: string): ValidationIssue {
  return createValidationIssue({
    code: issue.code,
    path: issue.field === undefined ? path : fieldPath(path, issue.field),
    message: issue.message,
  });
}
