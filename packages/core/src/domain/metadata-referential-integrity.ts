import type { CommandId } from "./command.ts";
import type { EnvironmentId, EnvironmentSourceId } from "./environment.ts";
import {
  normalizeEnvironmentMetadata,
  normalizeEnvironmentSource,
} from "./environment.ts";
import { normalizeMetadataId } from "./metadata-id.ts";
import type { MetadataIdKind } from "./metadata-id.ts";
import type { TagId } from "./tag.ts";
import { normalizeTag } from "./tag.ts";
import type { WorkspaceId } from "./workspace.ts";
import { normalizeWorkspace, normalizeWorkspaceAssociation } from "./workspace.ts";

export type MetadataReferenceTargetKind =
  | "workspace"
  | "tag"
  | "environment"
  | "environment-source";

export type MetadataReferentialIntegrityIssueCode =
  | "metadata_reference.library.invalid"
  | "metadata_reference.workspace.missing"
  | "metadata_reference.tag.missing"
  | "metadata_reference.environment.missing"
  | "metadata_reference.environment_source.missing"
  | "metadata_reference.workspace.duplicate"
  | "metadata_reference.tag.duplicate"
  | "metadata_reference.environment.duplicate"
  | "metadata_reference.environment_source.duplicate"
  | "metadata_delete.target.invalid"
  | "metadata_delete.workspace.referenced"
  | "metadata_delete.tag.referenced"
  | "metadata_delete.environment.referenced"
  | "metadata_delete.environment_source.referenced";

export interface MetadataReferentialIntegrityIssue {
  readonly code: MetadataReferentialIntegrityIssueCode;
  readonly message: string;
  readonly path: string;
  readonly targetKind?: MetadataReferenceTargetKind;
  readonly metadataId?: string;
  readonly commandId?: CommandId;
  readonly metadataIssueCode?: string;
  readonly firstPath?: string;
  readonly relatedPaths?: readonly string[];
}

export interface MetadataReferenceIndexEntry {
  readonly targetKind: MetadataReferenceTargetKind;
  readonly metadataId: string;
  readonly path: string;
  readonly index: number;
}

export interface MetadataReferenceIndexCollection {
  readonly entries: readonly MetadataReferenceIndexEntry[];
  readonly byId: Readonly<Record<string, readonly MetadataReferenceIndexEntry[]>>;
}

export interface MetadataReferenceIndex {
  readonly workspaces: MetadataReferenceIndexCollection;
  readonly tags: MetadataReferenceIndexCollection;
  readonly environments: MetadataReferenceIndexCollection;
  readonly environmentSources: MetadataReferenceIndexCollection;
}

export interface MetadataReferenceIndexResult {
  readonly valid: boolean;
  readonly index: MetadataReferenceIndex;
  readonly issues: readonly MetadataReferentialIntegrityIssue[];
}

export type MetadataReferentialIntegrityResult = MetadataReferenceIndexResult;

export interface MetadataDeleteBlockerInput {
  readonly library: unknown;
  readonly targetKind: MetadataReferenceTargetKind;
  readonly targetId: unknown;
}

export interface NormalizedMetadataDeleteTarget {
  readonly targetKind: MetadataReferenceTargetKind;
  readonly metadataId: string;
}

export interface MetadataDeleteBlocker {
  readonly targetKind: MetadataReferenceTargetKind;
  readonly metadataId: string;
  readonly path: string;
  readonly commandId?: CommandId;
}

export interface MetadataDeleteBlockerResult {
  readonly valid: boolean;
  readonly blocked: boolean;
  readonly target?: NormalizedMetadataDeleteTarget;
  readonly blockers: readonly MetadataDeleteBlocker[];
  readonly issues: readonly MetadataReferentialIntegrityIssue[];
}

interface MetadataCommandReference {
  readonly targetKind: MetadataReferenceTargetKind;
  readonly metadataId: string;
  readonly path: string;
  readonly commandId?: CommandId;
}

type MetadataReferenceCollectionField =
  | "workspaces"
  | "tags"
  | "environments"
  | "environmentSources";

