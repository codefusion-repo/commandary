import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type {
  ValidationAffectedKind,
  ValidationIssue,
  ValidationResult,
} from "./result.ts";
import {
  fieldPath,
  indexPath,
  isRecord,
  requireArrayField,
  requireNonEmptyStringField,
  requireRecord,
} from "./utils.ts";

const OPTION_ID_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/u;
const SAFE_METADATA_MAX_LENGTH = 200;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;

export function isValidOptionId(value: string): boolean {
  return OPTION_ID_PATTERN.test(value);
}

export function validateOptionDefinition(
  option: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    option,
    path,
    "option.type",
    "Option definition",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  const optionId = validateOptionId(record, path, issues);
  const optionType = validateOptionType(
    record["type"],
    fieldPath(path, "type"),
    issues,
    optionId,
  );

  validateOptionalSafeMetadataField(
    record,
    "label",
    path,
    "option",
    "Option label",
    "option",
    optionId,
    issues,
  );
  validateOptionalSafeMetadataField(
    record,
    "description",
    path,
    "option",
    "Option description",
    "option",
    optionId,
    issues,
  );

  validateOptionSensitivity(
    record["sensitivity"],
    fieldPath(path, "sensitivity"),
    optionId,
    issues,
  );
  const promptKind = validateOptionPrompt(
    record["prompt"],
    fieldPath(path, "prompt"),
    optionId,
    issues,
  );

  if (optionType === "boolean") {
    const defaultValid = validateBooleanOptionDefault(
      record["defaultValue"],
      fieldPath(path, "defaultValue"),
      optionId,
      issues,
    );
    validateNotNeededOptionDefault(
      promptKind,
      defaultValid,
      fieldPath(path, "defaultValue"),
      optionId,
      issues,
    );
  }

  if (optionType === "choice") {
    const choiceIds = validateOptionChoices(
      record["choices"],
      path,
      fieldPath(path, "choices"),
      optionId,
      issues,
    );
    const defaultValid = validateChoiceOptionDefault(
      record["defaultValue"],
      fieldPath(path, "defaultValue"),
      optionId,
      choiceIds,
      issues,
    );
    validateNotNeededOptionDefault(
      promptKind,
      defaultValid,
      fieldPath(path, "defaultValue"),
      optionId,
      issues,
    );
  }

  return validationResultFromIssues(issues);
}

function validateOptionId(
  record: Readonly<Record<string, unknown>>,
  path: string,
  issues: ValidationIssue[],
): string | undefined {
  const optionId = requireNonEmptyStringField(
    record,
    "id",
    path,
    "option",
    "Option id",
    issues,
  );

  if (optionId !== undefined && !isValidOptionId(optionId)) {
    issues.push(
      createOptionIssue({
        code: "option.id.format",
        path: fieldPath(path, "id"),
        affectedKind: "option",
        affectedId: optionId,
        message:
          "Option id must start with a letter or underscore and contain only letters, numbers, and underscores.",
      }),
    );
  }

  return optionId;
}

function validateOptionType(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  optionId?: string,
): "boolean" | "choice" | undefined {
  if (value === "boolean" || value === "choice") {
    return value;
  }

  issues.push(
    createOptionIssue({
      code:
        typeof value === "string"
          ? "option.type.unsupported"
          : "option.type.type",
      path,
      affectedKind: "option",
      affectedId: optionId,
      message: "Option type must be boolean or choice.",
    }),
  );
  return undefined;
}

function validateOptionSensitivity(
  sensitivity: unknown,
  path: string,
  optionId: string | undefined,
  issues: ValidationIssue[],
): void {
  const record = requireRecord(
    sensitivity,
    path,
    "option_sensitivity.type",
    "Option sensitivity marker",
    issues,
  );

  if (record === undefined) {
    return;
  }

  if (record["kind"] !== "not-sensitive") {
    issues.push(
      createOptionIssue({
        code: "option_sensitivity.kind.unsupported",
        path: fieldPath(path, "kind"),
        affectedKind: "option",
        affectedId: optionId,
        message: "Options are non-sensitive only in the current model.",
      }),
    );
  }
}

