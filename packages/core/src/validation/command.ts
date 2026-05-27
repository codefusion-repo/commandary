import { createValidationIssue, validationResultFromIssues } from "./result.js";
import type { ValidationIssue, ValidationResult } from "./result.js";
import {
  validateEnvironmentMetadata,
  validateEnvironmentSource,
} from "./environment.js";
import { validateSafetyMetadata } from "./safety.js";
import { validateTag } from "./tag.js";
import { validateVariableDefinition } from "./variable.js";
import { validateWorkspaceAssociation } from "./workspace.js";
import {
  fieldPath,
  indexPath,
  isRecord,
  requireArrayField,
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
} from "./utils.js";

export function validateCommandRecord(
  command: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    command,
    path,
    "command.type",
    "Command record",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  requireNonEmptyStringField(
    record,
    "id",
    path,
    "command",
    "Command id",
    issues,
  );
  requireNonEmptyStringField(
    record,
    "title",
    path,
    "command",
    "Command title",
    issues,
  );
  requireNonEmptyStringField(
    record,
    "commandTemplate",
    path,
    "command",
    "Command template",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "command",
    "Command description",
    issues,
  );

  if (record["workspace"] !== undefined) {
    issues.push(
      ...validateWorkspaceAssociation(
        record["workspace"],
        fieldPath(path, "workspace"),
      ).issues,
    );
  }

  const tags = requireArrayField(
    record,
    "tags",
    path,
    "command",
    "Command tags",
    issues,
  );
  if (tags !== undefined) {
    tags.forEach((tag, index) => {
      issues.push(
        ...validateTag(tag, indexPath(fieldPath(path, "tags"), index)).issues,
      );
    });
  }

  if (record["environment"] !== undefined) {
    issues.push(
      ...validateEnvironmentMetadata(
        record["environment"],
        fieldPath(path, "environment"),
      ).issues,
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

  const variableNames = new Set<string>();
  const variables = requireArrayField(
    record,
    "variables",
    path,
    "command",
    "Command variables",
    issues,
  );
  if (variables !== undefined) {
    variables.forEach((variable, index) => {
      const variablePath = indexPath(fieldPath(path, "variables"), index);
      issues.push(...validateVariableDefinition(variable, variablePath).issues);
      if (isRecord(variable) && typeof variable["name"] === "string") {
        variableNames.add(variable["name"]);
      }
    });
  }

  issues.push(
    ...validateCommandSensitivityMetadata(
      record["sensitivity"],
      fieldPath(path, "sensitivity"),
      variableNames,
    ).issues,
  );
  issues.push(
    ...validateSafetyMetadata(
      record["safety"],
      fieldPath(path, "safety"),
    ).issues,
  );

  return validationResultFromIssues(issues);
}

export function validateCommandSensitivityMetadata(
  sensitivity: unknown,
  path = "$",
  definedVariableNames?: ReadonlySet<string>,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    sensitivity,
    path,
    "command_sensitivity.type",
    "Command sensitivity metadata",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  const variableNames = requireArrayField(
    record,
    "sensitiveVariableNames",
    path,
    "command_sensitivity",
    "Sensitive variable names",
    issues,
  );
  if (variableNames !== undefined) {
    variableNames.forEach((variableName, index) => {
      const variableNamePath = indexPath(
        fieldPath(path, "sensitiveVariableNames"),
        index,
      );
      if (typeof variableName !== "string" || variableName.trim().length === 0) {
        issues.push(
          createValidationIssue({
            code: "command_sensitivity.variable_name.type",
            path: variableNamePath,
            message: "Sensitive variable reference must be a non-empty string.",
          }),
        );
        return;
      }

      if (
        definedVariableNames !== undefined &&
        !definedVariableNames.has(variableName)
      ) {
        issues.push(
          createValidationIssue({
            code: "command_sensitivity.variable_name.missing",
            path: variableNamePath,
            message:
              "Sensitive variable reference must match a variable defined on the command.",
          }),
        );
      }
    });
  }

  validateOptionalStringField(
    record,
    "notes",
    path,
    "command_sensitivity",
    "Command sensitivity notes",
    issues,
  );

  return validationResultFromIssues(issues);
}