const EMPTY_METADATA_REFERENCE_ISSUES: readonly MetadataReferentialIntegrityIssue[] =
  Object.freeze([]);
const EMPTY_METADATA_DELETE_BLOCKERS: readonly MetadataDeleteBlocker[] =
  Object.freeze([]);
const EMPTY_METADATA_COMMAND_REFERENCES: readonly MetadataCommandReference[] =
  Object.freeze([]);
const SAFE_IDENTIFIER_PATTERN = /^[A-Za-z0-9:_-]{1,120}$/u;

export function createMetadataReferenceIndex(
  library: unknown,
  path = "$",
): MetadataReferenceIndexResult {
  if (!isRecord(library)) {
    return metadataReferenceIndexResult(emptyMetadataReferenceIndex(), [
      metadataReferenceIssue({
        code: "metadata_reference.library.invalid",
        path,
        message:
          "Command library must be an object for metadata referential integrity validation.",
      }),
    ]);
  }

  const workspaces = buildMetadataIndexCollection({
    library,
    field: "workspaces",
    targetKind: "workspace",
    path,
    normalize: normalizeWorkspaceMetadataId,
  });
  const tags = buildMetadataIndexCollection({
    library,
    field: "tags",
    targetKind: "tag",
    path,
    normalize: normalizeTagMetadataId,
  });
  const environments = buildMetadataIndexCollection({
    library,
    field: "environments",
    targetKind: "environment",
    path,
    normalize: normalizeEnvironmentMetadataId,
  });
  const environmentSources = buildMetadataIndexCollection({
    library,
    field: "environmentSources",
    targetKind: "environment-source",
    path,
    normalize: normalizeEnvironmentSourceMetadataId,
  });

  const index = freezeMetadataReferenceIndex({
    workspaces: workspaces.collection,
    tags: tags.collection,
    environments: environments.collection,
    environmentSources: environmentSources.collection,
  });
  const issues = [
    ...workspaces.issues,
    ...tags.issues,
    ...environments.issues,
    ...environmentSources.issues,
  ];

  return metadataReferenceIndexResult(index, issues);
}

export function validateMetadataReferentialIntegrity(
  library: unknown,
  path = "$",
): MetadataReferentialIntegrityResult {
  const indexResult = createMetadataReferenceIndex(library, path);

  if (!isRecord(library)) {
    return indexResult;
  }

  const commandReferences = collectCommandMetadataReferences(library, path);
  const missingIssues = commandReferences.references.flatMap((reference) => {
    const collection = getIndexCollection(indexResult.index, reference.targetKind);

    if (collection.byId[reference.metadataId] !== undefined) {
      return [];
    }

    return [
      missingReferenceIssue(reference),
    ];
  });

  return metadataReferenceIndexResult(indexResult.index, [
    ...indexResult.issues,
    ...commandReferences.issues,
    ...missingIssues,
  ]);
}

export function findMetadataDeleteBlockers(
  input: MetadataDeleteBlockerInput,
  path = "$",
): MetadataDeleteBlockerResult {
  const targetResult = normalizeDeleteTarget(input, path);

  if (targetResult.issues.length > 0 || targetResult.target === undefined) {
    return freezeMetadataDeleteBlockerResult({
      valid: false,
      blocked: false,
      blockers: EMPTY_METADATA_DELETE_BLOCKERS,
      issues: targetResult.issues,
    });
  }

  const target = targetResult.target;
  const commandReferences = collectCommandMetadataReferences(input.library, path);
  const blockers = commandReferences.references
    .filter(
      (reference) =>
        reference.targetKind === target.targetKind &&
        reference.metadataId === target.metadataId,
    )
    .map((reference) => metadataDeleteBlocker(reference));
  const blockerIssues = blockers.map((blocker) => deleteBlockerIssue(blocker));
  const issues = [
    ...commandReferences.issues,
    ...blockerIssues,
  ];

  return freezeMetadataDeleteBlockerResult({
    valid: commandReferences.issues.length === 0,
    blocked: blockers.length > 0,
    target,
    blockers,
    issues,
  });
}