function validateOptionPrompt(
  prompt: unknown,
  path: string,
  optionId: string | undefined,
  issues: ValidationIssue[],
): "not-needed" | "prompt-needed" | undefined {
  const record = requireRecord(
    prompt,
    path,
    "option_prompt.type",
    "Option prompt requirement",
    issues,
  );

  if (record === undefined) {
    return undefined;
  }

  const kind = record["kind"];
  if (kind !== "not-needed" && kind !== "prompt-needed") {
    issues.push(
      createOptionIssue({
        code: "option_prompt.kind.unsupported",
        path: fieldPath(path, "kind"),
        category: "promptRequirement",
        affectedKind: "option",
        affectedId: optionId,
        message:
          "Option prompt requirement kind must be not-needed or prompt-needed.",
      }),
    );
  }

  validateOptionalSafeMetadataField(
    record,
    "label",
    path,
    "option_prompt",
    "Option prompt label",
    "option",
    optionId,
    issues,
  );

  return kind === "not-needed" || kind === "prompt-needed" ? kind : undefined;
}

function validateBooleanOptionDefault(
  defaultValue: unknown,
  path: string,
  optionId: string | undefined,
  issues: ValidationIssue[],
): boolean {
  const record = requireRecord(
    defaultValue,
    path,
    "option_default.type",
    "Option default marker",
    issues,
  );

  if (record === undefined) {
    return false;
  }

  const kind = record["kind"];
  if (kind === "not-provided") {
    return false;
  }

  if (kind !== "boolean") {
    issues.push(
      createOptionIssue({
        code: "option_default.kind.unsupported",
        path: fieldPath(path, "kind"),
        category: "default",
        affectedKind: "option",
        affectedId: optionId,
        message: "Boolean option default kind must be not-provided or boolean.",
      }),
    );
    return false;
  }

  if (typeof record["value"] !== "boolean") {
    issues.push(
      createOptionIssue({
        code: "option_default.boolean.value.type",
        path: fieldPath(path, "value"),
        category: "default",
        affectedKind: "option",
        affectedId: optionId,
        message: "Boolean option default value must be true or false.",
      }),
    );
    return false;
  }

  return true;
}

function validateOptionChoices(
  choices: unknown,
  optionPath: string,
  choicesPath: string,
  optionId: string | undefined,
  issues: ValidationIssue[],
): ReadonlySet<string> {
  const choiceIds = new Set<string>();
  const items = requireArrayField(
    { choices },
    "choices",
    optionPath,
    "option",
    "Choice option choices",
    issues,
  );

  if (items === undefined) {
    return choiceIds;
  }

  if (items.length === 0) {
    issues.push(
      createOptionIssue({
        code: "option.choices.empty",
        path: choicesPath,
        affectedKind: "option",
        affectedId: optionId,
        message: "Choice options require at least one declared choice.",
      }),
    );
    return choiceIds;
  }

  items.forEach((choice, index) => {
    const choicePath = indexPath(choicesPath, index);
    const record = requireRecord(
      choice,
      choicePath,
      "option.choice.type",
      "Option choice",
      issues,
    );

    if (record === undefined) {
      return;
    }

    const choiceId = requireNonEmptyStringField(
      record,
      "id",
      choicePath,
      "option.choice",
      "Option choice id",
      issues,
    );
    if (choiceId !== undefined && !isValidOptionId(choiceId)) {
      issues.push(
        createOptionIssue({
          code: "option.choice.id.format",
          path: fieldPath(choicePath, "id"),
          affectedKind: "choice",
          affectedId: choiceId,
          message:
            "Option choice id must start with a letter or underscore and contain only letters, numbers, and underscores.",
        }),
      );
    }

    validateOptionalSafeMetadataField(
      record,
      "label",
      choicePath,
      "option.choice",
      "Option choice label",
      "choice",
      choiceId,
      issues,
    );
    validateOptionalSafeMetadataField(
      record,
      "description",
      choicePath,
      "option.choice",
      "Option choice description",
      "choice",
      choiceId,
      issues,
    );

    if (choiceId === undefined || !isValidOptionId(choiceId)) {
      return;
    }

    if (choiceIds.has(choiceId)) {
      issues.push(
        createOptionIssue({
          code: "option.choice.id.duplicate",
          path: fieldPath(choicePath, "id"),
          affectedKind: "choice",
          affectedId: choiceId,
          message: "Choice option choices must use unique ids.",
        }),
      );
      return;
    }

    choiceIds.add(choiceId);
  });

  return choiceIds;
}

