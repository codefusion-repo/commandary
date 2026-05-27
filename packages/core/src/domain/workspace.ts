export type WorkspaceId = string;

export interface Workspace {
  readonly id: WorkspaceId;
  readonly name: string;
  readonly description?: string;
  readonly context?: string;
}

export interface WorkspaceInput {
  readonly id: WorkspaceId;
  readonly name: string;
  readonly description?: string;
  readonly context?: string;
}

export interface WorkspaceAssociation {
  readonly workspaceId: WorkspaceId;
  readonly label?: string;
}

export interface WorkspaceAssociationInput {
  readonly workspaceId: WorkspaceId;
  readonly label?: string;
}

export function defineWorkspace(input: WorkspaceInput): Workspace {
  return {
    id: input.id,
    name: input.name,
    ...(input.description === undefined ? {} : { description: input.description }),
    ...(input.context === undefined ? {} : { context: input.context }),
  };
}

export function associateWorkspace(
  input: WorkspaceAssociationInput,
): WorkspaceAssociation {
  return {
    workspaceId: input.workspaceId,
    ...(input.label === undefined ? {} : { label: input.label }),
  };
}
