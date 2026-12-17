import type { CommandId, CommandRecord } from "../domain/command.ts";
import type {
  VariableDefinition,
  VariableName,
  VariableType,
} from "../domain/variable.ts";
import { validateCommandRecord } from "../validation/command.ts";
import { createValidationIssue } from "../validation/result.ts";
import type { ValidationIssue, ValidationResult } from "../validation/result.ts";
import {
  analyzeCommandTemplatePlaceholders,
  isValidVariableName,
} from "../validation/variable.ts";

export type PromptPlanStatus =
  | "blocked"
  | "prompts-needed"
  | "no-prompts-needed";

export type PromptPlanStatusCode =
  | "prompt_plan.blocked"
  | "prompt_plan.prompts_needed"
  | "prompt_plan.no_prompts_needed";

export type PromptPlanVariablePromptRequirement =
  | "prompt-needed"
  | "not-needed";

export type PromptPlanVariableSensitivity =
  | "not-sensitive"
  | "sensitive";

export type PromptPlanDefaultState =
  | "not-provided"
  | "literal-default-present"
  | "secret-reference-present";

export interface CommandPromptPlanInput {
  readonly command: CommandRecord;
}

export interface PromptPlanSafetyMarkers {
  readonly broadSummarySafeToLog: boolean;
  readonly detailSafeToLog: boolean;
}

export interface PromptPlanBroadSummary {
  readonly status: PromptPlanStatus;
  readonly commandId: CommandId;
  readonly variablePromptEntryCount: number;
  readonly requiredPromptInputCount: number;
  readonly defaultValueProvidedCount: number;
  readonly defaultValueExplicitEmptyCount: number;
  readonly defaultCoveredVariableCount: number;
  readonly referencedVariableCount: number;
  readonly placeholderOccurrenceCount: number;
  readonly escapedLiteralCount: number;
  readonly sensitiveVariableCount: number;
  readonly notSensitiveVariableCount: number;
  readonly issueCount: number;
  readonly blockingIssueCount: number;
  readonly hasDetail: boolean;
  readonly safeToLog: true;
}

export interface PromptPlanVariablePromptEntry {
  readonly kind: "variable";
  readonly variableId: VariableName;
  readonly variableName: VariableName;
  readonly path: string;
  readonly type: VariableType;
  readonly sensitivity: PromptPlanVariableSensitivity;
  readonly promptRequirement: "prompt-needed";
  readonly occurrenceCount: number;
  readonly firstOccurrenceOrder: number;
  readonly defaultState: PromptPlanDefaultState;
  readonly defaultValuePresent: boolean;
  readonly defaultValue?: string;
  readonly defaultValueExplicitEmpty: boolean;
  readonly requiredInputState: "missing";
  readonly label?: string;
  readonly description?: string;
  readonly promptLabel?: string;
}

export interface PromptPlanDefaultCoveredVariableEntry {
  readonly kind: "variable";
  readonly variableId: VariableName;
  readonly variableName: VariableName;
  readonly path: string;
  readonly type: VariableType;
  readonly sensitivity: PromptPlanVariableSensitivity;
  readonly promptRequirement: "not-needed";
  readonly occurrenceCount: number;
  readonly firstOccurrenceOrder: number;
  readonly defaultState: "literal-default-present";
  readonly defaultValuePresent: true;
  readonly defaultValue?: string;
  readonly defaultValueExplicitEmpty: boolean;
  readonly requiredInputState: "not-needed";
  readonly label?: string;
  readonly description?: string;
}

export interface PromptPlanValidationSummary {
  readonly command: ValidationResult;
}

export interface BasePromptPlanResult {
  readonly status: PromptPlanStatus;
  readonly statusCode: PromptPlanStatusCode;
  readonly statusMessage: string;
  readonly commandId: CommandId;
  readonly commandTitle: string;
  readonly broadSummary: PromptPlanBroadSummary;
  readonly variablePrompts: readonly PromptPlanVariablePromptEntry[];
  readonly defaultCoveredVariables: readonly PromptPlanDefaultCoveredVariableEntry[];
  readonly issues: readonly ValidationIssue[];
  readonly validation: PromptPlanValidationSummary;
  readonly safety: PromptPlanSafetyMarkers;
}

export interface BlockedPromptPlanResult extends BasePromptPlanResult {
  readonly status: "blocked";
  readonly statusCode: "prompt_plan.blocked";
}

