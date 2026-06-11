import {
  analyzeCommandTemplatePlaceholders,
  defineCommandSensitivityMetadata,
} from "@commandary/core";
import type {
  CommandSensitivityMetadata,
  OptionDefinition,
  VariableDefinition,
  ValidationIssue,
} from "@commandary/core";

export interface GuidedCommandDefinitions {
  readonly variables?: readonly VariableDefinition[];
  readonly options?: readonly OptionDefinition[];
}

export interface GuidedCommandDefinitionState {
  readonly variables: readonly VariableDefinition[];
  readonly options?: readonly OptionDefinition[];
  readonly sensitivity: CommandSensitivityMetadata;
}

export interface GuidedCommandDefinitionSummary {
  readonly detectedPlaceholderCount: number;
  readonly variableCount: number;
  readonly variableDefaultCount: number;
  readonly emptyVariableDefaultCount: number;
  readonly sensitiveVariableCount: number;
  readonly optionCount: number;
  readonly booleanOptionCount: number;
  readonly choiceOptionCount: number;
}

export function createGuidedCommandDefinitionState(
  definitions: GuidedCommandDefinitions | undefined,
): GuidedCommandDefinitionState {
  const variables = [...(definitions?.variables ?? [])];
  const options = definitions?.options === undefined
    ? undefined
    : [...definitions.options];
  const sensitiveVariableNames = variables
    .filter((variable) => variable.sensitivity.kind === "sensitive")
    .map((variable) => variable.name);

  return {
    variables,
    ...(options === undefined ? {} : { options }),
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames,
    }),
  };
}

export function createGuidedCommandDefinitionSummary(input: {
  readonly commandTemplate: string;
  readonly variables: readonly VariableDefinition[];
  readonly options?: readonly OptionDefinition[];
}): GuidedCommandDefinitionSummary {
  const placeholderAnalysis = analyzeCommandTemplatePlaceholders(
    input.commandTemplate,
  );
  const options = input.options ?? [];

  return {
    detectedPlaceholderCount: placeholderAnalysis.references.length,
    variableCount: input.variables.length,
    variableDefaultCount: input.variables.filter(
      (variable) => variable.defaultValue.kind === "literal",
    ).length,
    emptyVariableDefaultCount: input.variables.filter(
      (variable) =>
        variable.defaultValue.kind === "literal" &&
        variable.defaultValue.value.length === 0,
    ).length,
    sensitiveVariableCount: input.variables.filter(
      (variable) => variable.sensitivity.kind === "sensitive",
    ).length,
    optionCount: options.length,
    booleanOptionCount: options.filter((option) => option.type === "boolean")
      .length,
    choiceOptionCount: options.filter((option) => option.type === "choice")
      .length,
  };
}

export function definitionSummaryOutputLines(
  summary: GuidedCommandDefinitionSummary,
): readonly string[] {
  return [
    `Detected placeholders: ${summary.detectedPlaceholderCount}`,
    `Variables: ${summary.variableCount}`,
    `Variable defaults: ${summary.variableDefaultCount}`,
    `Empty variable defaults: ${summary.emptyVariableDefaultCount}`,
    `Sensitive variables: ${summary.sensitiveVariableCount}`,
    `Options: ${summary.optionCount}`,
    `Boolean options: ${summary.booleanOptionCount}`,
    `Choice options: ${summary.choiceOptionCount}`,
  ];
}

export function safeValidationIssueLines(
  lead: string,
  issues: readonly ValidationIssue[],
): readonly string[] {
  const firstIssue = issues[0];

  return [
    lead,
    `Validation issue: ${firstIssue?.code ?? "unknown"}`,
    `Validation message: ${firstIssue?.message ?? "Validation failed."}`,
  ];
}
