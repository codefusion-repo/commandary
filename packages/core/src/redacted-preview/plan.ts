import type { CommandId, CommandRecord } from "../domain/command.ts";
import type {
  BooleanOptionDefinition,
  ChoiceOptionDefinition,
  OptionDefinition,
  OptionId,
} from "../domain/option.ts";
import type { VariableName } from "../domain/variable.ts";
import type { PromptPlanResult } from "../prompt-planning/index.ts";
import { planCommandPrompts } from "../prompt-planning/index.ts";
import type { ValidationIssue } from "../validation/index.ts";
import { createValidationIssue } from "../validation/index.ts";
import {
  resolveCommandVariables,
  VARIABLE_REDACTION_MARKER,
} from "../variables/index.ts";

export const REDACTED_PREVIEW_REDACTION_MARKER =
  VARIABLE_REDACTION_MARKER;

export type RedactedPreviewStatus =
  | "blocked"
  | "unresolved-prompts"
  | "preview-available";

export type RedactedPreviewStatusCode =
  | "redacted_preview.blocked"
  | "redacted_preview.unresolved_prompts"
  | "redacted_preview.preview_available";

export type RedactedPreviewValueSource =
  | "provided"
  | "literal-default";

export type RedactedPreviewValueState =
  | "available"
  | "explicit-empty"
  | "redacted";

export type RedactedPreviewOptionValueSource =
  | "provided"
  | "default"
  | "not-selected";

export type RedactedPreviewOptionValueState =
  | "available"
  | "explicit-false"
  | "not-selected";

export interface CommandRedactedPreviewInput {
  readonly command: CommandRecord;
  readonly providedValues?: Readonly<Record<string, unknown>>;
  readonly optionSelections?: Readonly<Record<string, unknown>>;
  readonly includeDetail?: boolean;
}

export interface RedactedPreviewSafetyMarkers {
  readonly broadSummarySafeToLog: boolean;
  readonly detailSafeToLog: boolean;
}

export interface RedactedPreviewIssueSummary {
  readonly code: string;
  readonly severity: "error" | "warning";
  readonly category?: string;
  readonly path: string;
  readonly safeToLog: true;
}

export interface RedactedPreviewBroadSummary {
  readonly status: RedactedPreviewStatus;
  readonly commandId: CommandId;
  readonly variableCount: number;
  readonly optionCount: number;
  readonly providedValueCount: number;
  readonly providedOptionSelectionCount: number;
  readonly defaultValueCount: number;
  readonly explicitEmptyValueCount: number;
  readonly redactionCount: number;
  readonly unresolvedPromptCount: number;
  readonly issueCount: number;
  readonly blockingIssueCount: number;
  readonly issueCodes: readonly string[];
  readonly hasDetail: boolean;
  readonly safeToLog: true;
}

export interface RedactedPreviewVariableEntry {
  readonly kind: "variable";
  readonly variableId: VariableName;
  readonly variableName: VariableName;
  readonly path: string;
  readonly sensitivity: "not-sensitive" | "sensitive";
  readonly valueSource: RedactedPreviewValueSource;
  readonly valueState: RedactedPreviewValueState;
  readonly previewValue: string;
  readonly occurrenceCount: number;
  readonly label?: string;
  readonly description?: string;
  readonly promptLabel?: string;
}

export interface RedactedPreviewOptionEntry {
  readonly kind: "option";
  readonly optionId: OptionId;
  readonly path: string;
  readonly type: "boolean" | "choice";
  readonly valueSource: RedactedPreviewOptionValueSource;
  readonly valueState: RedactedPreviewOptionValueState;
  readonly selectedValue?: boolean | string;
  readonly label?: string;
  readonly description?: string;
  readonly promptLabel?: string;
  readonly choiceLabel?: string;
  readonly choiceDescription?: string;
}

export interface RedactedPreviewUnresolvedPromptEntry {
  readonly kind: "variable" | "option";
  readonly id: string;
  readonly path: string;
  readonly promptLabel?: string;
}