export interface PromptsNeededPromptPlanResult extends BasePromptPlanResult {
  readonly status: "prompts-needed";
  readonly statusCode: "prompt_plan.prompts_needed";
}

export interface NoPromptsNeededPromptPlanResult extends BasePromptPlanResult {
  readonly status: "no-prompts-needed";
  readonly statusCode: "prompt_plan.no_prompts_needed";
}

export type PromptPlanResult =
  | BlockedPromptPlanResult
  | PromptsNeededPromptPlanResult
  | NoPromptsNeededPromptPlanResult;

interface VariableDefinitionEntry {
  readonly variable: VariableDefinition;
  readonly path: string;
}

export function planCommandPrompts(
  input: CommandPromptPlanInput,
): PromptPlanResult {
  const commandValidation = validateCommandRecord(input.command);
  const commandId = readCommandId(input.command);
  const commandTitle = readCommandTitle(input.command);
  const commandTemplate = readCommandTemplate(input.command);
  const placeholderAnalysis = analyzeCommandTemplatePlaceholders(
    commandTemplate,
    "$.command.commandTemplate",
  );
  const variables = readVariableDefinitionEntries(input.command);
  const variablesByName = createVariableDefinitionIndex(variables);
  const issues = [...commandValidation.issues];
  const referencedVariables: VariableDefinition[] = [];
  const variablePrompts: PromptPlanVariablePromptEntry[] = [];
  const defaultCoveredVariables: PromptPlanDefaultCoveredVariableEntry[] = [];

  placeholderAnalysis.references.forEach((reference) => {
    const entry = variablesByName.get(reference.name);
    if (entry === undefined) {
      return;
    }

    referencedVariables.push(entry.variable);
    if (entry.variable.prompt.kind === "prompt-needed") {
      variablePrompts.push(
        createVariablePromptEntry({
          entry,
          occurrenceCount: reference.occurrenceCount,
          firstOccurrenceOrder: reference.firstOccurrenceOrder,
        }),
      );
      return;
    }

    if (entry.variable.defaultValue.kind === "secret-reference") {
      issues.push(
        createValidationIssue({
          code: "prompt_plan.secret_reference.unavailable",
          path: `${entry.path}.defaultValue`,
          category: "default",
          affectedKind: "default",
          blocks: ["prompt-planning", "redacted-preview"],
          safeToLog: false,
          message: "This default requires secret resolution, which is unavailable.",
        }),
      );
      return;
    }

    if (entry.variable.defaultValue.kind === "literal") {
      defaultCoveredVariables.push(
        createDefaultCoveredVariableEntry({
          entry,
          occurrenceCount: reference.occurrenceCount,
          firstOccurrenceOrder: reference.firstOccurrenceOrder,
        }),
      );
    }
  });

  const blocked = issues.some((issue) => issue.severity === "error");
  const status = resolvePromptPlanStatus(blocked, variablePrompts);
  const result = {
    status,
    statusCode: resolvePromptPlanStatusCode(status),
    statusMessage: resolvePromptPlanStatusMessage(status),
    commandId,
    commandTitle,
    broadSummary: createBroadSummary({
      status,
      commandId,
      variablePrompts,
      defaultCoveredVariables,
      referencedVariables,
      referencedVariableCount: placeholderAnalysis.references.length,
      placeholderOccurrenceCount: placeholderAnalysis.references.reduce(
        (total, reference) => total + reference.occurrenceCount,
        0,
      ),
      escapedLiteralCount: placeholderAnalysis.escapedLiteralCount,
      issues,
    }),
    variablePrompts,
    defaultCoveredVariables,
    issues,
    validation: Object.freeze({ command: commandValidation }),
    safety: Object.freeze({
      broadSummarySafeToLog: true,
      detailSafeToLog:
        variablePrompts.length === 0 &&
        defaultCoveredVariables.length === 0 &&
        issues.every((issue) => issue.safeToLog),
    }),
  } as const;

  return freezePromptPlanResult(result);
}

function readCommandId(command: CommandRecord): CommandId {
  const candidate = (command as { readonly id?: unknown }).id;
  return typeof candidate === "string" ? candidate : "";
}

function readCommandTitle(command: CommandRecord): string {
  const candidate = (command as { readonly title?: unknown }).title;
  return typeof candidate === "string" ? candidate : "";
}

