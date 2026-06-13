import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import {
  validateEnvironmentMetadata,
  validateEnvironmentSource,
} from "./environment.ts";
import { validateSafetyMetadata } from "./safety.ts";
import { validateTag } from "./tag.ts";
import {
  analyzeCommandTemplatePlaceholders,
  isValidVariableName,
  validateVariableDefinition,
} from "./variable.ts";
import { isValidOptionId, validateOptionDefinition } from "./option.ts";
import { validateWorkspaceAssociation } from "./workspace.ts";
import {
  fieldPath,
  indexPath,
  isRecord,
  requireArrayField,
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
} from "./utils.ts";

export function validateCommandRecord(
  command: unknown,
  path = "$",
  options: CommandRecordValidationOptions = {},
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const validateCliManagedVariables = options.validateCliManagedVariables ?? true;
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
  const variableDefinitions = new Map<string, number>();
  const variableRecords: {
    readonly name: string;
    readonly path: string;
    readonly record: Readonly<Record<string, unknown>>;
  }[] = [];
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
      issues.push(
        ...validateVariableDefinition(variable, variablePath, {
          requireExplicitType: validateCliManagedVariables,
          enforceSensitiveLiteralDefault: validateCliManagedVariables,
        }).issues,
      );
      if (
        isRecord(variable) &&
        typeof variable["name"] === "string" &&
        isValidVariableName(variable["name"])
      ) {
        const variableName = variable["name"];
        variableNames.add(variableName);

        if (!validateCliManagedVariables) {
          return;
        }

        if (variable["type"] !== "text") {
          return;
        }

        const firstIndex = variableDefinitions.get(variableName);
        if (firstIndex === undefined) {
          variableDefinitions.set(variableName, index);
          variableRecords.push({
            name: variableName,
            path: variablePath,
            record: variable,
          });
        } else {
          issues.push(
            createValidationIssue({
              code: "command.variable.name.duplicate",
              path: fieldPath(variablePath, "name"),
              category: "variable",
              affectedKind: "variable",
              affectedId: variableName,
              blocks: ["add-edit", "prompt-planning", "redacted-preview"],
              safeToLog: false,
              message:
                "Variable names must be unique within a command. Duplicate variable first appeared at an earlier index.",
            }),
          );
        }
      }
    });
  }

  if (validateCliManagedVariables) {
    issues.push(
      ...validateCommandTemplateVariableConsistency({
        commandTemplate: record["commandTemplate"],
        path,
        variableDefinitions,
        variableRecords,
      }),
    );
  }

  const commandOptions = record["options"];
  if (commandOptions !== undefined) {
    issues.push(
      ...validateCommandOptions(commandOptions, fieldPath(path, "options")),
    );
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

export interface CommandRecordValidationOptions {
  readonly validateCliManagedVariables?: boolean;
}

function validateCommandOptions(
  options: unknown,
  path: string,
): readonly ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!Array.isArray(options)) {
    issues.push(
      createValidationIssue({
        code: "command.options.type",
        path,
        category: "option",
        affectedKind: "option",
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        message: "Command options must be an array when present.",
      }),
    );
    return issues;
  }

  const optionIds = new Map<string, number>();

  options.forEach((option, index) => {
    const optionPath = indexPath(path, index);
    issues.push(...validateOptionDefinition(option, optionPath).issues);

    if (
      !isRecord(option) ||
      typeof option["id"] !== "string" ||
      !isValidOptionId(option["id"])
    ) {
      return;
    }

    const optionId = option["id"];
    const firstIndex = optionIds.get(optionId);
    if (firstIndex === undefined) {
      optionIds.set(optionId, index);
      return;
    }

    issues.push(
      createValidationIssue({
        code: "command.option.id.duplicate",
        path: fieldPath(optionPath, "id"),
        category: "option",
        affectedKind: "option",
        affectedId: optionId,
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        safeToLog: false,
        message:
          "Option ids must be unique within a command. Duplicate option first appeared at an earlier index.",
      }),
    );
  });

  return issues;
}

