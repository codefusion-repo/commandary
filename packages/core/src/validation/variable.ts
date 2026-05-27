import { createValidationIssue, validationResultFromIssues } from "./result.js";
import type { ValidationIssue, ValidationResult } from "./result.js";
import type { VariableName } from "../domain/variable.js";
import {
  fieldPath,
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
} from "./utils.js";

const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/u;

export function isValidVariableName(value: string): value is VariableName {
  return VARIABLE_NAME_PATTERN.test(value);
}

export function validateVariableDefinition(
  variable: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    variable,
    path,
    "variable.type",
    "Variable definition",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  const variableName = requireNonEmptyStringField(
    record,
    "name",
    path,
    "variable",
    "Variable name",
    issues,
  );

  if (
    variableName !== undefined &&
    !isValidVariableName(variableName)
  ) {
    issues.push(
      createValidationIssue({
        code: "variable.name.format",
        path: fieldPath(path, "name"),
        message: [
          "Variable name must start with a letter or underscore",
          "and contain only letters, numbers, and underscores.",
        ].join(" "),
      }),
    );
  }

  validateOptionalStringField(
    record,
    "description",
    path,
    "variable",
    "Variable description",
    issues,
  );
  issues.push(
    ...validateVariableDefault(
      record["defaultValue"],
      fieldPath(path, "defaultValue"),
    ).issues,
  );
  issues.push(
    ...validateVariableSensitivity(
      record["sensitivity"],
      fieldPath(path, "sensitivity"),
    ).issues,
  );
  issues.push(
    ...validateVariablePrompt(
      record["prompt"],
      fieldPath(path, "prompt"),
    ).issues,
  );

  return validationResultFromIssues(issues);
}

export function validateVariableDefault(
  defaultValue: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    defaultValue,
    path,
    "variable_default.type",
    "Variable default marker",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  const kind = record["kind"];

  if (kind === "not-provided") {
    return validationResultFromIssues(issues);
  }

  if (kind === "literal") {
    const value = record["value"];
    if (typeof value !== "string") {
      issues.push(
        createValidationIssue({
          code: "variable_default.value.type",
          path: fieldPath(path, "value"),
          message: "Literal variable default value must be a string.",
        }),
      );
    }
    return validationResultFromIssues(issues);
  }

  issues.push(
    createValidationIssue({
      code: "variable_default.kind.unsupported",
      path: fieldPath(path, "kind"),
      message: "Variable default marker kind must be not-provided or literal.",
    }),
  );

  return validationResultFromIssues(issues);
}

export function validateVariableSensitivity(
  sensitivity: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    sensitivity,
    path,
    "variable_sensitivity.type",
    "Variable sensitivity marker",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  const kind = record["kind"];

  if (kind !== "not-sensitive" && kind !== "sensitive") {
    issues.push(
      createValidationIssue({
        code: "variable_sensitivity.kind.unsupported",
        path: fieldPath(path, "kind"),
        message:
          "Variable sensitivity marker kind must be not-sensitive or sensitive.",
      }),
    );
  }

  validateOptionalStringField(
    record,
    "label",
    path,
    "variable_sensitivity",
    "Variable sensitivity label",
    issues,
  );

  return validationResultFromIssues(issues);
}

export function validateVariablePrompt(
  prompt: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    prompt,
    path,
    "variable_prompt.type",
    "Variable prompt requirement",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  const kind = record["kind"];

  if (kind !== "not-needed" && kind !== "prompt-needed") {
    issues.push(
      createValidationIssue({
        code: "variable_prompt.kind.unsupported",
        path: fieldPath(path, "kind"),
        message:
          "Variable prompt requirement kind must be not-needed or prompt-needed.",
      }),
    );
  }

  validateOptionalStringField(
    record,
    "label",
    path,
    "variable_prompt",
    "Variable prompt label",
    issues,
  );

  return validationResultFromIssues(issues);
}
