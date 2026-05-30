import {
  normalizeWorkspace,
  normalizeWorkspaceAssociation,
} from "../domain/workspace.ts";
import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import type { WorkspaceIssue } from "../domain/workspace.ts";
import { fieldPath } from "./utils.ts";

export function validateWorkspace(
  workspace: unknown,
  path = "$",
): ValidationResult {
  return validationResultFromIssues(
    normalizeWorkspace(workspace).issues.map((issue) =>
      workspaceValidationIssue(issue, path),
    ),
  );
}

export function validateWorkspaceAssociation(
  workspace: unknown,
  path = "$",
): ValidationResult {
  return validationResultFromIssues(
    normalizeWorkspaceAssociation(workspace).issues.map((issue) =>
      workspaceValidationIssue(issue, path),
    ),
  );
}

function workspaceValidationIssue(
  issue: WorkspaceIssue,
  path: string,
): ValidationIssue {
  return createValidationIssue({
    code: issue.code,
    path: issue.field === undefined ? path : fieldPath(path, issue.field),
    message: issue.message,
  });
}