function buildMetadataIndexCollection(input: {
  readonly library: Readonly<Record<string, unknown>>;
  readonly field: MetadataReferenceCollectionField;
  readonly targetKind: MetadataReferenceTargetKind;
  readonly path: string;
  readonly normalize: (value: unknown) => NormalizedMetadataIdResult;
}): {
  readonly collection: MetadataReferenceIndexCollection;
  readonly issues: readonly MetadataReferentialIntegrityIssue[];
} {
  const collectionValue = input.library[input.field];
  const collectionPath = fieldPath(input.path, input.field);

  if (!Array.isArray(collectionValue)) {
    return {
      collection: emptyMetadataReferenceIndexCollection(),
      issues: [
        metadataReferenceIssue({
          code: "metadata_reference.library.invalid",
          path: collectionPath,
          targetKind: input.targetKind,
          message: `${metadataKindLabel(input.targetKind)} metadata collection must be an array for referential integrity validation.`,
        }),
      ],
    };
  }

  const entries: MetadataReferenceIndexEntry[] = [];
  const issues: MetadataReferentialIntegrityIssue[] = [];

  collectionValue.forEach((item, index) => {
    const itemPath = indexPath(collectionPath, index);
    const normalized = input.normalize(item);

    if (!normalized.valid) {
      issues.push(
        metadataReferenceIssue({
          code: "metadata_reference.library.invalid",
          path: itemPath,
          targetKind: input.targetKind,
          ...(normalized.metadataIssueCode === undefined
            ? {}
            : { metadataIssueCode: normalized.metadataIssueCode }),
          message: `${metadataKindLabel(input.targetKind)} metadata record could not be normalized for referential integrity validation.`,
        }),
      );
      return;
    }

    entries.push(
      freezeMetadataReferenceIndexEntry({
        targetKind: input.targetKind,
        metadataId: normalized.metadataId,
        path: itemPath,
        index,
      }),
    );
  });

  const collection = metadataReferenceIndexCollection(entries);
  issues.push(...duplicateMetadataIdIssues(input.targetKind, collection));

  return {
    collection,
    issues: Object.freeze(issues),
  };
}

function collectCommandMetadataReferences(
  library: unknown,
  path: string,
): {
  readonly references: readonly MetadataCommandReference[];
  readonly issues: readonly MetadataReferentialIntegrityIssue[];
} {
  if (!isRecord(library)) {
    return {
      references: EMPTY_METADATA_COMMAND_REFERENCES,
      issues: [
        metadataReferenceIssue({
          code: "metadata_reference.library.invalid",
          path,
          message:
            "Command library must be an object for metadata referential integrity validation.",
        }),
      ],
    };
  }

  const commands = library["commands"];
  const commandsPath = fieldPath(path, "commands");

  if (!Array.isArray(commands)) {
    return {
      references: EMPTY_METADATA_COMMAND_REFERENCES,
      issues: [
        metadataReferenceIssue({
          code: "metadata_reference.library.invalid",
          path: commandsPath,
          message:
            "Command library commands must be an array for metadata referential integrity validation.",
        }),
      ],
    };
  }

  const references: MetadataCommandReference[] = [];
  const issues: MetadataReferentialIntegrityIssue[] = [];

  commands.forEach((command, commandIndex) => {
    const commandPath = indexPath(commandsPath, commandIndex);

    if (!isRecord(command)) {
      issues.push(
        metadataReferenceIssue({
          code: "metadata_reference.library.invalid",
          path: commandPath,
          message:
            "Command record must be an object for metadata referential integrity validation.",
        }),
      );
      return;
    }

    const commandId = safeCommandId(command["id"]);

    collectWorkspaceCommandReference(command, commandPath, commandId, references, issues);
    collectTagCommandReferences(command, commandPath, commandId, references, issues);
    collectEnvironmentCommandReference(command, commandPath, commandId, references, issues);
    collectEnvironmentSourceCommandReference(
      command,
      commandPath,
      commandId,
      references,
      issues,
    );
  });

  return {
    references: Object.freeze(references),
    issues: Object.freeze(issues),
  };
}