export interface RedactedPreviewDetail {
  readonly redactedRenderedCommand: string;
  readonly variables: readonly RedactedPreviewVariableEntry[];
  readonly options: readonly RedactedPreviewOptionEntry[];
  readonly unresolvedPrompts: readonly RedactedPreviewUnresolvedPromptEntry[];
  readonly issues: readonly ValidationIssue[];
  readonly safeToLog: false;
}

export interface RedactedPreviewValidationSummary {
  readonly promptPlanStatus: PromptPlanResult["status"];
  readonly promptPlanStatusCode: PromptPlanResult["statusCode"];
}

export interface BaseRedactedPreviewResult {
  readonly status: RedactedPreviewStatus;
  readonly statusCode: RedactedPreviewStatusCode;
  readonly statusMessage: string;
  readonly commandId: CommandId;
  readonly commandTitle: string;
  readonly broadSummary: RedactedPreviewBroadSummary;
  readonly issues: readonly RedactedPreviewIssueSummary[];
  readonly validation: RedactedPreviewValidationSummary;
  readonly safety: RedactedPreviewSafetyMarkers;
  readonly detail?: RedactedPreviewDetail;
}

export interface BlockedRedactedPreviewResult
  extends BaseRedactedPreviewResult {
  readonly status: "blocked";
  readonly statusCode: "redacted_preview.blocked";
}

export interface UnresolvedPromptsRedactedPreviewResult
  extends BaseRedactedPreviewResult {
  readonly status: "unresolved-prompts";
  readonly statusCode: "redacted_preview.unresolved_prompts";
}

export interface PreviewAvailableRedactedPreviewResult
  extends BaseRedactedPreviewResult {
  readonly status: "preview-available";
  readonly statusCode: "redacted_preview.preview_available";
}

export type RedactedPreviewResult =
  | BlockedRedactedPreviewResult
  | UnresolvedPromptsRedactedPreviewResult
  | PreviewAvailableRedactedPreviewResult;

interface OptionDefinitionEntry {
  readonly option: OptionDefinition;
  readonly path: string;
}

export function planCommandRedactedPreview(
  input: CommandRedactedPreviewInput,
): RedactedPreviewResult {
  const promptPlan = planCommandPrompts({ command: input.command });
  const commandId = readCommandId(input.command);
  const commandTitle = readCommandTitle(input.command);
  const providedValues = input.providedValues ?? {};
  const optionSelections = input.optionSelections ?? {};
  const options = readOptionDefinitionEntries(input.command);
  const optionIssues = validateOptionInputs({
    command: input.command,
    options,
    optionSelections,
  });
  const unresolvedPrompts = collectUnresolvedPrompts({
    promptPlan,
    providedValues,
    options,
    optionSelections,
  });
  const providedValueIssues = validateProvidedPromptValues({
    promptPlan,
    providedValues,
  });
  const issues = freezeValidationIssues([
    ...promptPlan.issues,
    ...optionIssues,
    ...providedValueIssues,
  ]);
  const blocked = issues.some((issue) => issue.severity === "error");
  const status = resolveRedactedPreviewStatus(blocked, unresolvedPrompts);
  const previewDetail =
    input.includeDetail === true && status === "preview-available"
      ? createPreviewDetail({
          command: input.command,
          promptPlan,
          providedValues,
          options,
          optionSelections,
          issues,
        })
      : undefined;
  const redactionCount =
    previewDetail?.variables.filter(
      (entry) => entry.valueState === "redacted",
    ).length ?? countPotentialRedactions(promptPlan, providedValues);
  const broadSummary = createBroadSummary({
    status,
    commandId,
    variableCount:
      promptPlan.variablePrompts.length +
      promptPlan.defaultCoveredVariables.length,
    optionCount: options.length,
    providedValues,
    optionSelections,
    defaultValueCount: countDefaultValues(promptPlan, options),
    explicitEmptyValueCount: countExplicitEmptyValues({
      promptPlan,
      providedValues,
      previewDetail,
    }),
    redactionCount,
    unresolvedPrompts,
    issues,
    hasDetail: previewDetail !== undefined,
  });
  const result = {
    status,
    statusCode: resolveRedactedPreviewStatusCode(status),
    statusMessage: resolveRedactedPreviewStatusMessage(status),
    commandId,
    commandTitle,
    broadSummary,
    issues: createIssueSummaries(issues),
    validation: Object.freeze({
      promptPlanStatus: promptPlan.status,
      promptPlanStatusCode: promptPlan.statusCode,
    }),
    safety: Object.freeze({
      broadSummarySafeToLog: true,
      detailSafeToLog: false,
    }),
    ...(previewDetail === undefined ? {} : { detail: previewDetail }),
  } as const;

  return freezeRedactedPreviewResult(result);
}

