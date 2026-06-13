import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import type { VariableName } from "../domain/variable.ts";
import {
  fieldPath,
  requireNonEmptyStringField,
  requireRecord,
} from "./utils.ts";

const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/u;
const SECRET_ID_PATTERN = /^secret:[a-z0-9_-]+(?::[a-z0-9_-]+)*$/u;
const VAULT_ID_PATTERN = /^vault:[a-z0-9_-]+(?::[a-z0-9_-]+)*$/u;
const SAFE_METADATA_MAX_LENGTH = 200;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;
const SECRET_REFERENCE_ALLOWED_FIELDS = [
  "kind",
  "secretId",
  "alias",
  "vaultId",
  "scope",
] as const;
const SECRET_REFERENCE_RAW_PAYLOAD_FIELDS = new Set([
  "value",
  "rawValue",
  "secret",
  "secretValue",
  "plaintext",
  "plainText",
  "password",
  "token",
  "apiKey",
  "privateKey",
  "payload",
  "ciphertext",
  "encryptedValue",
  "nonce",
  "iv",
  "authTag",
  "salt",
  "kdf",
  "materializedValue",
  "materializedCommandText",
  "env",
  "environmentValue",
  "shell",
  "clipboard",
  "storageJson",
]);

export interface CommandTemplateVariableReference {
  readonly name: VariableName;
  readonly occurrenceCount: number;
  readonly firstOccurrenceOrder: number;
}

export interface CommandTemplatePlaceholderValidationResult {
  readonly references: readonly CommandTemplateVariableReference[];
  readonly escapedLiteralCount: number;
  readonly issues: readonly ValidationIssue[];
}

export interface VariableDefinitionValidationOptions {
  readonly requireExplicitType?: boolean;
  readonly enforceSensitiveLiteralDefault?: boolean;
}

export function isValidVariableName(value: string): value is VariableName {
  return VARIABLE_NAME_PATTERN.test(value);
}

export function validateVariableDefinition(
  variable: unknown,
  path = "$",
  options: VariableDefinitionValidationOptions = {},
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
        category: "variable",
        affectedKind: "variable",
        affectedId: variableName,
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        safeToLog: false,
        message: [
          "Variable name must start with a letter or underscore",
          "and contain only letters, numbers, and underscores.",
        ].join(" "),
      }),
    );
  }

  validateVariableType(
    record["type"],
    fieldPath(path, "type"),
    issues,
    options.requireExplicitType ?? true,
    variableName,
  );
  validateOptionalSafeMetadataField(
    record,
    "label",
    path,
    "variable",
    "Variable label",
    issues,
  );
  validateOptionalSafeMetadataField(
    record,
    "description",
    path,
    "variable",
    "Variable description",
    issues,
  );

  const sensitivity = readVariableSensitivityKind(record["sensitivity"]);
  const variableType = record["type"];
  issues.push(
    ...validateVariableDefault(
      record["defaultValue"],
      fieldPath(path, "defaultValue"),
      {
        sensitivity,
        variableType,
        variableName,
        enforceSensitiveLiteralDefault:
          options.enforceSensitiveLiteralDefault ?? true,
      },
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
  context: {
    readonly sensitivity?: "not-sensitive" | "sensitive" | undefined;
    readonly variableType?: unknown;
    readonly variableName?: string | undefined;
    readonly enforceSensitiveLiteralDefault?: boolean;
  } = {},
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
    if (context.variableType !== undefined && context.variableType !== "text") {
      issues.push(
        createValidationIssue({
          code: "variable_default.variable_type.unsupported",
          path,
          category: "default",
          affectedKind: "default",
          affectedId: context.variableName,
          blocks: ["add-edit", "prompt-planning", "redacted-preview"],
          safeToLog: false,
          message: "Literal variable defaults are supported only for text variables.",
        }),
      );
    }

    if (
      context.sensitivity === "sensitive" &&
      (context.enforceSensitiveLiteralDefault ?? true)
    ) {
      issues.push(
        createValidationIssue({
          code: "variable_default.sensitive_literal.unsupported",
          path,
          category: "default",
          affectedKind: "variable",
          affectedId: context.variableName,
          blocks: ["add-edit", "prompt-planning", "redacted-preview"],
          safeToLog: false,
          message:
            "Sensitive variables must not use raw literal defaults in the current model.",
        }),
      );
    }

    const value = record["value"];
    if (typeof value !== "string") {
      issues.push(
        createValidationIssue({
          code: "variable_default.value.type",
          path: fieldPath(path, "value"),
          category: "default",
          affectedKind: "default",
          affectedId: context.variableName,
          blocks: ["add-edit", "prompt-planning", "redacted-preview"],
          safeToLog: false,
          message: "Literal variable default value must be a string.",
        }),
      );
    }
    return validationResultFromIssues(issues);
  }

  if (kind === "secret-reference") {
    issues.push(
      ...validateSecretReferenceDefault(record, path, context).issues,
    );
    return validationResultFromIssues(issues);
  }

  issues.push(
    createValidationIssue({
      code: "variable_default.kind.unsupported",
      path: fieldPath(path, "kind"),
      category: "default",
      affectedKind: "default",
      affectedId: context.variableName,
      blocks: ["add-edit", "prompt-planning", "redacted-preview"],
      safeToLog: false,
      message:
        "Variable default marker kind must be not-provided, literal, or secret-reference.",
    }),
  );

  return validationResultFromIssues(issues);
}

