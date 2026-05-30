import { normalizeMetadataId } from "./metadata-id.ts";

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

export type WorkspaceIssueCode =
  | "workspace.input.not_object"
  | "workspace.id.invalid"
  | "workspace.name.required"
  | "workspace.name.not_string"
  | "workspace.name.blank"
  | "workspace.name.control_character"
  | "workspace.name.json_like"
  | "workspace.description.not_string"
  | "workspace.description.control_character"
  | "workspace.description.too_long"
  | "workspace.context.not_string"
  | "workspace.context.control_character"
  | "workspace.context.too_long"
  | "workspace.association.input.not_object"
  | "workspace.association.workspace_id.invalid"
  | "workspace.association.label.not_string"
  | "workspace.association.label.control_character"
  | "workspace.association.label.json_like";

export type WorkspaceIssueField =
  | "id"
  | "name"
  | "description"
  | "context"
  | "workspaceId"
  | "label";

export interface WorkspaceIssue {
  readonly code: WorkspaceIssueCode;
  readonly message: string;
  readonly field?: WorkspaceIssueField;
  readonly metadataIssueCode?: string;
}

export interface ValidWorkspaceNormalizationResult {
  readonly valid: true;
  readonly workspace: Workspace;
  readonly issues: readonly WorkspaceIssue[];
}

export interface InvalidWorkspaceNormalizationResult {
  readonly valid: false;
  readonly issues: readonly WorkspaceIssue[];
}

export type WorkspaceNormalizationResult =
  | ValidWorkspaceNormalizationResult
  | InvalidWorkspaceNormalizationResult;

export type WorkspaceValidationResult = WorkspaceNormalizationResult;

export interface ValidWorkspaceAssociationNormalizationResult {
  readonly valid: true;
  readonly association: WorkspaceAssociation;
  readonly issues: readonly WorkspaceIssue[];
}

export interface InvalidWorkspaceAssociationNormalizationResult {
  readonly valid: false;
  readonly issues: readonly WorkspaceIssue[];
}

export type WorkspaceAssociationNormalizationResult =
  | ValidWorkspaceAssociationNormalizationResult
  | InvalidWorkspaceAssociationNormalizationResult;

export type WorkspaceAssociationValidationResult =
  WorkspaceAssociationNormalizationResult;

export interface WorkspaceSummary {
  readonly id: WorkspaceId;
  readonly name: string;
  readonly description?: string;
}

export const WORKSPACE_DESCRIPTION_MAX_LENGTH = 500;
export const WORKSPACE_CONTEXT_MAX_LENGTH = 1_000;

const EMPTY_WORKSPACE_ISSUES: readonly WorkspaceIssue[] = Object.freeze([]);
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;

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

export function normalizeWorkspace(input: unknown): WorkspaceNormalizationResult {
  if (!isRecord(input)) {
    return invalidWorkspaceResult([
      workspaceIssue(
        "workspace.input.not_object",
        "Workspace input must be an object.",
      ),
    ]);
  }

  const issues: WorkspaceIssue[] = [];
  const normalizedId = normalizeWorkspaceId(input["id"], issues, "id");
  const normalizedName = normalizeWorkspaceName(input["name"], issues);
  const normalizedDescription = normalizeOptionalWorkspaceText({
    value: input["description"],
    field: "description",
    maxLength: WORKSPACE_DESCRIPTION_MAX_LENGTH,
  });
  const normalizedContext = normalizeOptionalWorkspaceText({
    value: input["context"],
    field: "context",
    maxLength: WORKSPACE_CONTEXT_MAX_LENGTH,
  });

  issues.push(
    ...normalizedDescription.issues,
    ...normalizedContext.issues,
  );

  if (
    normalizedId === undefined ||
    normalizedName === undefined ||
    issues.length > 0
  ) {
    return invalidWorkspaceResult(issues);
  }

  return Object.freeze({
    valid: true,
    workspace: Object.freeze({
      id: normalizedId,
      name: normalizedName,
      ...(normalizedDescription.value === undefined
        ? {}
        : { description: normalizedDescription.value }),
      ...(normalizedContext.value === undefined
        ? {}
        : { context: normalizedContext.value }),
    }),
    issues: EMPTY_WORKSPACE_ISSUES,
  });
}