function readCommandId(command: CommandRecord): CommandId {
  const candidate = (command as { readonly id?: unknown }).id;
  return typeof candidate === "string" ? candidate : "";
}

function readCommandTitle(command: CommandRecord): string {
  const candidate = (command as { readonly title?: unknown }).title;
  return typeof candidate === "string" ? candidate : "";
}

function readOptionDefinitionEntries(
  command: CommandRecord,
): readonly OptionDefinitionEntry[] {
  const options = (command as { readonly options?: unknown }).options;

  if (!Array.isArray(options)) {
    return Object.freeze([]);
  }

  return Object.freeze(
    options.flatMap((option, index) => {
      if (!isUsableOptionDefinition(option)) {
        return [];
      }

      return [
        Object.freeze({
          option,
          path: `$.command.options[${index}]`,
        }),
      ];
    }),
  );
}

function isUsableOptionDefinition(value: unknown): value is OptionDefinition {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const option = value as {
    readonly id?: unknown;
    readonly type?: unknown;
    readonly prompt?: unknown;
    readonly defaultValue?: unknown;
    readonly sensitivity?: unknown;
  };

  return (
    typeof option.id === "string" &&
    (option.type === "boolean" || option.type === "choice") &&
    typeof option.prompt === "object" &&
    option.prompt !== null &&
    typeof option.defaultValue === "object" &&
    option.defaultValue !== null &&
    typeof option.sensitivity === "object" &&
    option.sensitivity !== null
  );
}

function validateOptionInputs(input: {
  readonly command: CommandRecord;
  readonly options: readonly OptionDefinitionEntry[];
  readonly optionSelections: Readonly<Record<string, unknown>>;
}): readonly ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const optionsById = new Map<OptionId, OptionDefinitionEntry>();

  issues.push(...validateRawOptionDefinitions(input.command));

  input.options.forEach((entry) => {
    if (optionsById.has(entry.option.id)) {
      issues.push(
        createPreviewIssue({
          code: "redacted_preview.option.duplicate",
          path: entry.path,
          category: "option",
          affectedKind: "option",
          affectedId: entry.option.id,
          message: "Option ids must be unique within a command.",
        }),
      );
      return;
    }

    optionsById.set(entry.option.id, entry);
    issues.push(...validateOptionDefinition(entry));
  });

  Object.entries(input.optionSelections).forEach(([optionId, value]) => {
    const entry = optionsById.get(optionId);
    if (entry === undefined) {
      issues.push(
        createPreviewIssue({
          code: "redacted_preview.option_selection.undeclared",
          path: "$.optionSelections",
          category: "option",
          affectedKind: "option",
          affectedId: optionId,
          message: "Option selection references an option that is not declared.",
        }),
      );
      return;
    }

    issues.push(...validateOptionSelection(entry, value));
  });

  return freezeValidationIssues(issues);
}

function validateRawOptionDefinitions(
  command: CommandRecord,
): readonly ValidationIssue[] {
  const options = (command as { readonly options?: unknown }).options;

  if (options === undefined) {
    return [];
  }

  if (!Array.isArray(options)) {
    return [
      createPreviewIssue({
        code: "redacted_preview.options.type",
        path: "$.command.options",
        category: "option",
        affectedKind: "option",
        message: "Command options must be an array when present.",
      }),
    ];
  }

  return freezeValidationIssues(
    options.flatMap((option, index) => {
      if (isUsableOptionDefinition(option)) {
        return [];
      }

      return [
        createPreviewIssue({
          code: "redacted_preview.option.type",
          path: `$.command.options[${index}]`,
          category: "option",
          affectedKind: "option",
          message:
            "Option definition must use the supported boolean or choice model.",
        }),
      ];
    }),
  );
}

