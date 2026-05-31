import type { CommandId } from "./command.ts";
import type {
  EnvironmentId,
  EnvironmentSourceId,
  NormalizedEnvironmentMetadata,
  NormalizedEnvironmentSource,
} from "./environment.ts";
import {
  normalizeEnvironmentMetadata,
  normalizeEnvironmentSource,
} from "./environment.ts";
import { normalizeMetadataId } from "./metadata-id.ts";
import type { Tag, TagId } from "./tag.ts";
import { normalizeTag } from "./tag.ts";
import type {
  Workspace,
  WorkspaceAssociation,
  WorkspaceId,
} from "./workspace.ts";
import { normalizeWorkspace, normalizeWorkspaceAssociation } from "./workspace.ts";

export type CommandMetadataAssociationIntentKind =
  | "workspace.set"
  | "workspace.clear"
  | "tags.set"
  | "tags.add"
  | "tags.remove"
  | "tags.clear"
  | "environment.set"
  | "environment.clear"
  | "environment-source.set"
  | "environment-source.clear";

export type CommandMetadataAssociationTargetKind =
  | "workspace"
  | "tags"
  | "environment"
  | "environment-source";

export interface WorkspaceSetAssociationIntent {
  readonly kind: "workspace.set";
  readonly commandId: unknown;
  readonly workspaceId: unknown;
}

export interface WorkspaceClearAssociationIntent {
  readonly kind: "workspace.clear";
  readonly commandId: unknown;
}

export interface TagsSetAssociationIntent {
  readonly kind: "tags.set";
  readonly commandId: unknown;
  readonly tagIds: unknown;
}

export interface TagsAddAssociationIntent {
  readonly kind: "tags.add";
  readonly commandId: unknown;
  readonly tagIds: unknown;
}

export interface TagsRemoveAssociationIntent {
  readonly kind: "tags.remove";
  readonly commandId: unknown;
  readonly tagIds: unknown;
}

export interface TagsClearAssociationIntent {
  readonly kind: "tags.clear";
  readonly commandId: unknown;
}

export interface EnvironmentSetAssociationIntent {
  readonly kind: "environment.set";
  readonly commandId: unknown;
  readonly environmentId: unknown;
}

export interface EnvironmentClearAssociationIntent {
  readonly kind: "environment.clear";
  readonly commandId: unknown;
}

export interface EnvironmentSourceSetAssociationIntent {
  readonly kind: "environment-source.set";
  readonly commandId: unknown;
  readonly sourceId: unknown;
}

export interface EnvironmentSourceClearAssociationIntent {
  readonly kind: "environment-source.clear";
  readonly commandId: unknown;
}

export type CommandMetadataAssociationIntent =
  | WorkspaceSetAssociationIntent
  | WorkspaceClearAssociationIntent
  | TagsSetAssociationIntent
  | TagsAddAssociationIntent
  | TagsRemoveAssociationIntent
  | TagsClearAssociationIntent
  | EnvironmentSetAssociationIntent
  | EnvironmentClearAssociationIntent
  | EnvironmentSourceSetAssociationIntent
  | EnvironmentSourceClearAssociationIntent;

export interface CommandMetadataAssociationPlanInput {
  readonly library: unknown;
  readonly intent: unknown;
}

export type CommandMetadataAssociationIssueCode =
  | "command_metadata_association.library.invalid"
  | "command_metadata_association.command_id.invalid"
  | "command_metadata_association.command.missing"
  | "command_metadata_association.workspace_id.invalid"
  | "command_metadata_association.workspace.missing"
  | "command_metadata_association.tag_id.invalid"
  | "command_metadata_association.tag.missing"
  | "command_metadata_association.tag.duplicate"
  | "command_metadata_association.environment_id.invalid"
  | "command_metadata_association.environment.missing"
  | "command_metadata_association.environment_source_id.invalid"
  | "command_metadata_association.environment_source.missing"
  | "command_metadata_association.intent.unsupported"
  | "command_metadata_association.noop";

export type CommandMetadataAssociationIssueSeverity = "error" | "info";

export interface CommandMetadataAssociationIssue {
  readonly code: CommandMetadataAssociationIssueCode;
  readonly message: string;
  readonly path: string;
  readonly severity: CommandMetadataAssociationIssueSeverity;
  readonly commandId?: CommandId;
  readonly targetKind?: CommandMetadataAssociationTargetKind;
  readonly metadataId?: string;
  readonly metadataIssueCode?: string;
  readonly relatedPaths?: readonly string[];
}

export interface CommandMetadataAssociationPatch {
  readonly workspace?: WorkspaceAssociation | null;
  readonly tags?: readonly Tag[];
  readonly environment?: NormalizedEnvironmentMetadata | null;
  readonly environmentSource?: NormalizedEnvironmentSource | null;
}

export interface CommandMetadataAssociationChange {
  readonly targetKind: CommandMetadataAssociationTargetKind;
  readonly before: string | readonly string[] | null;
  readonly after: string | readonly string[] | null;
}

export interface CommandMetadataAssociationPlan {
  readonly kind: CommandMetadataAssociationIntentKind;
  readonly commandId: CommandId;
  readonly targetKind: CommandMetadataAssociationTargetKind;
  readonly normalizedIds: readonly string[];
  readonly change: CommandMetadataAssociationChange;
  readonly patch: CommandMetadataAssociationPatch;
}