export function validateWorkspaceInput(
  input: unknown,
): WorkspaceValidationResult {
  return normalizeWorkspace(input);
}

export function normalizeWorkspaceAssociation(
  input: unknown,
): WorkspaceAssociationNormalizationResult {
  if (!isRecord(input)) {
    return invalidWorkspaceAssociationResult([
      workspaceIssue(
        "workspace.association.input.not_object",
        "Workspace association input must be an object.",
      ),
    ]);
  }

  const issues: WorkspaceIssue[] = [];
  const normalizedWorkspaceId = normalizeWorkspaceId(
    input["workspaceId"],
    issues,
    "workspaceId",
  );
  const normalizedLabel = normalizeWorkspaceAssociationLabel(input["label"]);

  issues.push(...normalizedLabel.issues);

  if (normalizedWorkspaceId === undefined || issues.length > 0) {
    return invalidWorkspaceAssociationResult(issues);
  }

  return Object.freeze({
    valid: true,
    association: Object.freeze({
      workspaceId: normalizedWorkspaceId,
      ...(normalizedLabel.value === undefined
        ? {}
        : { label: normalizedLabel.value }),
    }),
    issues: EMPTY_WORKSPACE_ISSUES,
  });
}

export function validateWorkspaceAssociationInput(
  input: unknown,
): WorkspaceAssociationValidationResult {
  return normalizeWorkspaceAssociation(input);
}

export function createWorkspaceSummary(workspace: Workspace): WorkspaceSummary {
  return Object.freeze({
    id: workspace.id,
    name: workspace.name,
    ...(workspace.description === undefined
      ? {}
      : { description: workspace.description }),
  });
}

function normalizeWorkspaceId(
  value: unknown,
  issues: WorkspaceIssue[],
  field: "id" | "workspaceId",
): WorkspaceId | undefined {
  const result = normalizeMetadataId({ kind: "workspace", id: value });

  if (!result.valid) {
    const metadataIssue = result.issues[0];

    issues.push(
      workspaceIssue(
        field === "id"
          ? "workspace.id.invalid"
          : "workspace.association.workspace_id.invalid",
        field === "id"
          ? "Workspace id must be a valid workspace metadata id."
          : "Workspace association id must be a valid workspace metadata id.",
        field,
        metadataIssue?.code,
      ),
    );
    return undefined;
  }

  return result.normalizedId;
}

function normalizeWorkspaceName(
  value: unknown,
  issues: WorkspaceIssue[],
): string | undefined {
  if (value === undefined) {
    issues.push(
      workspaceIssue(
        "workspace.name.required",
        "Workspace name is required.",
        "name",
      ),
    );
    return undefined;
  }

  if (typeof value !== "string") {
    issues.push(
      workspaceIssue(
        "workspace.name.not_string",
        "Workspace name must be a string.",
        "name",
      ),
    );
    return undefined;
  }

  const normalizedName = value.trim();

  if (normalizedName.length === 0) {
    issues.push(
      workspaceIssue(
        "workspace.name.blank",
        "Workspace name must not be blank after trimming.",
        "name",
      ),
    );
    return undefined;
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedName)) {
    issues.push(
      workspaceIssue(
        "workspace.name.control_character",
        "Workspace name must not contain control characters.",
        "name",
      ),
    );
    return undefined;
  }

  if (looksJsonLike(normalizedName)) {
    issues.push(
      workspaceIssue(
        "workspace.name.json_like",
        "Workspace name must not look like a raw JSON structure.",
        "name",
      ),
    );
    return undefined;
  }

  return normalizedName;
}

