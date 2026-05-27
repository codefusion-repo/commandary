import { validationResultFromIssues } from "./result.js";
import type { ValidationIssue, ValidationResult } from "./result.js";
import {
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
} from "./utils.js";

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
