import type { CommandId, CommandRecord } from "../domain/command.ts";
import type { VariableDefinition, VariableName } from "../domain/variable.ts";
import { validateCommandRecord } from "../validation/command.ts";
import type { ValidationIssue, ValidationResult } from "../validation/result.ts";
import { isValidVariableName } from "../validation/variable.ts";

export const VARIABLE_REDACTION_MARKER = "[REDACTED]" as const;

export type VariableResolutionMaterializationMode =
  | "preview"
  | "materialize-for-copy"
  | "materialize-for-run";

export type VariableResolutionStatus = "resolved" | "blocked";

export type VariableResolutionStatusCode =
  | "variable_resolution.resolved.preview"
  | "variable_resolution.resolved.materialized"
  | "variable_resolution.blocked";

export type VariableResolutionIssueSeverity = "error" | "warning";

export type VariableResolutionIssueCategory =
  | "validation"
  | "placeholder"
  | "provided-value"
  | "variable";

export type VariableResolutionValueSource =
  | "provided"
  | "literal-default"
  | "missing"
  | "invalid-provided";

export type MaterializedCommandTextStatus =
  | "not-requested"
  | "available"
  | "blocked";

export interface VariableResolutionIssue {
  readonly code: string;
  readonly severity: VariableResolutionIssueSeverity;
  readonly category: VariableResolutionIssueCategory;
  readonly path: string;
  readonly message: string;
  readonly variableName?: VariableName;
  readonly validationIssueCode?: string;
}

export interface ValidCommandTemplatePlaceholder {
  readonly kind: "placeholder";
  readonly rawText: string;
  readonly variableName: VariableName;
  readonly startIndex: number;
  readonly endIndex: number;
}

export interface InvalidCommandTemplatePlaceholder {
  readonly kind: "invalid-placeholder";
  readonly rawText: string;
  readonly normalizedName: string;
  readonly startIndex: number;
  readonly endIndex: number;
}

export type CommandTemplatePlaceholder =
  | ValidCommandTemplatePlaceholder
  | InvalidCommandTemplatePlaceholder;

export interface CommandTemplatePlaceholderExtractionResult {
  readonly commandTemplate: string;
  readonly placeholders: readonly CommandTemplatePlaceholder[];
  readonly issues: readonly VariableResolutionIssue[];
}

export interface VariableResolutionEntry {
  readonly name: VariableName;
  readonly placeholderCount: number;
  readonly sensitive: boolean;
  readonly promptNeeded: boolean;
  readonly valueSource: VariableResolutionValueSource;
  readonly valueAvailable: boolean;
  readonly redactedPreviewValue?: string;
  readonly materialized: boolean;
  readonly materializationRequiresConfirmation: boolean;
}

export interface MissingVariableResolution {
  readonly name: VariableName;
  readonly sensitive: boolean;
  readonly promptNeeded: boolean;
}

export interface SensitiveVariableResolutionMetadata {
  readonly name: VariableName;
  readonly placeholderCount: number;
  readonly valueAvailable: boolean;
  readonly materialized: boolean;
  readonly materializationRequiresConfirmation: boolean;
}

export interface VariableResolutionValidationSummary {
  readonly command: ValidationResult;
}

export interface BaseVariableResolutionResult {
  readonly status: VariableResolutionStatus;
  readonly statusCode: VariableResolutionStatusCode;
  readonly statusMessage: string;
  readonly commandId: CommandId;
  readonly materializationMode: VariableResolutionMaterializationMode;
  readonly originalCommandTemplate: string;
  readonly redactedCommandPreview: string;
  readonly materializedCommandTextStatus: MaterializedCommandTextStatus;
  readonly variables: readonly VariableResolutionEntry[];
  readonly missingVariables: readonly MissingVariableResolution[];
  readonly sensitiveVariables: readonly SensitiveVariableResolutionMetadata[];
  readonly unusedProvidedValueNames: readonly string[];
  readonly issues: readonly VariableResolutionIssue[];
  readonly validation: VariableResolutionValidationSummary;
  readonly sensitiveValuesMaterialized: boolean;
  readonly safeToLog: boolean;
  readonly previewContainsRedactions: boolean;
  readonly previewContainsUnresolvedPlaceholders: boolean;
}

