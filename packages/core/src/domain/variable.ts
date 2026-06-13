export type VariableName = string;

export type VariableType = "text";

export interface NoVariableDefault {
  readonly kind: "not-provided";
}

export interface LiteralVariableDefault {
  readonly kind: "literal";
  readonly value: string;
}

export type SecretId = string;
export type VaultId = string;

export interface SecretReferenceVariableDefault {
  readonly kind: "secret-reference";
  readonly secretId: SecretId;
  readonly alias?: string;
  readonly vaultId?: VaultId;
  readonly scope?: string;
}

export type VariableDefaultValue =
  | NoVariableDefault
  | LiteralVariableDefault
  | SecretReferenceVariableDefault;

export interface NotSensitiveVariableMarker {
  readonly kind: "not-sensitive";
}

export interface SensitiveVariableMarker {
  readonly kind: "sensitive";
  readonly label?: string;
}

export type VariableSensitivity =
  | NotSensitiveVariableMarker
  | SensitiveVariableMarker;

export interface VariablePromptNotNeeded {
  readonly kind: "not-needed";
}

export interface VariablePromptNeeded {
  readonly kind: "prompt-needed";
  readonly label?: string;
}

export type VariablePromptRequirement =
  | VariablePromptNotNeeded
  | VariablePromptNeeded;

export interface VariableDefinition {
  readonly name: VariableName;
  readonly type: VariableType;
  readonly label?: string;
  readonly description?: string;
  readonly defaultValue: VariableDefaultValue;
  readonly sensitivity: VariableSensitivity;
  readonly prompt: VariablePromptRequirement;
}

export interface VariableDefinitionInput {
  readonly name: VariableName;
  readonly type?: VariableType;
  readonly label?: string;
  readonly description?: string;
  readonly defaultValue?: VariableDefaultValue;
  readonly sensitivity?: VariableSensitivity;
  readonly prompt?: VariablePromptRequirement;
}

export interface SensitiveVariableMarkerInput {
  readonly label?: string;
}

export interface VariablePromptNeededInput {
  readonly label?: string;
}

export interface SecretReferenceVariableDefaultInput {
  readonly secretId: SecretId;
  readonly alias?: string;
  readonly vaultId?: VaultId;
  readonly scope?: string;
}

export const noVariableDefault = {
  kind: "not-provided",
} as const satisfies NoVariableDefault;

export const notSensitiveVariable = {
  kind: "not-sensitive",
} as const satisfies NotSensitiveVariableMarker;

export const variablePromptNotNeeded = {
  kind: "not-needed",
} as const satisfies VariablePromptNotNeeded;

export function literalVariableDefault(value: string): LiteralVariableDefault {
  return {
    kind: "literal",
    value,
  };
}

export function secretReferenceVariableDefault(
  input: SecretReferenceVariableDefaultInput,
): SecretReferenceVariableDefault {
  return {
    kind: "secret-reference",
    secretId: input.secretId,
    ...(input.alias === undefined ? {} : { alias: input.alias }),
    ...(input.vaultId === undefined ? {} : { vaultId: input.vaultId }),
    ...(input.scope === undefined ? {} : { scope: input.scope }),
  };
}

export function sensitiveVariableMarker(
  input: SensitiveVariableMarkerInput = {},
): SensitiveVariableMarker {
  return {
    kind: "sensitive",
    ...(input.label === undefined ? {} : { label: input.label }),
  };
}

export function variablePromptNeeded(
  input: VariablePromptNeededInput = {},
): VariablePromptNeeded {
  return {
    kind: "prompt-needed",
    ...(input.label === undefined ? {} : { label: input.label }),
  };
}

export function defineVariable(
  input: VariableDefinitionInput,
): VariableDefinition {
  return {
    name: input.name,
    type: input.type ?? "text",
    ...(input.label === undefined ? {} : { label: input.label }),
    ...(input.description === undefined ? {} : { description: input.description }),
    defaultValue: input.defaultValue ?? noVariableDefault,
    sensitivity: input.sensitivity ?? notSensitiveVariable,
    prompt: input.prompt ?? variablePromptNotNeeded,
  };
}