function validateOptionDefinition(
  entry: OptionDefinitionEntry,
): readonly ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { option } = entry;

  if (option.sensitivity.kind !== "not-sensitive") {
    issues.push(
      createPreviewIssue({
        code: "redacted_preview.option.sensitivity.unsupported",
        path: `${entry.path}.sensitivity`,
        category: "option",
        affectedKind: "option",
        affectedId: option.id,
        message: "Options are non-sensitive only in the current model.",
      }),
    );
  }

  if (option.prompt.kind !== "not-needed" && option.prompt.kind !== "prompt-needed") {
    issues.push(
      createPreviewIssue({
        code: "redacted_preview.option.prompt.unsupported",
        path: `${entry.path}.prompt`,
        category: "promptRequirement",
        affectedKind: "option",
        affectedId: option.id,
        message: "Option prompt requirement must be not-needed or prompt-needed.",
      }),
    );
  }

  if (option.type === "boolean") {
    issues.push(...validateBooleanOptionDefinition(entry));
  } else {
    issues.push(...validateChoiceOptionDefinition(entry));
  }

  return freezeValidationIssues(issues);
}

function validateBooleanOptionDefinition(
  entry: OptionDefinitionEntry,
): readonly ValidationIssue[] {
  const option = entry.option as BooleanOptionDefinition;
  const defaultValue = option.defaultValue;

  if (
    defaultValue.kind !== "not-provided" &&
    defaultValue.kind !== "boolean"
  ) {
    return [
      createPreviewIssue({
        code: "redacted_preview.option.default.unsupported",
        path: `${entry.path}.defaultValue`,
        category: "default",
        affectedKind: "option",
        affectedId: option.id,
        message: "Boolean option defaults must be not-provided or boolean.",
      }),
    ];
  }

  return [];
}

function validateChoiceOptionDefinition(
  entry: OptionDefinitionEntry,
): readonly ValidationIssue[] {
  const option = entry.option as ChoiceOptionDefinition;
  const issues: ValidationIssue[] = [];
  const choiceIds = new Set<string>();

  if (!Array.isArray(option.choices) || option.choices.length === 0) {
    issues.push(
      createPreviewIssue({
        code: "redacted_preview.option.choices.empty",
        path: `${entry.path}.choices`,
        category: "option",
        affectedKind: "option",
        affectedId: option.id,
        message: "Choice options require at least one declared choice.",
      }),
    );
  } else {
    option.choices.forEach((choice, index) => {
      if (choiceIds.has(choice.id)) {
        issues.push(
          createPreviewIssue({
            code: "redacted_preview.option.choice.duplicate",
            path: `${entry.path}.choices[${index}].id`,
            category: "option",
            affectedKind: "choice",
            affectedId: choice.id,
            message: "Choice option choices must use unique ids.",
          }),
        );
        return;
      }

      choiceIds.add(choice.id);
    });
  }

  if (
    option.defaultValue.kind !== "not-provided" &&
    option.defaultValue.kind !== "choice"
  ) {
    issues.push(
      createPreviewIssue({
        code: "redacted_preview.option.default.unsupported",
        path: `${entry.path}.defaultValue`,
        category: "default",
        affectedKind: "option",
        affectedId: option.id,
        message: "Choice option defaults must be not-provided or choice.",
      }),
    );
  }

  if (
    option.defaultValue.kind === "choice" &&
    !choiceIds.has(option.defaultValue.choiceId)
  ) {
    issues.push(
      createPreviewIssue({
        code: "redacted_preview.option.default.choice_unknown",
        path: `${entry.path}.defaultValue.choiceId`,
        category: "default",
        affectedKind: "option",
        affectedId: option.id,
        message: "Choice option default must reference a declared choice id.",
      }),
    );
  }

  return freezeValidationIssues(issues);
}