function normalizeOptionalWorkspaceText(input: {
  readonly value: unknown;
  readonly field: "description" | "context";
  readonly maxLength: number;
}): { readonly value?: string; readonly issues: readonly WorkspaceIssue[] } {
  if (input.value === undefined) {
    return { issues: EMPTY_WORKSPACE_ISSUES };
  }

  if (typeof input.value !== "string") {
    return {
      issues: [
        workspaceIssue(
          input.field === "description"
            ? "workspace.description.not_string"
            : "workspace.context.not_string",
          input.field === "description"
            ? "Workspace description must be a string when present."
            : "Workspace context must be a string when present.",
          input.field,
        ),
      ],
    };
  }

  const normalizedValue = input.value.trim();

  if (normalizedValue.length === 0) {
    return { issues: EMPTY_WORKSPACE_ISSUES };
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedValue)) {
    return {
      issues: [
        workspaceIssue(
          input.field === "description"
            ? "workspace.description.control_character"
            : "workspace.context.control_character",
          input.field === "description"
            ? "Workspace description must not contain control characters."
            : "Workspace context must not contain control characters.",
          input.field,
        ),
      ],
    };
  }

  if (normalizedValue.length > input.maxLength) {
    return {
      issues: [
        workspaceIssue(
          input.field === "description"
            ? "workspace.description.too_long"
            : "workspace.context.too_long",
          input.field === "description"
            ? "Workspace description must stay within the bounded length."
            : "Workspace context must stay within the bounded length.",
          input.field,
        ),
      ],
    };
  }

  return {
    value: normalizedValue,
    issues: EMPTY_WORKSPACE_ISSUES,
  };
}

function normalizeWorkspaceAssociationLabel(value: unknown): {
  readonly value?: string;
  readonly issues: readonly WorkspaceIssue[];
} {
  if (value === undefined) {
    return { issues: EMPTY_WORKSPACE_ISSUES };
  }

  if (typeof value !== "string") {
    return {
      issues: [
        workspaceIssue(
          "workspace.association.label.not_string",
          "Workspace association label must be a string when present.",
          "label",
        ),
      ],
    };
  }

  const normalizedLabel = value.trim();

  if (normalizedLabel.length === 0) {
    return { issues: EMPTY_WORKSPACE_ISSUES };
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedLabel)) {
    return {
      issues: [
        workspaceIssue(
          "workspace.association.label.control_character",
          "Workspace association label must not contain control characters.",
          "label",
        ),
      ],
    };
  }

  if (looksJsonLike(normalizedLabel)) {
    return {
      issues: [
        workspaceIssue(
          "workspace.association.label.json_like",
          "Workspace association label must not look like a raw JSON structure.",
          "label",
        ),
      ],
    };
  }

  return {
    value: normalizedLabel,
    issues: EMPTY_WORKSPACE_ISSUES,
  };
}

function invalidWorkspaceResult(
  issues: readonly WorkspaceIssue[],
): InvalidWorkspaceNormalizationResult {
  return Object.freeze({
    valid: false,
    issues: Object.freeze([...issues]),
  });
}

function invalidWorkspaceAssociationResult(
  issues: readonly WorkspaceIssue[],
): InvalidWorkspaceAssociationNormalizationResult {
  return Object.freeze({
    valid: false,
    issues: Object.freeze([...issues]),
  });
}

function workspaceIssue(
  code: WorkspaceIssueCode,
  message: string,
  field?: WorkspaceIssueField,
  metadataIssueCode?: string,
): WorkspaceIssue {
  return Object.freeze({
    code,
    message,
    ...(field === undefined ? {} : { field }),
    ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
  });
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function looksJsonLike(value: string): boolean {
  return (
    (value.startsWith("{") && value.endsWith("}")) ||
    (value.startsWith("[") && value.endsWith("]"))
  );
}