function collectWorkspaceCommandReference(
  command: Readonly<Record<string, unknown>>,
  commandPath: string,
  commandId: CommandId | undefined,
  references: MetadataCommandReference[],
  issues: MetadataReferentialIntegrityIssue[],
): void {
  if (command["workspace"] === undefined) {
    return;
  }

  const referencePath = fieldPath(fieldPath(commandPath, "workspace"), "workspaceId");
  const normalized = normalizeWorkspaceAssociation(command["workspace"]);

  if (!normalized.valid) {
    const metadataIssueCode =
      normalized.issues[0]?.metadataIssueCode ?? normalized.issues[0]?.code;

    issues.push(
      commandReferenceInvalidIssue({
        path: fieldPath(commandPath, "workspace"),
        targetKind: "workspace",
        ...(commandId === undefined ? {} : { commandId }),
        ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
      }),
    );
    return;
  }

  references.push(
    commandReference({
      targetKind: "workspace",
      metadataId: normalized.association.workspaceId,
      path: referencePath,
      ...(commandId === undefined ? {} : { commandId }),
    }),
  );
}

function collectTagCommandReferences(
  command: Readonly<Record<string, unknown>>,
  commandPath: string,
  commandId: CommandId | undefined,
  references: MetadataCommandReference[],
  issues: MetadataReferentialIntegrityIssue[],
): void {
  const tags = command["tags"];

  if (!Array.isArray(tags)) {
    issues.push(
      metadataReferenceIssue({
        code: "metadata_reference.library.invalid",
        path: fieldPath(commandPath, "tags"),
        targetKind: "tag",
        ...(commandId === undefined ? {} : { commandId }),
        message:
          "Command tags must be an array for metadata referential integrity validation.",
      }),
    );
    return;
  }

  tags.forEach((tag, tagIndex) => {
    const tagPath = indexPath(fieldPath(commandPath, "tags"), tagIndex);
    const normalized = normalizeTag(tag);

    if (!normalized.valid) {
      const metadataIssueCode =
        normalized.issues[0]?.metadataIssueCode ?? normalized.issues[0]?.code;

      issues.push(
        commandReferenceInvalidIssue({
          path: tagPath,
          targetKind: "tag",
          ...(commandId === undefined ? {} : { commandId }),
          ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
        }),
      );
      return;
    }

    references.push(
      commandReference({
        targetKind: "tag",
        metadataId: normalized.tag.id,
        path: fieldPath(tagPath, "id"),
        ...(commandId === undefined ? {} : { commandId }),
      }),
    );
  });
}

function collectEnvironmentCommandReference(
  command: Readonly<Record<string, unknown>>,
  commandPath: string,
  commandId: CommandId | undefined,
  references: MetadataCommandReference[],
  issues: MetadataReferentialIntegrityIssue[],
): void {
  if (command["environment"] === undefined) {
    return;
  }

  const referencePath = fieldPath(commandPath, "environment");
  const normalized = normalizeEnvironmentMetadata(command["environment"]);

  if (!normalized.valid) {
    const metadataIssueCode =
      normalized.issues[0]?.metadataIssueCode ?? normalized.issues[0]?.code;

    issues.push(
      commandReferenceInvalidIssue({
        path: referencePath,
        targetKind: "environment",
        ...(commandId === undefined ? {} : { commandId }),
        ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
      }),
    );
    return;
  }

  references.push(
    commandReference({
      targetKind: "environment",
      metadataId: normalized.environment.id,
      path: referencePath,
      ...(commandId === undefined ? {} : { commandId }),
    }),
  );
}

function collectEnvironmentSourceCommandReference(
  command: Readonly<Record<string, unknown>>,
  commandPath: string,
  commandId: CommandId | undefined,
  references: MetadataCommandReference[],
  issues: MetadataReferentialIntegrityIssue[],
): void {
  if (command["environmentSource"] === undefined) {
    return;
  }

  const referencePath = fieldPath(
    fieldPath(commandPath, "environmentSource"),
    "id",
  );
  const normalized = normalizeEnvironmentSource(command["environmentSource"]);

  if (!normalized.valid) {
    const metadataIssueCode =
      normalized.issues[0]?.metadataIssueCode ?? normalized.issues[0]?.code;

    issues.push(
      commandReferenceInvalidIssue({
        path: fieldPath(commandPath, "environmentSource"),
        targetKind: "environment-source",
        ...(commandId === undefined ? {} : { commandId }),
        ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
      }),
    );
    return;
  }

  references.push(
    commandReference({
      targetKind: "environment-source",
      metadataId: normalized.environmentSource.id,
      path: referencePath,
      ...(commandId === undefined ? {} : { commandId }),
    }),
  );
}