function validateOptionSelection(
  entry: OptionDefinitionEntry,
  value: unknown,
): readonly ValidationIssue[] {
  if (entry.option.type === "boolean") {
    if (typeof value === "boolean") {
      return [];
    }

    return [
      createPreviewIssue({
        code: "redacted_preview.option_selection.boolean.type",
        path: `$.optionSelections.${entry.option.id}`,
        category: "option",
        affectedKind: "option",
        affectedId: entry.option.id,
        message: "Boolean option selection must be true or false.",
      }),
    ];
  }

  if (typeof value !== "string") {
    return [
      createPreviewIssue({
        code: "redacted_preview.option_selection.choice.type",
        path: `$.optionSelections.${entry.option.id}`,
        category: "option",
        affectedKind: "option",
        affectedId: entry.option.id,
        message: "Choice option selection must be a choice id.",
      }),
    ];
  }

  const option = entry.option as ChoiceOptionDefinition;
  const choiceIds = new Set(option.choices.map((choice) => choice.id));
  if (choiceIds.has(value)) {
    return [];
  }

  return [
    createPreviewIssue({
      code: "redacted_preview.option_selection.choice_unknown",
      path: `$.optionSelections.${entry.option.id}`,
      category: "option",
      affectedKind: "option",
      affectedId: entry.option.id,
      message: "Choice option selection must reference a declared choice id.",
    }),
  ];
}

function validateProvidedPromptValues(input: {
  readonly promptPlan: PromptPlanResult;
  readonly providedValues: Readonly<Record<string, unknown>>;
}): readonly ValidationIssue[] {
  const promptNames = new Set(
    input.promptPlan.variablePrompts.map((entry) => entry.variableName),
  );
  const issues: ValidationIssue[] = [];

  Object.entries(input.providedValues).forEach(([name, value]) => {
    if (!promptNames.has(name)) {
      return;
    }

    if (typeof value !== "string") {
      issues.push(
        createPreviewIssue({
          code: "redacted_preview.provided_value.type",
          path: `$.providedValues.${name}`,
          category: "variable",
          affectedKind: "variable",
          affectedId: name,
          message: "Provided prompt value must be a string.",
        }),
      );
    }
  });

  return freezeValidationIssues(issues);
}

function collectUnresolvedPrompts(input: {
  readonly promptPlan: PromptPlanResult;
  readonly providedValues: Readonly<Record<string, unknown>>;
  readonly options: readonly OptionDefinitionEntry[];
  readonly optionSelections: Readonly<Record<string, unknown>>;
}): readonly RedactedPreviewUnresolvedPromptEntry[] {
  const unresolved: RedactedPreviewUnresolvedPromptEntry[] = [];

  if (input.promptPlan.status !== "blocked") {
    input.promptPlan.variablePrompts.forEach((entry) => {
      const provided = input.providedValues[entry.variableName];
      if (typeof provided === "string") {
        return;
      }

      unresolved.push(
        Object.freeze({
          kind: "variable",
          id: entry.variableName,
          path: entry.path,
          ...(entry.promptLabel === undefined
            ? {}
            : { promptLabel: entry.promptLabel }),
        }),
      );
    });
  }

  input.options.forEach((entry) => {
    if (entry.option.prompt.kind !== "prompt-needed") {
      return;
    }

    if (Object.prototype.hasOwnProperty.call(input.optionSelections, entry.option.id)) {
      return;
    }

    unresolved.push(
      Object.freeze({
        kind: "option",
        id: entry.option.id,
        path: entry.path,
        ...(entry.option.prompt.label === undefined
          ? {}
          : { promptLabel: entry.option.prompt.label }),
      }),
    );
  });

  return Object.freeze([...unresolved]);
}

function resolveRedactedPreviewStatus(
  blocked: boolean,
  unresolvedPrompts: readonly RedactedPreviewUnresolvedPromptEntry[],
): RedactedPreviewStatus {
  if (blocked) {
    return "blocked";
  }

  return unresolvedPrompts.length > 0
    ? "unresolved-prompts"
    : "preview-available";
}

function resolveRedactedPreviewStatusCode(
  status: RedactedPreviewStatus,
): RedactedPreviewStatusCode {
  if (status === "blocked") {
    return "redacted_preview.blocked";
  }

  if (status === "unresolved-prompts") {
    return "redacted_preview.unresolved_prompts";
  }

  return "redacted_preview.preview_available";
}