function validateSecretReferenceDefault(
  record: Readonly<Record<string, unknown>>,
  path: string,
  context: {
    readonly sensitivity?: "not-sensitive" | "sensitive" | undefined;
    readonly variableType?: unknown;
    readonly variableName?: string | undefined;
  },
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (context.variableType !== undefined && context.variableType !== "text") {
    issues.push(
      createSecretReferenceIssue({
        code: "variable_default.secret_reference.variable_type.unsupported",
        path,
        affectedId: context.variableName,
        message:
          "Secret-reference variable defaults are supported only for text variables.",
      }),
    );
  }

  if (context.sensitivity !== "sensitive") {
    issues.push(
      createSecretReferenceIssue({
        code: "variable_default.secret_reference.sensitivity_required",
        path,
        affectedId: context.variableName,
        message:
          "Secret-reference defaults require the variable to be marked sensitive.",
      }),
    );
  }

  Object.keys(record).forEach((field) => {
    if ((SECRET_REFERENCE_ALLOWED_FIELDS as readonly string[]).includes(field)) {
      return;
    }

    issues.push(
      createSecretReferenceIssue({
        code: SECRET_REFERENCE_RAW_PAYLOAD_FIELDS.has(field)
          ? "variable_default.secret_reference.raw_payload_field"
          : "variable_default.secret_reference.field.unsupported",
        path: fieldPath(path, field),
        affectedId: context.variableName,
        message: SECRET_REFERENCE_RAW_PAYLOAD_FIELDS.has(field)
          ? "Secret-reference defaults must not include raw secret payload fields."
          : "Secret-reference defaults must not include unsupported fields.",
      }),
    );
  });

  validateRequiredSecretReferenceIdField(
    record,
    "secretId",
    path,
    SECRET_ID_PATTERN,
    "variable_default.secret_reference.secret_id",
    "Secret id",
    context.variableName,
    issues,
  );
  validateOptionalSecretReferenceMetadataField(
    record,
    "alias",
    path,
    "Secret alias",
    context.variableName,
    issues,
  );
  validateOptionalSecretReferenceIdField(
    record,
    "vaultId",
    path,
    VAULT_ID_PATTERN,
    "variable_default.secret_reference.vault_id",
    "Vault id",
    context.variableName,
    issues,
  );
  validateOptionalSecretReferenceMetadataField(
    record,
    "scope",
    path,
    "Secret scope",
    context.variableName,
    issues,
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
        category: "variable",
        affectedKind: "variable",
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        message:
          "Variable sensitivity marker kind must be not-sensitive or sensitive.",
      }),
    );
  }

  validateOptionalSafeMetadataField(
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
        category: "promptRequirement",
        affectedKind: "variable",
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        message:
          "Variable prompt requirement kind must be not-needed or prompt-needed.",
      }),
    );
  }

  validateOptionalSafeMetadataField(
    record,
    "label",
    path,
    "variable_prompt",
    "Variable prompt label",
    issues,
  );

  return validationResultFromIssues(issues);
}