interface ValidNormalizedMetadataIdResult {
  readonly valid: true;
  readonly metadataId: string;
}

interface InvalidNormalizedMetadataIdResult {
  readonly valid: false;
  readonly metadataIssueCode?: string;
}

type NormalizedMetadataIdResult =
  | ValidNormalizedMetadataIdResult
  | InvalidNormalizedMetadataIdResult;

function normalizeWorkspaceMetadataId(value: unknown): NormalizedMetadataIdResult {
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
  };
}

function normalizeTagMetadataId(value: unknown): NormalizedMetadataIdResult {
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
  };
}

function normalizeEnvironmentMetadataId(value: unknown): NormalizedMetadataIdResult {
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
  };
}

function normalizeEnvironmentSourceMetadataId(
  value: unknown,
): NormalizedMetadataIdResult {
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
  };
}

function normalizeDeleteTarget(input: MetadataDeleteBlockerInput, path: string): {
  readonly target?: NormalizedMetadataDeleteTarget;
  readonly issues: readonly MetadataReferentialIntegrityIssue[];
} {
  const metadataKind = metadataIdKindForTarget(input.targetKind);

  if (metadataKind === undefined) {
    return {
      issues: [
        metadataReferenceIssue({
          code: "metadata_delete.target.invalid",
          path: fieldPath(path, "targetKind"),
          targetKind: input.targetKind,
          message: "Metadata delete target kind is not supported.",
        }),
      ],
    };
  }

  const result = normalizeMetadataId({
    kind: metadataKind,
    id: input.targetId,
  });

  if (!result.valid) {
    return {
      issues: [
        metadataReferenceIssue({
          code: "metadata_delete.target.invalid",
          path: fieldPath(path, "targetId"),
          targetKind: input.targetKind,
          ...(result.issues[0]?.code === undefined
            ? {}
            : { metadataIssueCode: result.issues[0].code }),
          message:
            "Metadata delete target id is invalid for the selected metadata kind.",
        }),
      ],
    };
  }

  return {
    target: Object.freeze({
      targetKind: input.targetKind,
      metadataId: result.normalizedId,
    }),
    issues: EMPTY_METADATA_REFERENCE_ISSUES,
  };
}

function metadataReferenceIndexCollection(
  entries: readonly MetadataReferenceIndexEntry[],
): MetadataReferenceIndexCollection {
  const groupedEntries: Record<string, MetadataReferenceIndexEntry[]> = {};

  entries.forEach((entry) => {
    const currentEntries = groupedEntries[entry.metadataId] ?? [];
    currentEntries.push(entry);
    groupedEntries[entry.metadataId] = currentEntries;
  });

  const byId = Object.fromEntries(
    Object.entries(groupedEntries).map(([metadataId, metadataEntries]) => [
      metadataId,
      Object.freeze([...metadataEntries]),
    ]),
  ) as Readonly<Record<string, readonly MetadataReferenceIndexEntry[]>>;

  return Object.freeze({
    entries: Object.freeze([...entries]),
    byId: Object.freeze(byId),
  });
}

function duplicateMetadataIdIssues(
  targetKind: MetadataReferenceTargetKind,
  collection: MetadataReferenceIndexCollection,
): readonly MetadataReferentialIntegrityIssue[] {
  return Object.entries(collection.byId)
    .filter(([, entries]) => entries.length > 1)
    .map(([metadataId, entries]) => {
      const firstEntry = entries[0];
      const duplicateEntry = entries[1];

      if (firstEntry === undefined || duplicateEntry === undefined) {
        throw new Error("Duplicate metadata entries require at least two entries.");
      }

      return metadataReferenceIssue({
        code: duplicateIssueCode(targetKind),
        path: duplicateEntry.path,
        targetKind,
        metadataId,
        firstPath: firstEntry.path,
        relatedPaths: entries.map((entry) => entry.path),
        message: `${metadataKindLabel(targetKind)} metadata id ${metadataId} appears more than once after normalization.`,
      });
    });
}