function resolveRedactedPreviewStatusMessage(
  status: RedactedPreviewStatus,
): string {
  if (status === "blocked") {
    return "Redacted preview planning is blocked by validation or placeholder issues.";
  }

  if (status === "unresolved-prompts") {
    return "Redacted preview planning requires explicit prompt values before detail is available.";
  }

  return "Redacted preview detail is available without copy or run materialization.";
}

function createPreviewDetail(input: {
  readonly command: CommandRecord;
  readonly promptPlan: PromptPlanResult;
  readonly providedValues: Readonly<Record<string, unknown>>;
  readonly options: readonly OptionDefinitionEntry[];
  readonly optionSelections: Readonly<Record<string, unknown>>;
  readonly issues: readonly ValidationIssue[];
}): RedactedPreviewDetail {
  const resolution = resolveCommandVariables({
    command: input.command,
    providedValues: input.providedValues,
    materializationMode: "preview",
  });

  return Object.freeze({
    redactedRenderedCommand: resolution.redactedCommandPreview,
    variables: createVariableEntries(input.promptPlan, input.providedValues),
    options: createOptionEntries(input.options, input.optionSelections),
    unresolvedPrompts: Object.freeze([]),
    issues: freezeValidationIssues(input.issues),
    safeToLog: false,
  });
}

function createVariableEntries(
  promptPlan: PromptPlanResult,
  providedValues: Readonly<Record<string, unknown>>,
): readonly RedactedPreviewVariableEntry[] {
  const promptEntries = promptPlan.variablePrompts.map((entry) => {
    const value = providedValues[entry.variableName] as string;
    const sensitive = entry.sensitivity === "sensitive";

    return Object.freeze({
      kind: "variable" as const,
      variableId: entry.variableId,
      variableName: entry.variableName,
      path: entry.path,
      sensitivity: entry.sensitivity,
      valueSource: "provided" as const,
      valueState: resolveValueState(value, sensitive),
      previewValue: sensitive ? VARIABLE_REDACTION_MARKER : value,
      occurrenceCount: entry.occurrenceCount,
      ...(entry.label === undefined ? {} : { label: entry.label }),
      ...(entry.description === undefined
        ? {}
        : { description: entry.description }),
      ...(entry.promptLabel === undefined
        ? {}
        : { promptLabel: entry.promptLabel }),
    });
  });
  const defaultEntries = promptPlan.defaultCoveredVariables.map((entry) => {
    const value = entry.defaultValue ?? "";

    return Object.freeze({
      kind: "variable" as const,
      variableId: entry.variableId,
      variableName: entry.variableName,
      path: entry.path,
      sensitivity: entry.sensitivity,
      valueSource: "literal-default" as const,
      valueState: resolveValueState(value, false),
      previewValue: value,
      occurrenceCount: entry.occurrenceCount,
      ...(entry.label === undefined ? {} : { label: entry.label }),
      ...(entry.description === undefined
        ? {}
        : { description: entry.description }),
    });
  });

  return Object.freeze([...promptEntries, ...defaultEntries]);
}

function resolveValueState(
  value: string,
  sensitive: boolean,
): RedactedPreviewValueState {
  if (sensitive) {
    return "redacted";
  }

  return value.length === 0 ? "explicit-empty" : "available";
}

function createOptionEntries(
  options: readonly OptionDefinitionEntry[],
  optionSelections: Readonly<Record<string, unknown>>,
): readonly RedactedPreviewOptionEntry[] {
  return Object.freeze(
    options.map((entry) => {
      if (entry.option.type === "boolean") {
        return createBooleanOptionEntry(entry, optionSelections);
      }

      return createChoiceOptionEntry(entry, optionSelections);
    }),
  );
}

