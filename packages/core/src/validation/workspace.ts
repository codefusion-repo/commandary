import { validationResultFromIssues } from "./result.js";
import type { ValidationIssue, ValidationResult } from "./result.js";
import {
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
} from "./utils.js";

export function validateWorkspace(
  workspace: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    workspace,
    path,
    "workspace.type",
    "Workspace",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  requireNonEmptyStringField(
    record,
    "id",
    path,
    "workspace",
    "Workspace id",
    issues,
  );
  requireNonEmptyStringField(
    record,
    "name",
    path,
    "workspace",
    "Workspace name",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "workspace",
    "Workspace description",
    issues,
  );
  validateOptionalStringField(
    record,
    "context",
    path,
    "workspace",
    "Workspace context",
    issues,
  );

  return validationResultFromIssues(issues);
}

export function validateWorkspaceAssociation(
  workspace: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    workspace,
    path,
    "workspace_association.type",
    "Workspace association",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  requireNonEmptyStringField(
    record,
    "workspaceId",
    path,
    "workspace_association",
    "Workspace association id",
    issues,
  );
  validateOptionalStringField(
    record,
    "label",
    path,
    "workspace_association",
    "Workspace association label",
    issues,
  );

  return validationResultFromIssues(issues);
}