export interface CommandMetadataAssociationPlanResult {
  readonly valid: boolean;
  readonly noOp: boolean;
  readonly plan?: CommandMetadataAssociationPlan;
  readonly issues: readonly CommandMetadataAssociationIssue[];
}

interface NormalizedCommandRecord {
  readonly id: CommandId;
  readonly record: Readonly<Record<string, unknown>>;
  readonly path: string;
}

interface LibraryCommandIndex {
  readonly commands: readonly NormalizedCommandRecord[];
  readonly byId: Readonly<Record<string, readonly NormalizedCommandRecord[]>>;
  readonly issues: readonly CommandMetadataAssociationIssue[];
}

interface MetadataCollections {
  readonly workspaces: MetadataRecordIndex<Workspace>;
  readonly tags: MetadataRecordIndex<Tag>;
  readonly environments: MetadataRecordIndex<NormalizedEnvironmentMetadata>;
  readonly environmentSources: MetadataRecordIndex<NormalizedEnvironmentSource>;
  readonly issues: readonly CommandMetadataAssociationIssue[];
}

interface MetadataRecordIndex<T> {
  readonly byId: Readonly<Record<string, T>>;
  readonly pathsById: Readonly<Record<string, readonly string[]>>;
}

interface ValidNormalizedId {
  readonly valid: true;
  readonly metadataId: string;
}

interface InvalidNormalizedId {
  readonly valid: false;
  readonly issue: CommandMetadataAssociationIssue;
}

type NormalizedIdResult = ValidNormalizedId | InvalidNormalizedId;

interface ValidNormalizedTagIds {
  readonly valid: true;
  readonly tagIds: readonly TagId[];
}

interface InvalidNormalizedTagIds {
  readonly valid: false;
  readonly tagIds: readonly TagId[];
  readonly issues: readonly CommandMetadataAssociationIssue[];
}

type NormalizedTagIdsResult = ValidNormalizedTagIds | InvalidNormalizedTagIds;

const EMPTY_ASSOCIATION_ISSUES: readonly CommandMetadataAssociationIssue[] =
  Object.freeze([]);
const EMPTY_ASSOCIATION_IDS: readonly string[] = Object.freeze([]);
const SAFE_COMMAND_ID_PATTERN = /^[A-Za-z0-9:_-]{1,120}$/u;

export function planCommandMetadataAssociation(
  input: CommandMetadataAssociationPlanInput,
): CommandMetadataAssociationPlanResult {
  return validateCommandMetadataAssociationPlan(input);
}

export function validateCommandMetadataAssociationPlan(
  input: CommandMetadataAssociationPlanInput,
): CommandMetadataAssociationPlanResult {
  const intent = parseAssociationIntent(input.intent);

  if (intent === undefined) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: [
        associationIssue({
          code: "command_metadata_association.intent.unsupported",
          path: "$.intent.kind",
          message: "Command metadata association intent is not supported.",
        }),
      ],
    });
  }

  if (!isRecord(input.library)) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: [
        associationIssue({
          code: "command_metadata_association.library.invalid",
          path: "$.library",
          message:
            "Command library must be an object for command metadata association planning.",
        }),
      ],
    });
  }

  const commandIdResult = normalizeAssociationCommandId(
    intent.commandId,
    "$.intent.commandId",
  );
  const commandIndex = buildCommandIndex(input.library, "$.library");

  if (!commandIdResult.valid) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: [commandIdResult.issue, ...commandIndex.issues],
    });
  }

  const commands = commandIndex.byId[commandIdResult.commandId] ?? [];

  if (commandIndex.issues.length > 0) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: commandIndex.issues,
    });
  }

  const command = commands[0];

  if (command === undefined) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: [
        associationIssue({
          code: "command_metadata_association.command.missing",
          path: "$.intent.commandId",
          commandId: commandIdResult.commandId,
          message: `Command ${commandIdResult.commandId} was not found in the command library.`,
        }),
      ],
    });
  }

  const collections = buildMetadataCollections(input.library, "$.library");

  if (collections.issues.length > 0) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: collections.issues,
    });
  }

  return createAssociationPlan({
    intent,
    command,
    collections,
  });
}

function createAssociationPlan(input: {
  readonly intent: CommandMetadataAssociationIntent;
  readonly command: NormalizedCommandRecord;
  readonly collections: MetadataCollections;
}): CommandMetadataAssociationPlanResult {
  switch (input.intent.kind) {
    case "workspace.set":
      return planWorkspaceSet(input.intent, input.command, input.collections);
    case "workspace.clear":
      return planWorkspaceClear(input.intent, input.command);
    case "tags.set":
      return planTagsSet(input.intent, input.command, input.collections);
    case "tags.add":
      return planTagsAdd(input.intent, input.command, input.collections);
    case "tags.remove":
      return planTagsRemove(input.intent, input.command, input.collections);
    case "tags.clear":
      return planTagsClear(input.intent, input.command);
    case "environment.set":
      return planEnvironmentSet(input.intent, input.command, input.collections);
    case "environment.clear":
      return planEnvironmentClear(input.intent, input.command);
    case "environment-source.set":
      return planEnvironmentSourceSet(
        input.intent,
        input.command,
        input.collections,
      );
    case "environment-source.clear":
      return planEnvironmentSourceClear(input.intent, input.command);
  }
}