function validateCommandTemplateVariableConsistency(input: {
  readonly commandTemplate: unknown;
  readonly path: string;
  readonly variableDefinitions: ReadonlyMap<string, number>;
  readonly variableRecords: readonly {
    readonly name: string;
    readonly path: string;
    readonly record: Readonly<Record<string, unknown>>;
  }[];
}): readonly ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const templatePath = fieldPath(input.path, "commandTemplate");
  const analysis = analyzeCommandTemplatePlaceholders(
    input.commandTemplate,
    templatePath,
  );
  const referencedNames = new Set(analysis.references.map((entry) => entry.name));

  issues.push(...analysis.issues);

  analysis.references.forEach((reference) => {
    if (!input.variableDefinitions.has(reference.name)) {
      issues.push(
        createValidationIssue({
          code: "command.template.variable.undefined",
          path: templatePath,
          category: "variable",
          affectedKind: "variable",
          affectedId: reference.name,
          occurrenceCount: reference.occurrenceCount,
          firstOccurrenceOrder: reference.firstOccurrenceOrder,
          blocks: ["add-edit", "prompt-planning", "redacted-preview"],
          safeToLog: false,
          message:
            "Command template references a variable that is not defined by the command.",
        }),
      );
    }
  });

  input.variableRecords.forEach((entry) => {
    if (!referencedNames.has(entry.name)) {
      issues.push(
        createValidationIssue({
          code: "command.variable.unused",
          path: fieldPath(entry.path, "name"),
          category: "variable",
          affectedKind: "variable",
          affectedId: entry.name,
          blocks: ["add-edit", "prompt-planning", "redacted-preview"],
          safeToLog: false,
          message:
            "Command variable is defined but not referenced by the command template.",
        }),
      );
      return;
    }

    validateReferencedPromptRequirement(entry, issues);
  });

  return issues;
}

function validateReferencedPromptRequirement(
  entry: {
    readonly name: string;
    readonly path: string;
    readonly record: Readonly<Record<string, unknown>>;
  },
  issues: ValidationIssue[],
): void {
  if (!isRecord(entry.record["prompt"])) {
    return;
  }

  const promptKind = entry.record["prompt"]["kind"];
  if (promptKind !== "not-needed") {
    return;
  }

  const sensitivityKind = isRecord(entry.record["sensitivity"])
    ? entry.record["sensitivity"]["kind"]
    : undefined;
  const defaultValue = entry.record["defaultValue"];
  const hasValidSecretReferenceDefault =
    sensitivityKind === "sensitive" &&
    isValidSecretReferenceDefaultShape(defaultValue);

  if (sensitivityKind === "sensitive" && !hasValidSecretReferenceDefault) {
    issues.push(
      createValidationIssue({
        code: "command.variable.prompt.not_needed.sensitive",
        path: fieldPath(entry.path, "prompt"),
        category: "promptRequirement",
        affectedKind: "variable",
        affectedId: entry.name,
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        safeToLog: false,
        message:
          "Referenced sensitive variables cannot be not-needed without an approved future secret source.",
      }),
    );
  }

  const hasLiteralDefault =
    sensitivityKind !== "sensitive" &&
    isRecord(defaultValue) &&
    defaultValue["kind"] === "literal" &&
    typeof defaultValue["value"] === "string";
  if (!hasLiteralDefault && !hasValidSecretReferenceDefault) {
    issues.push(
      createValidationIssue({
        code: "command.variable.prompt.not_needed.default_missing",
        path: fieldPath(entry.path, "defaultValue"),
        category: "promptRequirement",
        affectedKind: "variable",
        affectedId: entry.name,
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        safeToLog: false,
        message:
          "Referenced not-needed variables require a valid explicit default in the current model.",
      }),
    );
  }
}

function isValidSecretReferenceDefaultShape(value: unknown): boolean {
  if (!isRecord(value) || value["kind"] !== "secret-reference") {
    return false;
  }

  const allowedFields = new Set(["kind", "secretId", "alias", "vaultId", "scope"]);
  if (Object.keys(value).some((field) => !allowedFields.has(field))) {
    return false;
  }

  return (
    typeof value["secretId"] === "string" &&
    /^secret:[a-z0-9_-]+(?::[a-z0-9_-]+)*$/u.test(value["secretId"]) &&
    optionalSafeSecretReferenceMetadata(value["alias"]) &&
    optionalSafeSecretReferenceMetadata(value["scope"]) &&
    (value["vaultId"] === undefined ||
      (typeof value["vaultId"] === "string" &&
        /^vault:[a-z0-9_-]+(?::[a-z0-9_-]+)*$/u.test(value["vaultId"])))
  );
}

function optionalSafeSecretReferenceMetadata(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }

  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= 200 &&
    !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value)
  );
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