export function analyzeCommandTemplatePlaceholders(
  commandTemplate: unknown,
  path = "$.commandTemplate",
): CommandTemplatePlaceholderValidationResult {
  const issues: ValidationIssue[] = [];
  const referenceOrder = new Map<VariableName, number>();
  const referenceCounts = new Map<VariableName, number>();
  let escapedLiteralCount = 0;

  if (typeof commandTemplate !== "string") {
    return Object.freeze({
      references: Object.freeze([]),
      escapedLiteralCount,
      issues: Object.freeze([]),
    });
  }

  let index = 0;
  while (index < commandTemplate.length) {
    if (commandTemplate.startsWith("{{{{", index)) {
      const escapedEnd = commandTemplate.indexOf("}}}}", index + 4);
      if (escapedEnd === -1) {
        issues.push(
          createPlaceholderIssue({
            code: "command_template.placeholder.escape.malformed",
            path,
            message: "Escaped literal placeholder syntax is malformed.",
          }),
        );
        break;
      }

      escapedLiteralCount += 1;
      index = escapedEnd + 4;
      continue;
    }

    if (commandTemplate.startsWith("{{", index)) {
      const placeholderEnd = commandTemplate.indexOf("}}", index + 2);
      if (placeholderEnd === -1) {
        issues.push(
          createPlaceholderIssue({
            code: "command_template.placeholder.malformed",
            path,
            message: "Placeholder syntax is malformed.",
          }),
        );
        break;
      }

      const rawName = commandTemplate.slice(index + 2, placeholderEnd);
      const normalizedName = rawName.trim();

      if (isValidVariableName(normalizedName)) {
        if (!referenceOrder.has(normalizedName)) {
          referenceOrder.set(normalizedName, referenceOrder.size);
        }
        referenceCounts.set(
          normalizedName,
          (referenceCounts.get(normalizedName) ?? 0) + 1,
        );
      } else {
        issues.push(
          createPlaceholderIssue({
            code: "command_template.placeholder.name.invalid",
            path,
            message: "Placeholder name must match the variable name format.",
          }),
        );
      }

      index = placeholderEnd + 2;
      continue;
    }

    if (commandTemplate.startsWith("}}", index)) {
      issues.push(
        createPlaceholderIssue({
          code: "command_template.placeholder.malformed",
          path,
          message: "Placeholder syntax is malformed.",
        }),
      );
      index += 2;
      continue;
    }

    index += 1;
  }

  const references = Array.from(referenceCounts.entries())
    .map(([name, occurrenceCount]) =>
      Object.freeze({
        name,
        occurrenceCount,
        firstOccurrenceOrder: referenceOrder.get(name) ?? 0,
      }),
    )
    .sort((left, right) => left.firstOccurrenceOrder - right.firstOccurrenceOrder);

  return Object.freeze({
    references: Object.freeze(references),
    escapedLiteralCount,
    issues: Object.freeze([...issues]),
  });
}

function validateVariableType(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  requireExplicitType: boolean,
  variableName?: string,
): void {
  if (value === undefined && !requireExplicitType) {
    return;
  }

  if (value !== "text") {
    issues.push(
      createValidationIssue({
        code:
          typeof value === "string"
            ? "variable.type.unsupported"
            : "variable.type.type",
        path,
        category: "variable",
        affectedKind: "variable",
        affectedId: variableName,
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        safeToLog: variableName === undefined ? true : false,
        message: "Variable type must be text.",
      }),
    );
  }
}

function validateOptionalSafeMetadataField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: ValidationIssue[],
): void {
  const value = record[field];
  const valuePath = fieldPath(path, field);

  if (value === undefined) {
    return;
  }

  if (typeof value !== "string") {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.type`,
        path: valuePath,
        category: "safeOutput",
        affectedKind: "variable",
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        message: `${label} must be a string when present.`,
      }),
    );
    return;
  }

  if (value.trim().length === 0) {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.blank`,
        path: valuePath,
        category: "safeOutput",
        affectedKind: "variable",
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        message: `${label} must not be blank when present.`,
      }),
    );
  }

  if (value.length > SAFE_METADATA_MAX_LENGTH) {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.too_long`,
        path: valuePath,
        category: "safeOutput",
        affectedKind: "variable",
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        message: `${label} must be short safe metadata when present.`,
      }),
    );
  }

  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.unsafe`,
        path: valuePath,
        category: "safeOutput",
        affectedKind: "variable",
        blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        message: `${label} must not contain control characters.`,
      }),
    );
  }
}

