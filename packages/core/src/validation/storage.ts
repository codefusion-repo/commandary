import { validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import {
  requireRecord,
  validateOptionalStringField,
  validateSupportedStringField,
} from "./utils.ts";

const LOCAL_STORAGE_KINDS = ["local-storage-reference"] as const;
const LOCAL_STORAGE_OWNERSHIPS = ["local-user-owned"] as const;

export function validateLocalStorageReference(
  localStorage: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    localStorage,
    path,
    "local_storage.type",
    "Local storage reference",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  validateSupportedStringField(
    record,
    "kind",
    path,
    "local_storage.kind.unsupported",
    "Local storage reference kind",
    LOCAL_STORAGE_KINDS,
    issues,
  );
  validateSupportedStringField(
    record,
    "ownership",
    path,
    "local_storage.ownership.unsupported",
    "Local storage ownership",
    LOCAL_STORAGE_OWNERSHIPS,
    issues,
  );
  validateOptionalStringField(
    record,
    "label",
    path,
    "local_storage",
    "Local storage label",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "local_storage",
    "Local storage description",
    issues,
  );

  return validationResultFromIssues(issues);
}