function createBooleanOptionEntry(
  entry: OptionDefinitionEntry,
  optionSelections: Readonly<Record<string, unknown>>,
): RedactedPreviewOptionEntry {
  const option = entry.option as BooleanOptionDefinition;
  const selectedValue = Object.prototype.hasOwnProperty.call(
    optionSelections,
    option.id,
  )
    ? (optionSelections[option.id] as boolean)
    : option.defaultValue.kind === "boolean"
      ? option.defaultValue.value
      : undefined;
  const valueSource = Object.prototype.hasOwnProperty.call(
    optionSelections,
    option.id,
  )
    ? "provided"
    : option.defaultValue.kind === "boolean"
      ? "default"
      : "not-selected";

  return Object.freeze({
    kind: "option",
    optionId: option.id,
    path: entry.path,
    type: "boolean",
    valueSource,
    valueState:
      selectedValue === undefined
        ? "not-selected"
        : selectedValue
          ? "available"
          : "explicit-false",
    ...(selectedValue === undefined ? {} : { selectedValue }),
    ...(option.label === undefined ? {} : { label: option.label }),
    ...(option.description === undefined
      ? {}
      : { description: option.description }),
    ...(option.prompt.kind === "prompt-needed" &&
    option.prompt.label !== undefined
      ? { promptLabel: option.prompt.label }
      : {}),
  });
}

function createChoiceOptionEntry(
  entry: OptionDefinitionEntry,
  optionSelections: Readonly<Record<string, unknown>>,
): RedactedPreviewOptionEntry {
  const option = entry.option as ChoiceOptionDefinition;
  const selectedValue = Object.prototype.hasOwnProperty.call(
    optionSelections,
    option.id,
  )
    ? (optionSelections[option.id] as string)
    : option.defaultValue.kind === "choice"
      ? option.defaultValue.choiceId
      : undefined;
  const valueSource = Object.prototype.hasOwnProperty.call(
    optionSelections,
    option.id,
  )
    ? "provided"
    : option.defaultValue.kind === "choice"
      ? "default"
      : "not-selected";
  const selectedChoice = option.choices.find(
    (choice) => choice.id === selectedValue,
  );

  return Object.freeze({
    kind: "option",
    optionId: option.id,
    path: entry.path,
    type: "choice",
    valueSource,
    valueState:
      selectedValue === undefined ? "not-selected" : "available",
    ...(selectedValue === undefined ? {} : { selectedValue }),
    ...(option.label === undefined ? {} : { label: option.label }),
    ...(option.description === undefined
      ? {}
      : { description: option.description }),
    ...(option.prompt.kind === "prompt-needed" &&
    option.prompt.label !== undefined
      ? { promptLabel: option.prompt.label }
      : {}),
    ...(selectedChoice?.label === undefined
      ? {}
      : { choiceLabel: selectedChoice.label }),
    ...(selectedChoice?.description === undefined
      ? {}
      : { choiceDescription: selectedChoice.description }),
  });
}

function countPotentialRedactions(
  promptPlan: PromptPlanResult,
  providedValues: Readonly<Record<string, unknown>>,
): number {
  return promptPlan.variablePrompts.filter(
    (entry) =>
      entry.sensitivity === "sensitive" &&
      typeof providedValues[entry.variableName] === "string",
  ).length;
}

function countDefaultValues(
  promptPlan: PromptPlanResult,
  options: readonly OptionDefinitionEntry[],
): number {
  const optionDefaultCount = options.filter((entry) => {
    const defaultValue = entry.option.defaultValue;
    return defaultValue.kind !== "not-provided";
  }).length;

  return promptPlan.defaultCoveredVariables.length + optionDefaultCount;
}

function countExplicitEmptyValues(input: {
  readonly promptPlan: PromptPlanResult;
  readonly providedValues: Readonly<Record<string, unknown>>;
  readonly previewDetail: RedactedPreviewDetail | undefined;
}): number {
  if (input.previewDetail !== undefined) {
    return input.previewDetail.variables.filter(
      (entry) => entry.valueState === "explicit-empty",
    ).length;
  }

  return input.promptPlan.variablePrompts.filter(
    (entry) =>
      typeof input.providedValues[entry.variableName] === "string" &&
      input.providedValues[entry.variableName] === "",
  ).length + input.promptPlan.broadSummary.defaultValueExplicitEmptyCount;
}