function validateRequiredSecretReferenceIdField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  pattern: RegExp,
  codePrefix: string,
  label: string,
  variableName: string | undefined,
  issues: ValidationIssue[],
): void {
  const value = record[field];
  const valuePath = fieldPath(path, field);

  if (typeof value !== "string") {
    issues.push(
      createSecretReferenceIssue({
        code: `${codePrefix}.type`,
        path: valuePath,
        affectedId: variableName,
        message: `${label} must be a string.`,
      }),
    );
    return;
  }

  if (value.trim().length === 0) {
    issues.push(
      createSecretReferenceIssue({
        code: `${codePrefix}.blank`,
        path: valuePath,
        affectedId: variableName,
        message: `${label} must not be blank.`,
      }),
    );
    return;
  }

  if (!pattern.test(value)) {
    issues.push(
      createSecretReferenceIssue({
        code: `${codePrefix}.format`,
        path: valuePath,
        affectedId: variableName,
        message: `${label} must use a stable safe id shape.`,
      }),
    );
  }
}

function validateOptionalSecretReferenceIdField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  pattern: RegExp,
  codePrefix: string,
  label: string,
  variableName: string | undefined,
  issues: ValidationIssue[],
): void {
  if (record[field] === undefined) {
    return;
  }

  validateRequiredSecretReferenceIdField(
    record,
    field,
    path,
    pattern,
    codePrefix,
    label,
    variableName,
    issues,
  );
}

function validateOptionalSecretReferenceMetadataField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  label: string,
  variableName: string | undefined,
  issues: ValidationIssue[],
): void {
  const value = record[field];
  const valuePath = fieldPath(path, field);

  if (value === undefined) {
    return;
  }

  if (typeof value !== "string") {
    issues.push(
      createSecretReferenceIssue({
        code: `variable_default.secret_reference.${field}.type`,
        path: valuePath,
        affectedId: variableName,
        message: `${label} must be a string when present.`,
      }),
    );
    return;
  }

  if (value.trim().length === 0) {
    issues.push(
      createSecretReferenceIssue({
        code: `variable_default.secret_reference.${field}.blank`,
        path: valuePath,
        affectedId: variableName,
        message: `${label} must not be blank when present.`,
      }),
    );
  }

  if (value.length > SAFE_METADATA_MAX_LENGTH) {
    issues.push(
      createSecretReferenceIssue({
        code: `variable_default.secret_reference.${field}.too_long`,
        path: valuePath,
        affectedId: variableName,
        message: `${label} must be short safe metadata when present.`,
      }),
    );
  }

  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    issues.push(
      createSecretReferenceIssue({
        code: `variable_default.secret_reference.${field}.unsafe`,
        path: valuePath,
        affectedId: variableName,
        message: `${label} must not contain control characters.`,
      }),
    );
  }
}

function createSecretReferenceIssue(input: {
  readonly code: string;
  readonly path: string;
  readonly message: string;
  readonly affectedId?: string | undefined;
}): ValidationIssue {
  return createValidationIssue({
    code: input.code,
    path: input.path,
    category: "default",
    affectedKind: "default",
    affectedId: input.affectedId,
    blocks: ["add-edit", "prompt-planning", "redacted-preview"],
    safeToLog: false,
    message: input.message,
  });
}

function readVariableSensitivityKind(
  value: unknown,
): "not-sensitive" | "sensitive" | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }

  const kind = (value as { readonly kind?: unknown }).kind;
  return kind === "not-sensitive" || kind === "sensitive" ? kind : undefined;
}

function createPlaceholderIssue(input: {
  readonly code: string;
  readonly path: string;
  readonly message: string;
}): ValidationIssue {
  return createValidationIssue({
    ...input,
    category: "placeholder",
    affectedKind: "placeholder",
    blocks: ["add-edit", "prompt-planning", "redacted-preview"],
    safeToLog: true,
  });
}
