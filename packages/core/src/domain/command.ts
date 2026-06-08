import type { EnvironmentMetadata, EnvironmentSource } from "./environment.ts";
import type { OptionDefinition } from "./option.ts";
import { defineSafetyMetadata } from "./safety.ts";
import type { SafetyMetadata } from "./safety.ts";
import type { Tag } from "./tag.ts";
import type { VariableDefinition, VariableName } from "./variable.ts";
import type { WorkspaceAssociation } from "./workspace.ts";

export type CommandId = string;

export interface CommandSensitivityMetadata {
  readonly sensitiveVariableNames: readonly VariableName[];
  readonly notes?: string;
}

export interface CommandSensitivityMetadataInput {
  readonly sensitiveVariableNames?: readonly VariableName[];
  readonly notes?: string;
}

export interface CommandRecord {
  readonly id: CommandId;
  readonly title: string;
  readonly commandTemplate: string;
  readonly description?: string;
  readonly workspace?: WorkspaceAssociation;
  readonly tags: readonly Tag[];
  readonly environment?: EnvironmentMetadata;
  readonly environmentSource?: EnvironmentSource;
  readonly variables: readonly VariableDefinition[];
  readonly options?: readonly OptionDefinition[];
  readonly sensitivity: CommandSensitivityMetadata;
  readonly safety: SafetyMetadata;
}

export interface CommandRecordInput {
  readonly id: CommandId;
  readonly title: string;
  readonly commandTemplate: string;
  readonly description?: string;
  readonly workspace?: WorkspaceAssociation;
  readonly tags?: readonly Tag[];
  readonly environment?: EnvironmentMetadata;
  readonly environmentSource?: EnvironmentSource;
  readonly variables?: readonly VariableDefinition[];
  readonly options?: readonly OptionDefinition[];
  readonly sensitivity?: CommandSensitivityMetadata;
  readonly safety?: SafetyMetadata;
}

export function defineCommandSensitivityMetadata(
  input: CommandSensitivityMetadataInput = {},
): CommandSensitivityMetadata {
  return {
    sensitiveVariableNames: [...(input.sensitiveVariableNames ?? [])],
    ...(input.notes === undefined ? {} : { notes: input.notes }),
  };
}

export function defineCommand(input: CommandRecordInput): CommandRecord {
  return {
    id: input.id,
    title: input.title,
    commandTemplate: input.commandTemplate,
    ...(input.description === undefined ? {} : { description: input.description }),
    ...(input.workspace === undefined ? {} : { workspace: input.workspace }),
    tags: [...(input.tags ?? [])],
    ...(input.environment === undefined ? {} : { environment: input.environment }),
    ...(input.environmentSource === undefined
      ? {}
      : { environmentSource: input.environmentSource }),
    variables: [...(input.variables ?? [])],
    ...(input.options === undefined ? {} : { options: [...input.options] }),
    sensitivity: input.sensitivity ?? defineCommandSensitivityMetadata(),
    safety: input.safety ?? defineSafetyMetadata(),
  };
}