export interface ResolvedVariableResolutionResult
  extends BaseVariableResolutionResult {
  readonly status: "resolved";
  readonly statusCode:
    | "variable_resolution.resolved.preview"
    | "variable_resolution.resolved.materialized";
  readonly materializedCommandTextStatus: "not-requested" | "available";
  readonly materializedCommandText?: string;
}

export interface BlockedVariableResolutionResult
  extends BaseVariableResolutionResult {
  readonly status: "blocked";
  readonly statusCode: "variable_resolution.blocked";
  readonly materializedCommandTextStatus: "not-requested" | "blocked";
}

export type VariableResolutionResult =
  | ResolvedVariableResolutionResult
  | BlockedVariableResolutionResult;

export interface CommandVariableResolutionInput {
  readonly command: CommandRecord;
  readonly providedValues?: Readonly<Record<string, unknown>>;
  readonly materializationMode: VariableResolutionMaterializationMode;
}

interface VariableResolutionIssueInput {
  readonly code: string;
  readonly severity?: VariableResolutionIssueSeverity;
  readonly category: VariableResolutionIssueCategory;
  readonly path: string;
  readonly message: string;
  readonly variableName?: VariableName;
  readonly validationIssueCode?: string;
}

interface VariableLookup {
  readonly byName: ReadonlyMap<VariableName, VariableDefinition>;
  readonly duplicateNames: readonly VariableName[];
}

interface InternalVariableState {
  readonly name: VariableName;
  readonly placeholderCount: number;
  readonly variable: VariableDefinition;
  readonly sensitive: boolean;
  readonly promptNeeded: boolean;
  readonly valueSource: VariableResolutionValueSource;
  readonly valueAvailable: boolean;
  readonly value?: string;
}

interface TemplateReplacementResult {
  readonly text: string;
  readonly containsUnresolvedPlaceholders: boolean;
}

const MATERIALIZATION_MODES = [
  "preview",
  "materialize-for-copy",
  "materialize-for-run",
] as const satisfies readonly VariableResolutionMaterializationMode[];

export function extractCommandTemplatePlaceholders(
  commandTemplate: string,
  path = "$.commandTemplate",
): CommandTemplatePlaceholderExtractionResult {
  const placeholders: CommandTemplatePlaceholder[] = [];
  const issues: VariableResolutionIssue[] = [];
  let index = 0;

  while (index < commandTemplate.length) {
    if (commandTemplate.startsWith("{{{{", index)) {
      const escapedEnd = commandTemplate.indexOf("}}}}", index + 4);
      if (escapedEnd === -1) {
        issues.push(
          createResolutionIssue({
            code: "variable_resolution.placeholder.escape.malformed",
            category: "placeholder",
            path,
            message: "Escaped literal placeholder syntax is malformed.",
          }),
        );
        break;
      }

      index = escapedEnd + 4;
      continue;
    }

    if (!commandTemplate.startsWith("{{", index)) {
      index += 1;
      continue;
    }

    const placeholderEnd = commandTemplate.indexOf("}}", index + 2);
    if (placeholderEnd === -1) {
      issues.push(
        createResolutionIssue({
          code: "variable_resolution.placeholder.malformed",
          category: "placeholder",
          path,
          message: "Placeholder syntax is malformed.",
        }),
      );
      break;
    }

    const rawText = commandTemplate.slice(index, placeholderEnd + 2);
    const rawName = commandTemplate.slice(index + 2, placeholderEnd);
    const normalizedName = rawName.trim();
    const startIndex = index;
    const endIndex = placeholderEnd + 2;

    if (isValidVariableName(normalizedName)) {
      placeholders.push(
        freezeValidPlaceholder({
          kind: "placeholder",
          rawText,
          variableName: normalizedName,
          startIndex,
          endIndex,
        }),
      );
    } else {
      placeholders.push(
        freezeInvalidPlaceholder({
          kind: "invalid-placeholder",
          rawText,
          normalizedName,
          startIndex,
          endIndex,
        }),
      );
      issues.push(
        createResolutionIssue({
          code: "variable_resolution.placeholder.name.invalid",
          category: "placeholder",
          path,
          message: "Placeholder name must match the variable name format.",
        }),
      );
    }

    index = endIndex;
  }

  return Object.freeze({
    commandTemplate,
    placeholders: Object.freeze([...placeholders]),
    issues: Object.freeze([...issues]),
  });
}

