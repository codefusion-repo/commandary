import type { CommandId } from "./command.ts";
import type { EnvironmentSource } from "./environment.ts";
import type { WorkspaceId } from "./workspace.ts";

export interface CopyIntent {
  readonly kind: "copy";
  readonly commandId: CommandId;
  readonly environmentSource?: EnvironmentSource;
  readonly materializeSensitiveValues: boolean;
}

export interface CopyIntentInput {
  readonly commandId: CommandId;
  readonly environmentSource?: EnvironmentSource;
  readonly materializeSensitiveValues?: boolean;
}

export interface RunExecutionContext {
  readonly shell?: string;
  readonly workingDirectory?: string;
}

export interface RunIntent {
  readonly kind: "run";
  readonly commandId: CommandId;
  readonly workspaceId?: WorkspaceId;
  readonly environmentSource?: EnvironmentSource;
  readonly executionContext?: RunExecutionContext;
}

export interface RunIntentInput {
  readonly commandId: CommandId;
  readonly workspaceId?: WorkspaceId;
  readonly environmentSource?: EnvironmentSource;
  readonly executionContext?: RunExecutionContext;
}

export type CommandActionIntent = CopyIntent | RunIntent;

export function defineCopyIntent(input: CopyIntentInput): CopyIntent {
  return {
    kind: "copy",
    commandId: input.commandId,
    ...(input.environmentSource === undefined
      ? {}
      : { environmentSource: input.environmentSource }),
    materializeSensitiveValues: input.materializeSensitiveValues ?? false,
  };
}

export function defineRunIntent(input: RunIntentInput): RunIntent {
  return {
    kind: "run",
    commandId: input.commandId,
    ...(input.workspaceId === undefined ? {} : { workspaceId: input.workspaceId }),
    ...(input.environmentSource === undefined
      ? {}
      : { environmentSource: input.environmentSource }),
    ...(input.executionContext === undefined
      ? {}
      : { executionContext: input.executionContext }),
  };
}