function planWorkspaceSet(
  intent: WorkspaceSetAssociationIntent,
  command: NormalizedCommandRecord,
  collections: MetadataCollections,
): CommandMetadataAssociationPlanResult {
  const workspaceId = normalizeAssociationMetadataId({
    kind: "workspace",
    id: intent.workspaceId,
    path: "$.intent.workspaceId",
    invalidCode: "command_metadata_association.workspace_id.invalid",
    invalidMessage:
      "Workspace association target id must be a valid workspace metadata id.",
    targetKind: "workspace",
    commandId: command.id,
  });

  if (!workspaceId.valid) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: [workspaceId.issue],
    });
  }

  const workspace = collections.workspaces.byId[workspaceId.metadataId];

  if (workspace === undefined) {
    return missingMetadataResult({
      code: "command_metadata_association.workspace.missing",
      path: "$.intent.workspaceId",
      commandId: command.id,
      targetKind: "workspace",
      metadataId: workspaceId.metadataId,
      label: "Workspace",
    });
  }

  const before = currentWorkspaceId(command);
  const after = workspace.id;
  const noOp = before === after;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "workspace",
      normalizedIds: [after],
      change: { targetKind: "workspace", before, after },
      patch: {
        workspace: workspaceAssociationForWorkspace(workspace),
      },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "workspace",
            metadataId: after,
            path: "$.intent.workspaceId",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planWorkspaceClear(
  intent: WorkspaceClearAssociationIntent,
  command: NormalizedCommandRecord,
): CommandMetadataAssociationPlanResult {
  const before = currentWorkspaceId(command);
  const noOp = before === null;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "workspace",
      normalizedIds: EMPTY_ASSOCIATION_IDS,
      change: { targetKind: "workspace", before, after: null },
      patch: { workspace: null },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "workspace",
            path: "$.intent.kind",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planTagsSet(
  intent: TagsSetAssociationIntent,
  command: NormalizedCommandRecord,
  collections: MetadataCollections,
): CommandMetadataAssociationPlanResult {
  const normalizedTags = normalizeRequestedTagIds(
    intent.tagIds,
    "$.intent.tagIds",
    command.id,
  );

  if (!normalizedTags.valid) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: normalizedTags.issues,
    });
  }

  const missingIssues = missingTagIssues(
    normalizedTags.tagIds,
    collections,
    command.id,
  );

  if (missingIssues.length > 0) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: missingIssues,
    });
  }

  const before = currentTagIds(command);
  const after = Object.freeze([...normalizedTags.tagIds]);
  const noOp = sameStringArray(before, after);

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "tags",
      normalizedIds: after,
      change: { targetKind: "tags", before, after },
      patch: { tags: tagsForIds(after, collections) },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "tags",
            path: "$.intent.tagIds",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planTagsAdd(
  intent: TagsAddAssociationIntent,
  command: NormalizedCommandRecord,
  collections: MetadataCollections,
): CommandMetadataAssociationPlanResult {
  const normalizedTags = normalizeRequestedTagIds(
    intent.tagIds,
    "$.intent.tagIds",
    command.id,
  );

  if (!normalizedTags.valid) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: normalizedTags.issues,
    });
  }

  const missingIssues = missingTagIssues(
    normalizedTags.tagIds,
    collections,
    command.id,
  );

  if (missingIssues.length > 0) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: missingIssues,
    });
  }

  const before = currentTagIds(command);
  const existing = new Set(before);
  const appended = normalizedTags.tagIds.filter((tagId) => !existing.has(tagId));
  const after = Object.freeze([...before, ...appended]);
  const noOp = appended.length === 0;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "tags",
      normalizedIds: normalizedTags.tagIds,
      change: { targetKind: "tags", before, after },
      patch: { tags: tagsForIds(after, collections) },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "tags",
            path: "$.intent.tagIds",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planTagsRemove(
  intent: TagsRemoveAssociationIntent,
  command: NormalizedCommandRecord,
  collections: MetadataCollections,
): CommandMetadataAssociationPlanResult {
  const normalizedTags = normalizeRequestedTagIds(
    intent.tagIds,
    "$.intent.tagIds",
    command.id,
  );

  if (!normalizedTags.valid) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: normalizedTags.issues,
    });
  }

  const missingIssues = missingTagIssues(
    normalizedTags.tagIds,
    collections,
    command.id,
  );

  if (missingIssues.length > 0) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: missingIssues,
    });
  }

  const before = currentTagIds(command);
  const removeIds = new Set(normalizedTags.tagIds);
  const after = Object.freeze(before.filter((tagId) => !removeIds.has(tagId)));
  const noOp = sameStringArray(before, after);

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "tags",
      normalizedIds: normalizedTags.tagIds,
      change: { targetKind: "tags", before, after },
      patch: { tags: tagsForIds(after, collections) },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "tags",
            path: "$.intent.tagIds",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planTagsClear(
  intent: TagsClearAssociationIntent,
  command: NormalizedCommandRecord,
): CommandMetadataAssociationPlanResult {
  const before = currentTagIds(command);
  const after = EMPTY_ASSOCIATION_IDS;
  const noOp = before.length === 0;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "tags",
      normalizedIds: EMPTY_ASSOCIATION_IDS,
      change: { targetKind: "tags", before, after },
      patch: { tags: [] },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "tags",
            path: "$.intent.kind",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planEnvironmentSet(
  intent: EnvironmentSetAssociationIntent,
  command: NormalizedCommandRecord,
  collections: MetadataCollections,
): CommandMetadataAssociationPlanResult {
  const environmentId = normalizeAssociationMetadataId({
    kind: "environment",
    id: intent.environmentId,
    path: "$.intent.environmentId",
    invalidCode: "command_metadata_association.environment_id.invalid",
    invalidMessage:
      "Environment association target id must be a valid environment metadata id.",
    targetKind: "environment",
    commandId: command.id,
  });

  if (!environmentId.valid) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: [environmentId.issue],
    });
  }

  const environment = collections.environments.byId[environmentId.metadataId];

  if (environment === undefined) {
    return missingMetadataResult({
      code: "command_metadata_association.environment.missing",
      path: "$.intent.environmentId",
      commandId: command.id,
      targetKind: "environment",
      metadataId: environmentId.metadataId,
      label: "Environment",
    });
  }

  const before = currentEnvironmentId(command);
  const after = environment.id;
  const noOp = before === after;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "environment",
      normalizedIds: [after],
      change: { targetKind: "environment", before, after },
      patch: { environment },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "environment",
            metadataId: after,
            path: "$.intent.environmentId",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planEnvironmentClear(
  intent: EnvironmentClearAssociationIntent,
  command: NormalizedCommandRecord,
): CommandMetadataAssociationPlanResult {
  const before = currentEnvironmentId(command);
  const noOp = before === null;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "environment",
      normalizedIds: EMPTY_ASSOCIATION_IDS,
      change: { targetKind: "environment", before, after: null },
      patch: { environment: null },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "environment",
            path: "$.intent.kind",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planEnvironmentSourceSet(
  intent: EnvironmentSourceSetAssociationIntent,
  command: NormalizedCommandRecord,
  collections: MetadataCollections,
): CommandMetadataAssociationPlanResult {
  const sourceId = normalizeAssociationMetadataId({
    kind: "environment-source",
    id: intent.sourceId,
    path: "$.intent.sourceId",
    invalidCode: "command_metadata_association.environment_source_id.invalid",
    invalidMessage:
      "Environment source association target id must be a valid environment source metadata id.",
    targetKind: "environment-source",
    commandId: command.id,
  });

  if (!sourceId.valid) {
    return commandMetadataAssociationResult({
      noOp: false,
      issues: [sourceId.issue],
    });
  }

  const environmentSource =
    collections.environmentSources.byId[sourceId.metadataId];

  if (environmentSource === undefined) {
    return missingMetadataResult({
      code: "command_metadata_association.environment_source.missing",
      path: "$.intent.sourceId",
      commandId: command.id,
      targetKind: "environment-source",
      metadataId: sourceId.metadataId,
      label: "Environment source",
    });
  }

  const before = currentEnvironmentSourceId(command);
  const after = environmentSource.id;
  const noOp = before === after;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "environment-source",
      normalizedIds: [after],
      change: { targetKind: "environment-source", before, after },
      patch: { environmentSource },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "environment-source",
            metadataId: after,
            path: "$.intent.sourceId",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function planEnvironmentSourceClear(
  intent: EnvironmentSourceClearAssociationIntent,
  command: NormalizedCommandRecord,
): CommandMetadataAssociationPlanResult {
  const before = currentEnvironmentSourceId(command);
  const noOp = before === null;

  return commandMetadataAssociationResult({
    noOp,
    plan: associationPlan({
      kind: intent.kind,
      commandId: command.id,
      targetKind: "environment-source",
      normalizedIds: EMPTY_ASSOCIATION_IDS,
      change: { targetKind: "environment-source", before, after: null },
      patch: { environmentSource: null },
    }),
    issues: noOp
      ? [
          noopIssue({
            commandId: command.id,
            targetKind: "environment-source",
            path: "$.intent.kind",
          }),
        ]
      : EMPTY_ASSOCIATION_ISSUES,
  });
}

function parseAssociationIntent(
  intent: unknown,
): CommandMetadataAssociationIntent | undefined {
  if (!isRecord(intent) || typeof intent["kind"] !== "string") {
    return undefined;
  }

  switch (intent["kind"]) {
    case "workspace.set":
    case "workspace.clear":
    case "tags.set":
    case "tags.add":
    case "tags.remove":
    case "tags.clear":
    case "environment.set":
    case "environment.clear":
    case "environment-source.set":
    case "environment-source.clear":
      return intent as unknown as CommandMetadataAssociationIntent;
    default:
      return undefined;
  }
}

function buildCommandIndex(
  library: Readonly<Record<string, unknown>>,
  path: string,
): LibraryCommandIndex {
  const commands = library["commands"];
  const commandsPath = fieldPath(path, "commands");

  if (!Array.isArray(commands)) {
    return freezeCommandIndex({
      commands: [],
      byId: {},
      issues: [
        associationIssue({
          code: "command_metadata_association.library.invalid",
          path: commandsPath,
          message:
            "Command library commands must be an array for command metadata association planning.",
        }),
      ],
    });
  }

  const normalizedCommands: NormalizedCommandRecord[] = [];
  const issues: CommandMetadataAssociationIssue[] = [];

  commands.forEach((command, index) => {
    const commandPath = indexPath(commandsPath, index);

    if (!isRecord(command)) {
      issues.push(
        associationIssue({
          code: "command_metadata_association.library.invalid",
          path: commandPath,
          message:
            "Command record must be an object for command metadata association planning.",
        }),
      );
      return;
    }

    const commandId = normalizeCommandIdValue(command["id"]);

    if (commandId === undefined) {
      issues.push(
        associationIssue({
          code: "command_metadata_association.library.invalid",
          path: fieldPath(commandPath, "id"),
          message:
            "Command record id must be a safe command id for association planning.",
        }),
      );
      return;
    }

    normalizedCommands.push(
      Object.freeze({
        id: commandId,
        record: command,
        path: commandPath,
      }),
    );
  });

  const byId = groupCommandsById(normalizedCommands);

  Object.entries(byId).forEach(([commandId, entries]) => {
    if (entries.length < 2) {
      return;
    }

    issues.push(
      associationIssue({
        code: "command_metadata_association.library.invalid",
        path: entries[1]?.path ?? commandsPath,
        commandId,
        relatedPaths: entries.map((entry) => entry.path),
        message: `Command id ${commandId} appears more than once after association planning normalization.`,
      }),
    );
  });

  return freezeCommandIndex({
    commands: normalizedCommands,
    byId,
    issues,
  });
}

function buildMetadataCollections(
  library: Readonly<Record<string, unknown>>,
  path: string,
): MetadataCollections {
  const workspaces = buildMetadataRecordIndex({
    collection: library["workspaces"],
    collectionPath: fieldPath(path, "workspaces"),
    targetKind: "workspace",
    normalize: normalizeWorkspaceRecord,
  });
  const tags = buildMetadataRecordIndex({
    collection: library["tags"],
    collectionPath: fieldPath(path, "tags"),
    targetKind: "tags",
    normalize: normalizeTagRecord,
  });
  const environments = buildMetadataRecordIndex({
    collection: library["environments"],
    collectionPath: fieldPath(path, "environments"),
    targetKind: "environment",
    normalize: normalizeEnvironmentRecord,
  });
  const environmentSources = buildMetadataRecordIndex({
    collection: library["environmentSources"],
    collectionPath: fieldPath(path, "environmentSources"),
    targetKind: "environment-source",
    normalize: normalizeEnvironmentSourceRecord,
  });

  return Object.freeze({
    workspaces: workspaces.index,
    tags: tags.index,
    environments: environments.index,
    environmentSources: environmentSources.index,
    issues: Object.freeze([
      ...workspaces.issues,
      ...tags.issues,
      ...environments.issues,
      ...environmentSources.issues,
    ]),
  });
}

function buildMetadataRecordIndex<T>(input: {
  readonly collection: unknown;
  readonly collectionPath: string;
  readonly targetKind: CommandMetadataAssociationTargetKind;
  readonly normalize: (value: unknown) => {
    readonly valid: boolean;
    readonly metadataId?: string;
    readonly value?: T;
    readonly metadataIssueCode?: string;
  };
}): {
  readonly index: MetadataRecordIndex<T>;
  readonly issues: readonly CommandMetadataAssociationIssue[];
} {
  if (!Array.isArray(input.collection)) {
    return {
      index: emptyMetadataRecordIndex(),
      issues: [
        associationIssue({
          code: "command_metadata_association.library.invalid",
          path: input.collectionPath,
          targetKind: input.targetKind,
          message: `${metadataKindLabel(input.targetKind)} metadata collection must be an array for command metadata association planning.`,
        }),
      ],
    };
  }

  const entries = new Map<string, T>();
  const pathsById = new Map<string, string[]>();
  const issues: CommandMetadataAssociationIssue[] = [];

  input.collection.forEach((item, index) => {
    const itemPath = indexPath(input.collectionPath, index);
    const normalized = input.normalize(item);

    if (
      !normalized.valid ||
      normalized.metadataId === undefined ||
      normalized.value === undefined
    ) {
      issues.push(
        associationIssue({
          code: "command_metadata_association.library.invalid",
          path: itemPath,
          targetKind: input.targetKind,
          ...(normalized.metadataIssueCode === undefined
            ? {}
            : { metadataIssueCode: normalized.metadataIssueCode }),
          message: `${metadataKindLabel(input.targetKind)} metadata record could not be normalized for association planning.`,
        }),
      );
      return;
    }

    entries.set(normalized.metadataId, normalized.value);
    const currentPaths = pathsById.get(normalized.metadataId) ?? [];
    currentPaths.push(itemPath);
    pathsById.set(normalized.metadataId, currentPaths);
  });

  pathsById.forEach((paths, metadataId) => {
    if (paths.length < 2) {
      return;
    }

    issues.push(
      associationIssue({
        code: "command_metadata_association.library.invalid",
        path: paths[1] ?? input.collectionPath,
        targetKind: input.targetKind,
        metadataId,
        relatedPaths: paths,
        message: `${metadataKindLabel(input.targetKind)} metadata id ${metadataId} appears more than once after normalization.`,
      }),
    );
  });

  return {
    index: freezeMetadataRecordIndex(entries, pathsById),
    issues: Object.freeze(issues),
  };
}

function normalizeWorkspaceRecord(value: unknown): {
  readonly valid: boolean;
  readonly metadataId?: string;
  readonly value?: Workspace;
  readonly metadataIssueCode?: string;
} {
  const result = normalizeWorkspace(value);

  if (!result.valid) {
    const metadataIssueCode =
      result.issues[0]?.metadataIssueCode ?? result.issues[0]?.code;

    return {
      valid: false,
      ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
    };
  }

  return {
    valid: true,
    metadataId: result.workspace.id,
    value: result.workspace,
  };
}

function normalizeTagRecord(value: unknown): {
  readonly valid: boolean;
  readonly metadataId?: string;
  readonly value?: Tag;
  readonly metadataIssueCode?: string;
} {
  const result = normalizeTag(value);

  if (!result.valid) {
    const metadataIssueCode =
      result.issues[0]?.metadataIssueCode ?? result.issues[0]?.code;

    return {
      valid: false,
      ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
    };
  }

  return {
    valid: true,
    metadataId: result.tag.id,
    value: result.tag,
  };
}

function normalizeEnvironmentRecord(value: unknown): {
  readonly valid: boolean;
  readonly metadataId?: string;
  readonly value?: NormalizedEnvironmentMetadata;
  readonly metadataIssueCode?: string;
} {
  const result = normalizeEnvironmentMetadata(value);

  if (!result.valid) {
    const metadataIssueCode =
      result.issues[0]?.metadataIssueCode ?? result.issues[0]?.code;

    return {
      valid: false,
      ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
    };
  }

  return {
    valid: true,
    metadataId: result.environment.id,
    value: result.environment,
  };
}

function normalizeEnvironmentSourceRecord(value: unknown): {
  readonly valid: boolean;
  readonly metadataId?: string;
  readonly value?: NormalizedEnvironmentSource;
  readonly metadataIssueCode?: string;
} {
  const result = normalizeEnvironmentSource(value);

  if (!result.valid) {
    const metadataIssueCode =
      result.issues[0]?.metadataIssueCode ?? result.issues[0]?.code;

    return {
      valid: false,
      ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
    };
  }

  return {
    valid: true,
    metadataId: result.environmentSource.id,
    value: result.environmentSource,
  };
}

function normalizeAssociationCommandId(
  value: unknown,
  path: string,
): { readonly valid: true; readonly commandId: CommandId } | {
  readonly valid: false;
  readonly issue: CommandMetadataAssociationIssue;
} {
  const commandId = normalizeCommandIdValue(value);

  if (commandId === undefined) {
    return {
      valid: false,
      issue: associationIssue({
        code: "command_metadata_association.command_id.invalid",
        path,
        message:
          "Command id must be a safe non-empty command id for association planning.",
      }),
    };
  }

  return { valid: true, commandId };
}

function normalizeCommandIdValue(value: unknown): CommandId | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();

  if (normalized.length === 0) {
    return undefined;
  }

  if (!SAFE_COMMAND_ID_PATTERN.test(normalized)) {
    return undefined;
  }

  return normalized;
}

function normalizeAssociationMetadataId(input: {
  readonly kind: "workspace" | "tag" | "environment" | "environment-source";
  readonly id: unknown;
  readonly path: string;
  readonly invalidCode: CommandMetadataAssociationIssueCode;
  readonly invalidMessage: string;
  readonly targetKind: CommandMetadataAssociationTargetKind;
  readonly commandId: CommandId;
}): NormalizedIdResult {
  const result = normalizeMetadataId({
    kind: input.kind,
    id: input.id,
  });

  if (!result.valid) {
    return {
      valid: false,
      issue: associationIssue({
        code: input.invalidCode,
        path: input.path,
        commandId: input.commandId,
        targetKind: input.targetKind,
        ...(result.issues[0]?.code === undefined
          ? {}
          : { metadataIssueCode: result.issues[0].code }),
        message: input.invalidMessage,
      }),
    };
  }

  return { valid: true, metadataId: result.normalizedId };
}

function normalizeRequestedTagIds(
  value: unknown,
  path: string,
  commandId: CommandId,
): NormalizedTagIdsResult {
  if (!Array.isArray(value)) {
    return {
      valid: false,
      tagIds: EMPTY_ASSOCIATION_IDS,
      issues: [
        associationIssue({
          code: "command_metadata_association.tag_id.invalid",
          path,
          commandId,
          targetKind: "tags",
          message:
            "Tag association target ids must be provided as an array of tag metadata ids.",
        }),
      ],
    };
  }

  const tagIds: TagId[] = [];
  const issues: CommandMetadataAssociationIssue[] = [];
  const pathsById = new Map<string, string[]>();

  value.forEach((tagIdValue, index) => {
    const tagId = normalizeAssociationMetadataId({
      kind: "tag",
      id: tagIdValue,
      path: indexPath(path, index),
      invalidCode: "command_metadata_association.tag_id.invalid",
      invalidMessage:
        "Tag association target id must be a valid tag metadata id.",
      targetKind: "tags",
      commandId,
    });

    if (!tagId.valid) {
      issues.push(tagId.issue);
      return;
    }

    tagIds.push(tagId.metadataId);
    const currentPaths = pathsById.get(tagId.metadataId) ?? [];
    currentPaths.push(indexPath(path, index));
    pathsById.set(tagId.metadataId, currentPaths);
  });

  pathsById.forEach((paths, tagId) => {
    if (paths.length < 2) {
      return;
    }

    issues.push(
      associationIssue({
        code: "command_metadata_association.tag.duplicate",
        path: paths[1] ?? path,
        commandId,
        targetKind: "tags",
        metadataId: tagId,
        relatedPaths: paths,
        message: `Tag metadata id ${tagId} was requested more than once after normalization.`,
      }),
    );
  });

  if (issues.length > 0) {
    return {
      valid: false,
      tagIds: Object.freeze([...tagIds]),
      issues: Object.freeze(issues),
    };
  }

  return {
    valid: true,
    tagIds: Object.freeze([...tagIds]),
  };
}

function missingTagIssues(
  tagIds: readonly TagId[],
  collections: MetadataCollections,
  commandId: CommandId,
): readonly CommandMetadataAssociationIssue[] {
  return Object.freeze(
    tagIds
      .filter((tagId) => collections.tags.byId[tagId] === undefined)
      .map((tagId) =>
        associationIssue({
          code: "command_metadata_association.tag.missing",
          path: "$.intent.tagIds",
          commandId,
          targetKind: "tags",
          metadataId: tagId,
          message: `Tag metadata ${tagId} was not found in the command library.`,
        }),
      ),
  );
}

function missingMetadataResult(input: {
  readonly code: CommandMetadataAssociationIssueCode;
  readonly path: string;
  readonly commandId: CommandId;
  readonly targetKind: CommandMetadataAssociationTargetKind;
  readonly metadataId: string;
  readonly label: string;
}): CommandMetadataAssociationPlanResult {
  return commandMetadataAssociationResult({
    noOp: false,
    issues: [
      associationIssue({
        code: input.code,
        path: input.path,
        commandId: input.commandId,
        targetKind: input.targetKind,
        metadataId: input.metadataId,
        message: `${input.label} metadata ${input.metadataId} was not found in the command library.`,
      }),
    ],
  });
}

function currentWorkspaceId(command: NormalizedCommandRecord): WorkspaceId | null {
  if (command.record["workspace"] === undefined) {
    return null;
  }

  const result = normalizeWorkspaceAssociation(command.record["workspace"]);

  if (!result.valid) {
    return null;
  }

  return result.association.workspaceId;
}

function currentTagIds(command: NormalizedCommandRecord): readonly TagId[] {
  const tags = command.record["tags"];

  if (!Array.isArray(tags)) {
    return EMPTY_ASSOCIATION_IDS;
  }

  const tagIds: TagId[] = [];

  tags.forEach((tag) => {
    const result = normalizeTag(tag);

    if (!result.valid) {
      return;
    }

    if (!tagIds.includes(result.tag.id)) {
      tagIds.push(result.tag.id);
    }
  });

  return Object.freeze(tagIds);
}

function currentEnvironmentId(command: NormalizedCommandRecord): EnvironmentId | null {
  if (command.record["environment"] === undefined) {
    return null;
  }

  const result = normalizeEnvironmentMetadata(command.record["environment"]);

  if (!result.valid) {
    return null;
  }

  return result.environment.id;
}

function currentEnvironmentSourceId(
  command: NormalizedCommandRecord,
): EnvironmentSourceId | null {
  if (command.record["environmentSource"] === undefined) {
    return null;
  }

  const result = normalizeEnvironmentSource(command.record["environmentSource"]);

  if (!result.valid) {
    return null;
  }

  return result.environmentSource.id;
}

function tagsForIds(
  tagIds: readonly TagId[],
  collections: MetadataCollections,
): readonly Tag[] {
  return Object.freeze(
    tagIds
      .map((tagId) => collections.tags.byId[tagId])
      .filter((tag): tag is Tag => tag !== undefined),
  );
}

function workspaceAssociationForWorkspace(
  workspace: Workspace,
): WorkspaceAssociation {
  return Object.freeze({
    workspaceId: workspace.id,
    label: workspace.name,
  });
}

function associationPlan(
  input: CommandMetadataAssociationPlan,
): CommandMetadataAssociationPlan {
  return Object.freeze({
    kind: input.kind,
    commandId: input.commandId,
    targetKind: input.targetKind,
    normalizedIds: Object.freeze([...input.normalizedIds]),
    change: freezeAssociationChange(input.change),
    patch: freezeAssociationPatch(input.patch),
  });
}

function freezeAssociationChange(
  change: CommandMetadataAssociationChange,
): CommandMetadataAssociationChange {
  return Object.freeze({
    targetKind: change.targetKind,
    before: Array.isArray(change.before)
      ? Object.freeze([...change.before])
      : change.before,
    after: Array.isArray(change.after)
      ? Object.freeze([...change.after])
      : change.after,
  });
}

function freezeAssociationPatch(
  patch: CommandMetadataAssociationPatch,
): CommandMetadataAssociationPatch {
  return Object.freeze({
    ...(patch.workspace === undefined ? {} : { workspace: patch.workspace }),
    ...(patch.tags === undefined ? {} : { tags: Object.freeze([...patch.tags]) }),
    ...(patch.environment === undefined ? {} : { environment: patch.environment }),
    ...(patch.environmentSource === undefined
      ? {}
      : { environmentSource: patch.environmentSource }),
  });
}

function commandMetadataAssociationResult(input: {
  readonly noOp: boolean;
  readonly plan?: CommandMetadataAssociationPlan;
  readonly issues: readonly CommandMetadataAssociationIssue[];
}): CommandMetadataAssociationPlanResult {
  const issues = Object.freeze([...input.issues]);

  return Object.freeze({
    valid: !issues.some((issue) => issue.severity === "error"),
    noOp: input.noOp,
    ...(input.plan === undefined ? {} : { plan: input.plan }),
    issues,
  });
}

function associationIssue(input: {
  readonly code: CommandMetadataAssociationIssueCode;
  readonly message: string;
  readonly path: string;
  readonly severity?: CommandMetadataAssociationIssueSeverity;
  readonly commandId?: CommandId;
  readonly targetKind?: CommandMetadataAssociationTargetKind;
  readonly metadataId?: string;
  readonly metadataIssueCode?: string;
  readonly relatedPaths?: readonly string[];
}): CommandMetadataAssociationIssue {
  return Object.freeze({
    code: input.code,
    message: input.message,
    path: input.path,
    severity: input.severity ?? "error",
    ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
    ...(input.targetKind === undefined ? {} : { targetKind: input.targetKind }),
    ...(input.metadataId === undefined ? {} : { metadataId: input.metadataId }),
    ...(input.metadataIssueCode === undefined
      ? {}
      : { metadataIssueCode: input.metadataIssueCode }),
    ...(input.relatedPaths === undefined
      ? {}
      : { relatedPaths: Object.freeze([...input.relatedPaths]) }),
  });
}

function noopIssue(input: {
  readonly commandId: CommandId;
  readonly targetKind: CommandMetadataAssociationTargetKind;
  readonly path: string;
  readonly metadataId?: string;
}): CommandMetadataAssociationIssue {
  return associationIssue({
    code: "command_metadata_association.noop",
    path: input.path,
    severity: "info",
    commandId: input.commandId,
    targetKind: input.targetKind,
    ...(input.metadataId === undefined ? {} : { metadataId: input.metadataId }),
    message: `Command ${input.commandId} already has the requested metadata association.`,
  });
}

function groupCommandsById(
  commands: readonly NormalizedCommandRecord[],
): Readonly<Record<string, readonly NormalizedCommandRecord[]>> {
  const grouped = new Map<string, NormalizedCommandRecord[]>();

  commands.forEach((command) => {
    const current = grouped.get(command.id) ?? [];
    current.push(command);
    grouped.set(command.id, current);
  });

  return Object.freeze(
    Object.fromEntries(
      [...grouped.entries()].map(([commandId, entries]) => [
        commandId,
        Object.freeze([...entries]),
      ]),
    ) as Readonly<Record<string, readonly NormalizedCommandRecord[]>>,
  );
}

function freezeCommandIndex(input: {
  readonly commands: readonly NormalizedCommandRecord[];
  readonly byId: Readonly<Record<string, readonly NormalizedCommandRecord[]>>;
  readonly issues: readonly CommandMetadataAssociationIssue[];
}): LibraryCommandIndex {
  return Object.freeze({
    commands: Object.freeze([...input.commands]),
    byId: input.byId,
    issues: Object.freeze([...input.issues]),
  });
}

function freezeMetadataRecordIndex<T>(
  entries: ReadonlyMap<string, T>,
  pathsById: ReadonlyMap<string, readonly string[]>,
): MetadataRecordIndex<T> {
  return Object.freeze({
    byId: Object.freeze(Object.fromEntries(entries.entries())) as Readonly<
      Record<string, T>
    >,
    pathsById: Object.freeze(
      Object.fromEntries(
        [...pathsById.entries()].map(([metadataId, paths]) => [
          metadataId,
          Object.freeze([...paths]),
        ]),
      ),
    ) as Readonly<Record<string, readonly string[]>>,
  });
}

function emptyMetadataRecordIndex<T>(): MetadataRecordIndex<T> {
  return Object.freeze({
    byId: Object.freeze({}) as Readonly<Record<string, T>>,
    pathsById: Object.freeze({}) as Readonly<Record<string, readonly string[]>>,
  });
}

function metadataKindLabel(
  targetKind: CommandMetadataAssociationTargetKind,
): string {
  switch (targetKind) {
    case "workspace":
      return "Workspace";
    case "tags":
      return "Tag";
    case "environment":
      return "Environment";
    case "environment-source":
      return "Environment source";
  }
}

function sameStringArray(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function fieldPath(path: string, field: string): string {
  return `${path}.${field}`;
}

function indexPath(path: string, index: number): string {
  return `${path}[${index}]`;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