export function resolveCommandVariables(
  input: CommandVariableResolutionInput,
): VariableResolutionResult {
  const commandValidation = validateCommandRecord(input.command);
  const validation = freezeValidationSummary(commandValidation);
  const commandId = resolveCommandId(input.command);
  const commandTemplate = resolveCommandTemplate(input.command);
  const materializationModeValid = isMaterializationMode(
    input.materializationMode,
  );
  const materializationMode = materializationModeValid
    ? input.materializationMode
    : "preview";
  const materializationRequested = materializationMode !== "preview";
  const extraction = extractCommandTemplatePlaceholders(
    commandTemplate,
    "$.command.commandTemplate",
  );
  const declaredVariables = readDeclaredVariables(input.command);
  const variableLookup = createVariableLookup(declaredVariables);
  const sensitiveVariableNames = collectSensitiveVariableNames(
    input.command,
    declaredVariables,
  );
  const referencedVariableCounts = countReferencedVariables(
    extraction.placeholders,
  );
  const issues: VariableResolutionIssue[] = [];

  if (!commandValidation.valid) {
    issues.push(...createCommandValidationIssues(commandValidation));
  }

  if (!materializationModeValid) {
    issues.push(
      createResolutionIssue({
        code: "variable_resolution.materialization_mode.unsupported",
        category: "validation",
        path: "$.materializationMode",
        message:
          "Materialization mode must be preview, materialize-for-copy, or materialize-for-run.",
      }),
    );
  }

  issues.push(...extraction.issues);
  issues.push(...createDuplicateVariableIssues(variableLookup.duplicateNames));
  issues.push(
    ...createUnknownPlaceholderIssues(
      referencedVariableCounts,
      variableLookup.byName,
    ),
  );

  const variableStates = resolveReferencedVariableStates({
    referencedVariableCounts,
    variableLookup,
    sensitiveVariableNames,
    providedValues: input.providedValues ?? {},
    issues,
  });

  const providedValueMetadata = collectProvidedValueMetadata({
    providedValues: input.providedValues ?? {},
    referencedVariableCounts,
    variableLookup,
  });
  issues.push(...providedValueMetadata.issues);

  const blocked = issues.some((issue) => issue.severity === "error");
  const redactedPreview = replaceTemplatePlaceholders({
    commandTemplate,
    placeholders: extraction.placeholders,
    variableStates,
    materialize: false,
  });
  const materialized =
    !blocked && materializationRequested
      ? replaceTemplatePlaceholders({
          commandTemplate,
          placeholders: extraction.placeholders,
          variableStates,
          materialize: true,
        }).text
      : undefined;
  const sensitiveValuesMaterialized =
    materialized !== undefined &&
    Array.from(variableStates.values()).some(
      (state) => state.sensitive && state.valueAvailable,
    );
  const materializedVariableEntries =
    materialized !== undefined
      ? Array.from(variableStates.values()).filter((state) => state.valueAvailable)
      : [];
  const materializedVariableNames = new Set(
    materializedVariableEntries.map((entry) => entry.name),
  );

  const base = {
    commandId,
    materializationMode,
    originalCommandTemplate: commandTemplate,
    redactedCommandPreview: redactedPreview.text,
    variables: freezeVariableEntries(variableStates, materializedVariableNames),
    missingVariables: freezeMissingVariables(variableStates),
    sensitiveVariables: freezeSensitiveVariables(
      variableStates,
      materializedVariableNames,
    ),
    unusedProvidedValueNames: Object.freeze([
      ...providedValueMetadata.unusedProvidedValueNames,
    ]),
    issues: freezeIssues(issues),
    validation,
    sensitiveValuesMaterialized,
    safeToLog: !sensitiveValuesMaterialized,
    previewContainsRedactions: Array.from(variableStates.values()).some(
      (state) => state.sensitive,
    ),
    previewContainsUnresolvedPlaceholders:
      redactedPreview.containsUnresolvedPlaceholders,
  } as const;

  if (blocked) {
    return freezeVariableResolutionResult({
      status: "blocked",
      statusCode: "variable_resolution.blocked",
      statusMessage:
        "Variable resolution is blocked by validation or placeholder issues.",
      materializedCommandTextStatus: materializationRequested
        ? "blocked"
        : "not-requested",
      ...base,
    });
  }

  if (materialized !== undefined) {
    return freezeVariableResolutionResult({
      status: "resolved",
      statusCode: "variable_resolution.resolved.materialized",
      statusMessage:
        "Variable resolution completed with explicit materialized command text.",
      materializedCommandTextStatus: "available",
      materializedCommandText: materialized,
      ...base,
    });
  }

  return freezeVariableResolutionResult({
    status: "resolved",
    statusCode: "variable_resolution.resolved.preview",
    statusMessage:
      "Variable resolution completed with redacted preview data.",
    materializedCommandTextStatus: "not-requested",
    ...base,
  });
}

