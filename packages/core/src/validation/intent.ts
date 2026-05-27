import { createValidationIssue, validationResultFromIssues } from "./result.js";
import type { ValidationIssue, ValidationResult } from "./result.js";
import { validateEnvironmentSource } from "./environment.js";
import {
  fieldPath,
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalBooleanField,
  validateOptionalStringField,
} from "./utils.js";

export function validateCopyIntent(
  intent: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    intent,
    path,
    "copy_intent.type",
    "Copy intent",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  if (record["kind"] !== "copy") {
    issues.push(
      createValidationIssue({
        code: "copy_intent.kind.unsupported",
        path: fieldPath(path, "kind"),
        message: "Copy intent kind must be copy.",
      }),
    );
  }

  requireNonEmptyStringField(
    record,
    "commandId",
    path,
    "copy_intent",
    "Copy intent command id",
    issues,
  );

  if (record["environmentSource"] !== undefined) {
    issues.push(
      ...validateEnvironmentSource(
        record["environmentSource"],
        fieldPath(path, "environmentSource"),
      ).issues,
    );
  }

  validateOptionalBooleanField(
    record,
    "materializeSensitiveValues",
    path,
    "copy_intent",
    "Copy intent sensitive value materialization marker",
    issues,
  );

  return validationResultFromIssues(issues);
}

export function validateRunIntent(intent: unknown, path = "$"): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    intent,
    path,
    "run_intent.type",
    "Run intent",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  if (record["kind"] !== "run") {
    issues.push(
      createValidationIssue({
        code: "run_intent.kind.unsupported",
        path: fieldPath(path, "kind"),
        message: "Run intent kind must be run.",
      }),
    );
  }

  requireNonEmptyStringField(
    record,
    "commandId",
    path,
    "run_intent",
    "Run intent command id",
    issues,
  );
  if (record["workspaceId"] !== undefined) {
    requireNonEmptyStringField(
      record,
      "workspaceId",
      path,
      "run_intent",
      "Run intent workspace id",
      issues,
    );
  }
  if (record["environmentSource"] !== undefined) {
    issues.push(
      ...validateEnvironmentSource(
        record["environmentSource"],
        fieldPath(path, "environmentSource"),
      ).issues,
    );
  }
  if (record["executionContext"] !== undefined) {
    issues.push(
      ...validateRunExecutionContext(
        record["executionContext"],
        fieldPath(path, "executionContext"),
      ).issues,
    );
  }

  return validationResultFromIssues(issues);
}

export function validateCommandActionIntent(
  intent: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    intent,
    path,
    "command_action_intent.type",
    "Command action intent",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  if (record["kind"] === "copy") {
    return validateCopyIntent(intent, path);
  }

  if (record["kind"] === "run") {
    return validateRunIntent(intent, path);
  }

  issues.push(
    createValidationIssue({
      code: "command_action_intent.kind.unsupported",
      path: fieldPath(path, "kind"),
      message: "Command action intent kind must be copy or run.",
    }),
  );

  return validationResultFromIssues(issues);
}

export function validateRunExecutionContext(
  executionContext: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    executionContext,
    path,
    "run_execution_context.type",
    "Run execution context",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  validateOptionalStringField(
    record,
    "shell",
    path,
    "run_execution_context",
    "Run execution shell",
    issues,
  );
  validateOptionalStringField(
    record,
    "workingDirectory",
    path,
    "run_execution_context",
    "Run execution working directory",
    issues,
  );

  return validationResultFromIssues(issues);
}