function missingReferenceIssue(
  reference: MetadataCommandReference,
): MetadataReferentialIntegrityIssue {
  return metadataReferenceIssue({
    code: missingIssueCode(reference.targetKind),
    path: reference.path,
    targetKind: reference.targetKind,
    metadataId: reference.metadataId,
    ...(reference.commandId === undefined ? {} : { commandId: reference.commandId }),
    message: `${safeCommandMessagePrefix(reference.commandId)} references ${metadataKindLabel(reference.targetKind).toLowerCase()} metadata ${reference.metadataId}, but it is not defined in the command library.`,
  });
}

function deleteBlockerIssue(
  blocker: MetadataDeleteBlocker,
): MetadataReferentialIntegrityIssue {
  return metadataReferenceIssue({
    code: deleteIssueCode(blocker.targetKind),
    path: blocker.path,
    targetKind: blocker.targetKind,
    metadataId: blocker.metadataId,
    ...(blocker.commandId === undefined ? {} : { commandId: blocker.commandId }),
    message: `${safeCommandMessagePrefix(blocker.commandId)} still references ${metadataKindLabel(blocker.targetKind).toLowerCase()} metadata ${blocker.metadataId}. Remove or replace the association before deleting metadata.`,
  });
}

function commandReferenceInvalidIssue(input: {
  readonly path: string;
  readonly targetKind: MetadataReferenceTargetKind;
  readonly commandId?: CommandId;
  readonly metadataIssueCode?: string;
}): MetadataReferentialIntegrityIssue {
  return metadataReferenceIssue({
    code: "metadata_reference.library.invalid",
    path: input.path,
    targetKind: input.targetKind,
    ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
    ...(input.metadataIssueCode === undefined
      ? {}
      : { metadataIssueCode: input.metadataIssueCode }),
    message: `${metadataKindLabel(input.targetKind)} command reference could not be normalized for referential integrity validation.`,
  });
}

function metadataReferenceIssue(
  input: MetadataReferentialIntegrityIssue,
): MetadataReferentialIntegrityIssue {
  return Object.freeze({
    code: input.code,
    message: input.message,
    path: input.path,
    ...(input.targetKind === undefined ? {} : { targetKind: input.targetKind }),
    ...(input.metadataId === undefined ? {} : { metadataId: input.metadataId }),
    ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
    ...(input.metadataIssueCode === undefined
      ? {}
      : { metadataIssueCode: input.metadataIssueCode }),
    ...(input.firstPath === undefined ? {} : { firstPath: input.firstPath }),
    ...(input.relatedPaths === undefined
      ? {}
      : { relatedPaths: Object.freeze([...input.relatedPaths]) }),
  });
}

function commandReference(
  input: MetadataCommandReference,
): MetadataCommandReference {
  return Object.freeze({
    targetKind: input.targetKind,
    metadataId: input.metadataId,
    path: input.path,
    ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
  });
}

function metadataDeleteBlocker(
  reference: MetadataCommandReference,
): MetadataDeleteBlocker {
  return Object.freeze({
    targetKind: reference.targetKind,
    metadataId: reference.metadataId,
    path: reference.path,
    ...(reference.commandId === undefined ? {} : { commandId: reference.commandId }),
  });
}

function freezeMetadataReferenceIndexEntry(
  entry: MetadataReferenceIndexEntry,
): MetadataReferenceIndexEntry {
  return Object.freeze({ ...entry });
}

function metadataReferenceIndexResult(
  index: MetadataReferenceIndex,
  issues: readonly MetadataReferentialIntegrityIssue[],
): MetadataReferenceIndexResult {
  const frozenIssues = Object.freeze([...issues]);

  return Object.freeze({
    valid: frozenIssues.length === 0,
    index,
    issues: frozenIssues,
  });
}