function readCommandTemplate(command: CommandRecord): string {
  const candidate = (command as { readonly commandTemplate?: unknown })
    .commandTemplate;
  return typeof candidate === "string" ? candidate : "";
}

function readVariableDefinitionEntries(
  command: CommandRecord,
): readonly VariableDefinitionEntry[] {
  const variables = (command as { readonly variables?: unknown }).variables;

  if (!Array.isArray(variables)) {
    return Object.freeze([]);
  }

  return Object.freeze(
    variables.flatMap((variable, index) => {
      if (!isUsableVariableDefinition(variable)) {
        return [];
      }

      return [
        Object.freeze({
          variable,
          path: `$.command.variables[${index}]`,
        }),
      ];
    }),
  );
}

function isUsableVariableDefinition(
  value: unknown,
): value is VariableDefinition {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const variable = value as {
    readonly name?: unknown;
    readonly type?: unknown;
    readonly defaultValue?: unknown;
    readonly sensitivity?: unknown;
    readonly prompt?: unknown;
  };

  return (
    typeof variable.name === "string" &&
    isValidVariableName(variable.name) &&
    variable.type === "text" &&
    typeof variable.defaultValue === "object" &&
    variable.defaultValue !== null &&
    typeof variable.sensitivity === "object" &&
    variable.sensitivity !== null &&
    typeof variable.prompt === "object" &&
    variable.prompt !== null
  );
}

function createVariableDefinitionIndex(
  entries: readonly VariableDefinitionEntry[],
): ReadonlyMap<VariableName, VariableDefinitionEntry> {
  const byName = new Map<VariableName, VariableDefinitionEntry>();

  entries.forEach((entry) => {
    if (byName.has(entry.variable.name)) {
      return;
    }

    byName.set(entry.variable.name, entry);
  });

  return byName;
}

function createVariablePromptEntry(input: {
  readonly entry: VariableDefinitionEntry;
  readonly occurrenceCount: number;
  readonly firstOccurrenceOrder: number;
}): PromptPlanVariablePromptEntry {
  const { variable } = input.entry;

  return Object.freeze({
    kind: "variable",
    variableId: variable.name,
    variableName: variable.name,
    path: input.entry.path,
    type: variable.type,
    sensitivity: variable.sensitivity.kind,
    promptRequirement: "prompt-needed",
    occurrenceCount: input.occurrenceCount,
    firstOccurrenceOrder: input.firstOccurrenceOrder,
    defaultState: defaultState(variable),
    defaultValuePresent: variable.defaultValue.kind !== "not-provided",
    defaultValueExplicitEmpty:
      variable.defaultValue.kind === "literal" &&
      variable.defaultValue.value.length === 0,
    ...(variable.defaultValue.kind === "literal" &&
    variable.sensitivity.kind === "not-sensitive"
      ? { defaultValue: variable.defaultValue.value }
      : {}),
    requiredInputState: "missing",
    ...(variable.label === undefined ? {} : { label: variable.label }),
    ...(variable.description === undefined
      ? {}
      : { description: variable.description }),
    ...(variable.prompt.kind === "prompt-needed" &&
    variable.prompt.label !== undefined
      ? { promptLabel: variable.prompt.label }
      : {}),
  });
}

function createDefaultCoveredVariableEntry(input: {
  readonly entry: VariableDefinitionEntry;
  readonly occurrenceCount: number;
  readonly firstOccurrenceOrder: number;
}): PromptPlanDefaultCoveredVariableEntry {
  const { variable } = input.entry;

  return Object.freeze({
    kind: "variable",
    variableId: variable.name,
    variableName: variable.name,
    path: input.entry.path,
    type: variable.type,
    sensitivity: variable.sensitivity.kind,
    promptRequirement: "not-needed",
    occurrenceCount: input.occurrenceCount,
    firstOccurrenceOrder: input.firstOccurrenceOrder,
    defaultState: "literal-default-present",
    defaultValuePresent: true,
    defaultValueExplicitEmpty:
      variable.defaultValue.kind === "literal" &&
      variable.defaultValue.value.length === 0,
    ...(variable.defaultValue.kind === "literal" &&
    variable.sensitivity.kind === "not-sensitive"
      ? { defaultValue: variable.defaultValue.value }
      : {}),
    requiredInputState: "not-needed",
    ...(variable.label === undefined ? {} : { label: variable.label }),
    ...(variable.description === undefined
      ? {}
      : { description: variable.description }),
  });
}