function createBroadSummary(input: {
  readonly status: RedactedPreviewStatus;
  readonly commandId: CommandId;
  readonly variableCount: number;
  readonly optionCount: number;
  readonly providedValues: Readonly<Record<string, unknown>>;
  readonly optionSelections: Readonly<Record<string, unknown>>;
  readonly defaultValueCount: number;
  readonly explicitEmptyValueCount: number;
  readonly redactionCount: number;
  readonly unresolvedPrompts: readonly RedactedPreviewUnresolvedPromptEntry[];
  readonly issues: readonly ValidationIssue[];
  readonly hasDetail: boolean;
}): RedactedPreviewBroadSummary {
  const issueCodes = Array.from(
    new Set(input.issues.map((issue) => issue.code)),
  ).sort();

  return Object.freeze({
    status: input.status,
    commandId: input.commandId,
    variableCount: input.variableCount,
    optionCount: input.optionCount,
    providedValueCount: Object.keys(input.providedValues).length,
    providedOptionSelectionCount: Object.keys(input.optionSelections).length,
    defaultValueCount: input.defaultValueCount,
    explicitEmptyValueCount: input.explicitEmptyValueCount,
    redactionCount: input.redactionCount,
    unresolvedPromptCount: input.unresolvedPrompts.length,
    issueCount: input.issues.length,
    blockingIssueCount: input.issues.filter(
      (issue) => issue.severity === "error",
    ).length,
    issueCodes: Object.freeze(issueCodes),
    hasDetail: input.hasDetail,
    safeToLog: true,
  });
}

function createIssueSummaries(
  issues: readonly ValidationIssue[],
): readonly RedactedPreviewIssueSummary[] {
  return Object.freeze(
    issues.map((issue) =>
      Object.freeze({
        code: issue.code,
        severity: issue.severity,
        ...(issue.category === undefined ? {} : { category: issue.category }),
        path: sanitizeBroadIssuePath(issue.path),
        safeToLog: true,
      }),
    ),
  );
}

function sanitizeBroadIssuePath(path: string): string {
  if (path === "$.providedValues" || path === "$.optionSelections") {
    return path;
  }

  if (path.startsWith("$.providedValues.")) {
    return "$.providedValues.<name>";
  }

  if (path.startsWith("$.optionSelections.")) {
    return "$.optionSelections.<optionId>";
  }

  if (path.startsWith("$.providedValues[")) {
    return "$.providedValues[<index>]";
  }

  if (path.startsWith("$.optionSelections[")) {
    return "$.optionSelections[<index>]";
  }

  return path;
}

function createPreviewIssue(input: {
  readonly code: string;
  readonly path: string;
  readonly category?: ValidationIssue["category"];
  readonly affectedKind?: ValidationIssue["affectedKind"];
  readonly affectedId?: string;
  readonly message: string;
}): ValidationIssue {
  return createValidationIssue({
    code: input.code,
    path: input.path,
    ...(input.category === undefined ? {} : { category: input.category }),
    ...(input.affectedKind === undefined
      ? {}
      : { affectedKind: input.affectedKind }),
    ...(input.affectedId === undefined ? {} : { affectedId: input.affectedId }),
    blocks: ["redacted-preview"],
    safeToLog: input.affectedId === undefined,
    message: input.message,
  });
}

function freezeValidationIssues(
  issues: readonly ValidationIssue[],
): readonly ValidationIssue[] {
  return Object.freeze(issues.map((issue) => Object.freeze({ ...issue })));
}

function freezeRedactedPreviewResult(
  result: BaseRedactedPreviewResult,
): RedactedPreviewResult {
  return Object.freeze({
    ...result,
    broadSummary: Object.freeze({
      ...result.broadSummary,
      issueCodes: Object.freeze([...result.broadSummary.issueCodes]),
    }),
    issues: Object.freeze(result.issues.map((issue) => Object.freeze({ ...issue }))),
    validation: Object.freeze({ ...result.validation }),
    safety: Object.freeze({ ...result.safety }),
    ...(result.detail === undefined
      ? {}
      : {
          detail: Object.freeze({
            ...result.detail,
            variables: Object.freeze(
              result.detail.variables.map((entry) =>
                Object.freeze({ ...entry }),
              ),
            ),
            options: Object.freeze(
              result.detail.options.map((entry) => Object.freeze({ ...entry })),
            ),
            unresolvedPrompts: Object.freeze(
              result.detail.unresolvedPrompts.map((entry) =>
                Object.freeze({ ...entry }),
              ),
            ),
            issues: freezeValidationIssues(result.detail.issues),
          }),
        }),
  }) as RedactedPreviewResult;
}