function freezeMetadataDeleteBlockerResult(input: {
  readonly valid: boolean;
  readonly blocked: boolean;
  readonly target?: NormalizedMetadataDeleteTarget;
  readonly blockers: readonly MetadataDeleteBlocker[];
  readonly issues: readonly MetadataReferentialIntegrityIssue[];
}): MetadataDeleteBlockerResult {
  return Object.freeze({
    valid: input.valid,
    blocked: input.blocked,
    ...(input.target === undefined ? {} : { target: input.target }),
    blockers: Object.freeze([...input.blockers]),
    issues: Object.freeze([...input.issues]),
  });
}

function freezeMetadataReferenceIndex(
  index: MetadataReferenceIndex,
): MetadataReferenceIndex {
  return Object.freeze({
    workspaces: index.workspaces,
    tags: index.tags,
    environments: index.environments,
    environmentSources: index.environmentSources,
  });
}

function emptyMetadataReferenceIndex(): MetadataReferenceIndex {
  const emptyCollection = emptyMetadataReferenceIndexCollection();

  return freezeMetadataReferenceIndex({
    workspaces: emptyCollection,
    tags: emptyCollection,
    environments: emptyCollection,
    environmentSources: emptyCollection,
  });
}

function emptyMetadataReferenceIndexCollection(): MetadataReferenceIndexCollection {
  return Object.freeze({
    entries: Object.freeze([]),
    byId: Object.freeze({}),
  });
}

function getIndexCollection(
  index: MetadataReferenceIndex,
  targetKind: MetadataReferenceTargetKind,
): MetadataReferenceIndexCollection {
  switch (targetKind) {
    case "workspace":
      return index.workspaces;
    case "tag":
      return index.tags;
    case "environment":
      return index.environments;
    case "environment-source":
      return index.environmentSources;
  }
}

function metadataIdKindForTarget(
  targetKind: MetadataReferenceTargetKind,
): MetadataIdKind | undefined {
  switch (targetKind) {
    case "workspace":
    case "tag":
    case "environment":
      return targetKind;
    case "environment-source":
      return "environment-source";
    default:
      return undefined;
  }
}

function duplicateIssueCode(
  targetKind: MetadataReferenceTargetKind,
): MetadataReferentialIntegrityIssueCode {
  switch (targetKind) {
    case "workspace":
      return "metadata_reference.workspace.duplicate";
    case "tag":
      return "metadata_reference.tag.duplicate";
    case "environment":
      return "metadata_reference.environment.duplicate";
    case "environment-source":
      return "metadata_reference.environment_source.duplicate";
  }
}

function missingIssueCode(
  targetKind: MetadataReferenceTargetKind,
): MetadataReferentialIntegrityIssueCode {
  switch (targetKind) {
    case "workspace":
      return "metadata_reference.workspace.missing";
    case "tag":
      return "metadata_reference.tag.missing";
    case "environment":
      return "metadata_reference.environment.missing";
    case "environment-source":
      return "metadata_reference.environment_source.missing";
  }
}

function deleteIssueCode(
  targetKind: MetadataReferenceTargetKind,
): MetadataReferentialIntegrityIssueCode {
  switch (targetKind) {
    case "workspace":
      return "metadata_delete.workspace.referenced";
    case "tag":
      return "metadata_delete.tag.referenced";
    case "environment":
      return "metadata_delete.environment.referenced";
    case "environment-source":
      return "metadata_delete.environment_source.referenced";
  }
}

function metadataKindLabel(targetKind: MetadataReferenceTargetKind): string {
  switch (targetKind) {
    case "workspace":
      return "Workspace";
    case "tag":
      return "Tag";
    case "environment":
      return "Environment";
    case "environment-source":
      return "Environment source";
  }
}

function safeCommandMessagePrefix(commandId: CommandId | undefined): string {
  if (commandId === undefined) {
    return "A command";
  }

  return `Command ${commandId}`;
}

function safeCommandId(value: unknown): CommandId | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  if (!SAFE_IDENTIFIER_PATTERN.test(value)) {
    return undefined;
  }

  return value;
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