function defaultState(variable: VariableDefinition): PromptPlanDefaultState {
  if (variable.defaultValue.kind === "secret-reference") {
    return "secret-reference-present";
  }
  return variable.defaultValue.kind === "literal"
    ? "literal-default-present"
    : "not-provided";
}

function resolvePromptPlanStatus(
  blocked: boolean,
  variablePrompts: readonly PromptPlanVariablePromptEntry[],
): PromptPlanStatus {
  if (blocked) {
    return "blocked";
  }

  return variablePrompts.length > 0 ? "prompts-needed" : "no-prompts-needed";
}

function resolvePromptPlanStatusCode(
  status: PromptPlanStatus,
): PromptPlanStatusCode {
  if (status === "blocked") {
    return "prompt_plan.blocked";
  }

  if (status === "prompts-needed") {
    return "prompt_plan.prompts_needed";
  }

  return "prompt_plan.no_prompts_needed";
}

function resolvePromptPlanStatusMessage(status: PromptPlanStatus): string {
  if (status === "blocked") {
    return "Prompt planning is blocked. See the reported issue codes.";
  }

  if (status === "prompts-needed") {
    return "Prompt planning found required prompt inputs.";
  }

  return "Prompt planning completed without required prompt inputs.";
}

function createBroadSummary(input: {
  readonly status: PromptPlanStatus;
  readonly commandId: CommandId;
  readonly variablePrompts: readonly PromptPlanVariablePromptEntry[];
  readonly defaultCoveredVariables: readonly PromptPlanDefaultCoveredVariableEntry[];
  readonly referencedVariables: readonly VariableDefinition[];
  readonly referencedVariableCount: number;
  readonly placeholderOccurrenceCount: number;
  readonly escapedLiteralCount: number;
  readonly issues: readonly ValidationIssue[];
}): PromptPlanBroadSummary {
  return Object.freeze({
    status: input.status,
    commandId: input.commandId,
    variablePromptEntryCount: input.variablePrompts.length,
    requiredPromptInputCount: input.variablePrompts.length,
    defaultValueProvidedCount: input.referencedVariables.filter(
      ({ defaultValue }) => defaultValue.kind !== "not-provided",
    ).length,
    defaultValueExplicitEmptyCount: input.referencedVariables.filter(
      ({ defaultValue }) =>
        defaultValue.kind === "literal" && defaultValue.value.length === 0,
    ).length,
    defaultCoveredVariableCount: input.defaultCoveredVariables.length,
    referencedVariableCount: input.referencedVariableCount,
    placeholderOccurrenceCount: input.placeholderOccurrenceCount,
    escapedLiteralCount: input.escapedLiteralCount,
    sensitiveVariableCount: input.referencedVariables.filter(
      (variable) => variable.sensitivity.kind === "sensitive",
    ).length,
    notSensitiveVariableCount: input.referencedVariables.filter(
      (variable) => variable.sensitivity.kind === "not-sensitive",
    ).length,
    issueCount: input.issues.length,
    blockingIssueCount: input.issues.filter(
      (issue) => issue.severity === "error",
    ).length,
    hasDetail: true,
    safeToLog: true,
  });
}

function freezeIssues(issues: readonly ValidationIssue[]): readonly ValidationIssue[] {
  return Object.freeze([...issues]);
}

function freezeVariablePrompts(
  prompts: readonly PromptPlanVariablePromptEntry[],
): readonly PromptPlanVariablePromptEntry[] {
  return Object.freeze(prompts.map((prompt) => Object.freeze({ ...prompt })));
}

function freezeDefaultCoveredVariables(
  entries: readonly PromptPlanDefaultCoveredVariableEntry[],
): readonly PromptPlanDefaultCoveredVariableEntry[] {
  return Object.freeze(entries.map((entry) => Object.freeze({ ...entry })));
}

function freezePromptPlanResult(
  result: BasePromptPlanResult,
): PromptPlanResult {
  return Object.freeze({
    ...result,
    broadSummary: Object.freeze({ ...result.broadSummary }),
    variablePrompts: freezeVariablePrompts(result.variablePrompts),
    defaultCoveredVariables: freezeDefaultCoveredVariables(
      result.defaultCoveredVariables,
    ),
    issues: freezeIssues(result.issues),
    validation: Object.freeze({ ...result.validation }),
    safety: Object.freeze({ ...result.safety }),
  }) as PromptPlanResult;
}