function resolveCommandId(command: CommandRecord): CommandId {
  const candidate = (command as { readonly id?: unknown }).id;
  return typeof candidate === "string" ? candidate : "";
}

function resolveCommandTemplate(command: CommandRecord): string {
  const candidate = (command as { readonly commandTemplate?: unknown })
    .commandTemplate;
  return typeof candidate === "string" ? candidate : "";
}

function isMaterializationMode(
  mode: unknown,
): mode is VariableResolutionMaterializationMode {
  return (
    typeof mode === "string" &&
    (MATERIALIZATION_MODES as readonly string[]).includes(mode)
  );
}

function readDeclaredVariables(
  command: CommandRecord,
): readonly VariableDefinition[] {
  const variables = (command as { readonly variables?: unknown }).variables;

  if (!Array.isArray(variables)) {
    return Object.freeze([]);
  }

  return Object.freeze(variables.filter(isUsableVariableDefinition));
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

function createVariableLookup(
  variables: readonly VariableDefinition[],
): VariableLookup {
  const byName = new Map<VariableName, VariableDefinition>();
  const duplicateNames: VariableName[] = [];

  variables.forEach((variable) => {
    if (byName.has(variable.name)) {
      duplicateNames.push(variable.name);
      return;
    }

    byName.set(variable.name, variable);
  });

  return {
    byName,
    duplicateNames: Object.freeze([...duplicateNames]),
  };
}

function collectSensitiveVariableNames(
  command: CommandRecord,
  variables: readonly VariableDefinition[],
): ReadonlySet<VariableName> {
  const sensitiveNames = new Set<VariableName>();

  variables.forEach((variable) => {
    if (variable.sensitivity.kind === "sensitive") {
      sensitiveNames.add(variable.name);
    }
  });

  const sensitivity = (command as {
    readonly sensitivity?: { readonly sensitiveVariableNames?: unknown };
  }).sensitivity;
  const sensitivityNames = sensitivity?.sensitiveVariableNames;

  if (Array.isArray(sensitivityNames)) {
    sensitivityNames.forEach((variableName) => {
      if (
        typeof variableName === "string" &&
        isValidVariableName(variableName)
      ) {
        sensitiveNames.add(variableName);
      }
    });
  }

  return sensitiveNames;
}

function countReferencedVariables(
  placeholders: readonly CommandTemplatePlaceholder[],
): ReadonlyMap<VariableName, number> {
  const counts = new Map<VariableName, number>();

  placeholders.forEach((placeholder) => {
    if (placeholder.kind !== "placeholder") {
      return;
    }

    counts.set(
      placeholder.variableName,
      (counts.get(placeholder.variableName) ?? 0) + 1,
    );
  });

  return counts;
}

function resolveReferencedVariableStates(input: {
  readonly referencedVariableCounts: ReadonlyMap<VariableName, number>;
  readonly variableLookup: VariableLookup;
  readonly sensitiveVariableNames: ReadonlySet<VariableName>;
  readonly providedValues: Readonly<Record<string, unknown>>;
  readonly issues: VariableResolutionIssue[];
}): ReadonlyMap<VariableName, InternalVariableState> {
  const states = new Map<VariableName, InternalVariableState>();

  input.referencedVariableCounts.forEach((placeholderCount, variableName) => {
    const variable = input.variableLookup.byName.get(variableName);

    if (variable === undefined) {
      return;
    }

    const state = resolveVariableState({
      variable,
      placeholderCount,
      sensitive: input.sensitiveVariableNames.has(variableName),
      providedValues: input.providedValues,
      issues: input.issues,
    });
    states.set(variableName, state);
  });

  return states;
}

function resolveVariableState(input: {
  readonly variable: VariableDefinition;
  readonly placeholderCount: number;
  readonly sensitive: boolean;
  readonly providedValues: Readonly<Record<string, unknown>>;
  readonly issues: VariableResolutionIssue[];
}): InternalVariableState {
  const providedValueExists = Object.prototype.hasOwnProperty.call(
    input.providedValues,
    input.variable.name,
  );
  const promptNeeded = input.variable.prompt.kind === "prompt-needed";

  if (providedValueExists) {
    const providedValue = input.providedValues[input.variable.name];

    if (typeof providedValue === "string") {
      return {
        name: input.variable.name,
        placeholderCount: input.placeholderCount,
        variable: input.variable,
        sensitive: input.sensitive,
        promptNeeded,
        valueSource: "provided",
        valueAvailable: true,
        value: providedValue,
      };
    }

    input.issues.push(
      createResolutionIssue({
        code: "variable_resolution.provided_value.type",
        category: "provided-value",
        path: `$.providedValues.${input.variable.name}`,
        message: "Provided variable value must be a string.",
        variableName: input.variable.name,
      }),
    );

    return {
      name: input.variable.name,
      placeholderCount: input.placeholderCount,
      variable: input.variable,
      sensitive: input.sensitive,
      promptNeeded,
      valueSource: "invalid-provided",
      valueAvailable: false,
    };
  }

  if (input.variable.defaultValue.kind === "literal") {
    return {
      name: input.variable.name,
      placeholderCount: input.placeholderCount,
      variable: input.variable,
      sensitive: input.sensitive,
      promptNeeded,
      valueSource: "literal-default",
      valueAvailable: true,
      value: input.variable.defaultValue.value,
    };
  }

  input.issues.push(
    createResolutionIssue({
      code: "variable_resolution.variable.missing",
      category: "variable",
      path: "$.command.variables",
      message: "Referenced variable has no provided value or literal default.",
      variableName: input.variable.name,
    }),
  );

  return {
    name: input.variable.name,
    placeholderCount: input.placeholderCount,
    variable: input.variable,
    sensitive: input.sensitive,
    promptNeeded,
    valueSource: "missing",
    valueAvailable: false,
  };
}

function collectProvidedValueMetadata(input: {
  readonly providedValues: Readonly<Record<string, unknown>>;
  readonly referencedVariableCounts: ReadonlyMap<VariableName, number>;
  readonly variableLookup: VariableLookup;
}): {
  readonly unusedProvidedValueNames: readonly string[];
  readonly issues: readonly VariableResolutionIssue[];
} {
  const unusedProvidedValueNames: string[] = [];
  const issues: VariableResolutionIssue[] = [];

  Object.entries(input.providedValues).forEach(([name, value]) => {
    if (!isValidVariableName(name)) {
      issues.push(
        createResolutionIssue({
          code: "variable_resolution.provided_value.name.invalid",
          category: "provided-value",
          path: "$.providedValues",
          message: "Provided value name must match the variable name format.",
          severity: "warning",
        }),
      );
      return;
    }

    const declared = input.variableLookup.byName.has(name);
    const referenced = input.referencedVariableCounts.has(name);

    if (!referenced) {
      unusedProvidedValueNames.push(name);
    }

    if (!declared) {
      issues.push(
        createResolutionIssue({
          code: "variable_resolution.provided_value.undeclared",
          category: "provided-value",
          path: `$.providedValues.${name}`,
          message: "Provided value references a variable that is not declared.",
          severity: "warning",
          variableName: name,
        }),
      );
    } else if (!referenced) {
      issues.push(
        createResolutionIssue({
          code: "variable_resolution.provided_value.unused",
          category: "provided-value",
          path: `$.providedValues.${name}`,
          message: "Provided variable value was not used by this template.",
          severity: "warning",
          variableName: name,
        }),
      );
    }

    if (!referenced && typeof value !== "string") {
      issues.push(
        createResolutionIssue({
          code: "variable_resolution.provided_value.type",
          category: "provided-value",
          path: `$.providedValues.${name}`,
          message: "Provided variable value must be a string.",
          severity: "warning",
          variableName: name,
        }),
      );
    }
  });

  return {
    unusedProvidedValueNames: Object.freeze([...unusedProvidedValueNames]),
    issues: freezeIssues(issues),
  };
}

function createCommandValidationIssues(
  validation: ValidationResult,
): readonly VariableResolutionIssue[] {
  if (validation.valid) {
    return [];
  }

  return validation.issues.map((issue) =>
    createResolutionIssue({
      code: "variable_resolution.command.validation",
      category: "validation",
      path: issue.path,
      message: "Command data failed validation before variable resolution.",
      validationIssueCode: issue.code,
    }),
  );
}

function createDuplicateVariableIssues(
  duplicateNames: readonly VariableName[],
): readonly VariableResolutionIssue[] {
  return duplicateNames.map((name) =>
    createResolutionIssue({
      code: "variable_resolution.variable.duplicate",
      category: "variable",
      path: "$.command.variables",
      message: "Command declares the same variable name more than once.",
      variableName: name,
    }),
  );
}

function createUnknownPlaceholderIssues(
  referencedVariableCounts: ReadonlyMap<VariableName, number>,
  declaredVariables: ReadonlyMap<VariableName, VariableDefinition>,
): readonly VariableResolutionIssue[] {
  const issues: VariableResolutionIssue[] = [];

  referencedVariableCounts.forEach((_count, variableName) => {
    if (declaredVariables.has(variableName)) {
      return;
    }

    issues.push(
      createResolutionIssue({
        code: "variable_resolution.placeholder.unknown",
        category: "placeholder",
        path: "$.command.commandTemplate",
        message: "Placeholder references a variable that is not declared.",
        variableName,
      }),
    );
  });

  return freezeIssues(issues);
}

function replaceTemplatePlaceholders(input: {
  readonly commandTemplate: string;
  readonly placeholders: readonly CommandTemplatePlaceholder[];
  readonly variableStates: ReadonlyMap<VariableName, InternalVariableState>;
  readonly materialize: boolean;
}): TemplateReplacementResult {
  let cursor = 0;
  let text = "";
  let containsUnresolvedPlaceholders = false;

  input.placeholders.forEach((placeholder) => {
    text += input.commandTemplate.slice(cursor, placeholder.startIndex);

    if (placeholder.kind === "invalid-placeholder") {
      text += placeholder.rawText;
      containsUnresolvedPlaceholders = true;
      cursor = placeholder.endIndex;
      return;
    }

    const state = input.variableStates.get(placeholder.variableName);

    if (state === undefined) {
      text += placeholder.rawText;
      containsUnresolvedPlaceholders = true;
      cursor = placeholder.endIndex;
      return;
    }

    if (!state.valueAvailable) {
      text += state.sensitive ? VARIABLE_REDACTION_MARKER : placeholder.rawText;
      containsUnresolvedPlaceholders = true;
      cursor = placeholder.endIndex;
      return;
    }

    if (!input.materialize && state.sensitive) {
      text += VARIABLE_REDACTION_MARKER;
      cursor = placeholder.endIndex;
      return;
    }

    text += state.value ?? "";
    cursor = placeholder.endIndex;
  });

  text += input.commandTemplate.slice(cursor);

  return {
    text: unescapeEscapedLiteralPlaceholders(text),
    containsUnresolvedPlaceholders,
  };
}

function unescapeEscapedLiteralPlaceholders(commandTemplate: string): string {
  return commandTemplate.replace(/\{\{\{\{([\s\S]*?)\}\}\}\}/gu, "{{$1}}");
}

function freezeVariableEntries(
  variableStates: ReadonlyMap<VariableName, InternalVariableState>,
  materializedVariableNames: ReadonlySet<VariableName>,
): readonly VariableResolutionEntry[] {
  return Object.freeze(
    Array.from(variableStates.values()).map((state) =>
      Object.freeze({
        name: state.name,
        placeholderCount: state.placeholderCount,
        sensitive: state.sensitive,
        promptNeeded: state.promptNeeded,
        valueSource: state.valueSource,
        valueAvailable: state.valueAvailable,
        ...(state.valueAvailable
          ? {
              redactedPreviewValue: state.sensitive
                ? VARIABLE_REDACTION_MARKER
                : (state.value ?? ""),
            }
          : {}),
        materialized: materializedVariableNames.has(state.name),
        materializationRequiresConfirmation: state.sensitive,
      }),
    ),
  );
}

function freezeMissingVariables(
  variableStates: ReadonlyMap<VariableName, InternalVariableState>,
): readonly MissingVariableResolution[] {
  return Object.freeze(
    Array.from(variableStates.values())
      .filter((state) => state.valueSource === "missing")
      .map((state) =>
        Object.freeze({
          name: state.name,
          sensitive: state.sensitive,
          promptNeeded: state.promptNeeded,
        }),
      ),
  );
}

function freezeSensitiveVariables(
  variableStates: ReadonlyMap<VariableName, InternalVariableState>,
  materializedVariableNames: ReadonlySet<VariableName>,
): readonly SensitiveVariableResolutionMetadata[] {
  return Object.freeze(
    Array.from(variableStates.values())
      .filter((state) => state.sensitive)
      .map((state) =>
        Object.freeze({
          name: state.name,
          placeholderCount: state.placeholderCount,
          valueAvailable: state.valueAvailable,
          materialized: materializedVariableNames.has(state.name),
          materializationRequiresConfirmation: true,
        }),
      ),
  );
}

function freezeValidationSummary(
  command: ValidationResult,
): VariableResolutionValidationSummary {
  return Object.freeze({ command });
}

function createResolutionIssue(
  input: VariableResolutionIssueInput,
): VariableResolutionIssue {
  return Object.freeze({
    code: input.code,
    severity: input.severity ?? "error",
    category: input.category,
    path: input.path,
    message: input.message,
    ...(input.variableName === undefined
      ? {}
      : { variableName: input.variableName }),
    ...(input.validationIssueCode === undefined
      ? {}
      : { validationIssueCode: input.validationIssueCode }),
  });
}

function freezeIssues(
  issues: readonly VariableResolutionIssue[],
): readonly VariableResolutionIssue[] {
  return Object.freeze(issues.map((issue) => createResolutionIssue(issue)));
}

function freezeValidPlaceholder(
  placeholder: ValidCommandTemplatePlaceholder,
): ValidCommandTemplatePlaceholder {
  return Object.freeze({ ...placeholder });
}

function freezeInvalidPlaceholder(
  placeholder: InvalidCommandTemplatePlaceholder,
): InvalidCommandTemplatePlaceholder {
  return Object.freeze({ ...placeholder });
}

function freezeVariableResolutionResult(
  result: VariableResolutionResult,
): VariableResolutionResult {
  const materializedCommandText =
    "materializedCommandText" in result
      ? result.materializedCommandText
      : undefined;

  return Object.freeze({
    status: result.status,
    statusCode: result.statusCode,
    statusMessage: result.statusMessage,
    commandId: result.commandId,
    materializationMode: result.materializationMode,
    originalCommandTemplate: result.originalCommandTemplate,
    redactedCommandPreview: result.redactedCommandPreview,
    materializedCommandTextStatus: result.materializedCommandTextStatus,
    ...(materializedCommandText === undefined
      ? {}
      : { materializedCommandText }),
    variables: result.variables,
    missingVariables: result.missingVariables,
    sensitiveVariables: result.sensitiveVariables,
    unusedProvidedValueNames: result.unusedProvidedValueNames,
    issues: result.issues,
    validation: result.validation,
    sensitiveValuesMaterialized: result.sensitiveValuesMaterialized,
    safeToLog: result.safeToLog,
    previewContainsRedactions: result.previewContainsRedactions,
    previewContainsUnresolvedPlaceholders:
      result.previewContainsUnresolvedPlaceholders,
  } as VariableResolutionResult);
}