function validateChoiceOptionDefault(
  defaultValue: unknown,
  path: string,
  optionId: string | undefined,
  choiceIds: ReadonlySet<string>,
  issues: ValidationIssue[],
): boolean {
  const record = requireRecord(
    defaultValue,
    path,
    "option_default.type",
    "Option default marker",
    issues,
  );

  if (record === undefined) {
    return false;
  }

  const kind = record["kind"];
  if (kind === "not-provided") {
    return false;
  }

  if (kind !== "choice") {
    issues.push(
      createOptionIssue({
        code: "option_default.kind.unsupported",
        path: fieldPath(path, "kind"),
        category: "default",
        affectedKind: "option",
        affectedId: optionId,
        message: "Choice option default kind must be not-provided or choice.",
      }),
    );
    return false;
  }

  const choiceId = record["choiceId"];
  if (typeof choiceId !== "string") {
    issues.push(
      createOptionIssue({
        code: "option_default.choice_id.type",
        path: fieldPath(path, "choiceId"),
        category: "default",
        affectedKind: "option",
        affectedId: optionId,
        message: "Choice option default must reference a declared choice id.",
      }),
    );
    return false;
  }

  if (!choiceIds.has(choiceId)) {
    issues.push(
      createOptionIssue({
        code: "option_default.choice_id.unknown",
        path: fieldPath(path, "choiceId"),
        category: "default",
        affectedKind: "option",
        affectedId: optionId,
        message: "Choice option default must reference a declared choice id.",
      }),
    );
    return false;
  }

  return true;
}

function validateNotNeededOptionDefault(
  promptKind: "not-needed" | "prompt-needed" | undefined,
  hasValidDefault: boolean,
  path: string,
  optionId: string | undefined,
  issues: ValidationIssue[],
): void {
  if (promptKind !== "not-needed" || hasValidDefault) {
    return;
  }

  issues.push(
    createOptionIssue({
      code: "option.prompt.not_needed.default_missing",
      path,
      category: "promptRequirement",
      affectedKind: "option",
      affectedId: optionId,
      message:
        "Not-needed options require a valid explicit default in the current model.",
    }),
  );
}

function validateOptionalSafeMetadataField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  affectedKind: ValidationAffectedKind,
  affectedId: string | undefined,
  issues: ValidationIssue[],
): void {
  const value = record[field];
  const valuePath = fieldPath(path, field);

  if (value === undefined) {
    return;
  }

  if (typeof value !== "string") {
    issues.push(
      createOptionIssue({
        code: `${codePrefix}.${field}.type`,
        path: valuePath,
        category: "safeOutput",
        affectedKind,
        affectedId,
        message: `${label} must be a string when present.`,
      }),
    );
    return;
  }

  if (value.trim().length === 0) {
    issues.push(
      createOptionIssue({
        code: `${codePrefix}.${field}.blank`,
        path: valuePath,
        category: "safeOutput",
        affectedKind,
        affectedId,
        message: `${label} must not be blank when present.`,
      }),
    );
  }

  if (value.length > SAFE_METADATA_MAX_LENGTH) {
    issues.push(
      createOptionIssue({
        code: `${codePrefix}.${field}.too_long`,
        path: valuePath,
        category: "safeOutput",
        affectedKind,
        affectedId,
        message: `${label} must be short safe metadata when present.`,
      }),
    );
  }

  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    issues.push(
      createOptionIssue({
        code: `${codePrefix}.${field}.unsafe`,
        path: valuePath,
        category: "safeOutput",
        affectedKind,
        affectedId,
        message: `${label} must not contain control characters.`,
      }),
    );
  }
}

function createOptionIssue(input: {
  readonly code: string;
  readonly path: string;
  readonly message: string;
  readonly category?: "option" | "default" | "promptRequirement" | "safeOutput";
  readonly affectedKind?: ValidationAffectedKind;
  readonly affectedId?: string | undefined;
}): ValidationIssue {
  return createValidationIssue({
    category: input.category ?? "option",
    blocks: ["add-edit", "prompt-planning", "redacted-preview"],
    safeToLog: input.affectedId === undefined,
    ...input,
  });
}
