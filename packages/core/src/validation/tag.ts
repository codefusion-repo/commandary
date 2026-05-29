import { validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import {
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
} from "./utils.ts";

export function validateTag(tag: unknown, path = "$"): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(tag, path, "tag.type", "Tag", issues);

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  requireNonEmptyStringField(record, "id", path, "tag", "Tag id", issues);
  requireNonEmptyStringField(record, "label", path, "tag", "Tag label", issues);
  validateOptionalStringField(
    record,
    "description",
    path,
    "tag",
    "Tag description",
    issues,
  );

  return validationResultFromIssues(issues);
}
