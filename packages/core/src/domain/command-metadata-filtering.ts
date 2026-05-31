import type { CommandId } from "./command.ts";
import {
  normalizeEnvironmentMetadata,
} from "./environment.ts";
import type {
  EnvironmentMetadataSummary,
} from "./environment.ts";
import { normalizeMetadataId } from "./metadata-id.ts";
import type { MetadataIdKind } from "./metadata-id.ts";
import {
  createCommandMetadataSummary,
  createEnvironmentMetadataView,
  createTagMetadataView,
  createWorkspaceMetadataView,
} from "./metadata-view.ts";
import type {
  CommandMetadataSummary,
  EnvironmentMetadataView,
  MetadataViewIssue,
  MetadataViewResult,
  TagMetadataSummary,
  TagMetadataView,
  WorkspaceMetadataSummary,
  WorkspaceMetadataView,
} from "./metadata-view.ts";
import { normalizeTag } from "./tag.ts";
import { normalizeWorkspaceAssociation } from "./workspace.ts";

export type CommandMetadataFilterKind = "workspace" | "tag" | "environment";

export interface WorkspaceCommandMetadataFilter {
  readonly kind: "workspace";
  readonly workspaceId: unknown;
  readonly query?: unknown;
}

export interface TagCommandMetadataFilter {
  readonly kind: "tag";
  readonly tagId: unknown;
  readonly query?: unknown;
}

export interface EnvironmentCommandMetadataFilter {
  readonly kind: "environment";
  readonly environmentId: unknown;
  readonly query?: unknown;
}

export type CommandMetadataFilter =
  | WorkspaceCommandMetadataFilter
  | TagCommandMetadataFilter
  | EnvironmentCommandMetadataFilter;

export interface NormalizedWorkspaceCommandMetadataFilter {
  readonly kind: "workspace";
  readonly workspaceId: string;
  readonly metadataId: string;
}

export interface NormalizedTagCommandMetadataFilter {
  readonly kind: "tag";
  readonly tagId: string;
  readonly metadataId: string;
}

export interface NormalizedEnvironmentCommandMetadataFilter {
  readonly kind: "environment";
  readonly environmentId: string;
  readonly metadataId: string;
}

export type NormalizedCommandMetadataFilter =
  | NormalizedWorkspaceCommandMetadataFilter
  | NormalizedTagCommandMetadataFilter
  | NormalizedEnvironmentCommandMetadataFilter;

export interface CommandMetadataFilterInput {
  readonly library?: unknown;
  readonly commands?: readonly unknown[];
  readonly workspaces?: readonly unknown[];
  readonly tags?: readonly unknown[];
  readonly environments?: readonly unknown[];
  readonly filter: unknown;
}

export type CommandMetadataFilterIssueCode =
  | "command_metadata_filter.library.invalid"
  | "command_metadata_filter.filter.unsupported"
  | "command_metadata_filter.workspace_id.invalid"
  | "command_metadata_filter.workspace.missing"
  | "command_metadata_filter.tag_id.invalid"
  | "command_metadata_filter.tag.missing"
  | "command_metadata_filter.environment_id.invalid"
  | "command_metadata_filter.environment.missing"
  | "command_metadata_filter.command.invalid"
  | "command_metadata_filter.query.invalid";

export type CommandMetadataFilterIssueSeverity = "error" | "warning";

export interface CommandMetadataFilterIssue {
  readonly code: CommandMetadataFilterIssueCode;
  readonly severity: CommandMetadataFilterIssueSeverity;
  readonly message: string;
  readonly path: string;
  readonly filterKind?: CommandMetadataFilterKind;
  readonly commandId?: CommandId;
  readonly metadataId?: string;
  readonly sourceIssueCode?: string;
  readonly metadataIssueCode?: string;
  readonly relatedPaths?: readonly string[];
}

export interface CommandMetadataFilterMetadataIndex {
  readonly workspaces: Readonly<Record<string, WorkspaceMetadataSummary>>;
  readonly tags: Readonly<Record<string, TagMetadataSummary>>;
  readonly environments: Readonly<Record<string, EnvironmentMetadataSummary>>;
}

export interface CommandMetadataFilterResult {
  readonly valid: boolean;
  readonly filter?: NormalizedCommandMetadataFilter;
  readonly commandSummaries: readonly CommandMetadataSummary[];
  readonly matchCount: number;
  readonly issues: readonly CommandMetadataFilterIssue[];
  readonly queryApplied: boolean;
}

type MetadataCollectionField = "workspaces" | "tags" | "environments";
type MetadataSummaryView =
  | WorkspaceMetadataView
  | TagMetadataView
  | EnvironmentMetadataView;

interface ParsedFilterResult {
  readonly filter?: NormalizedCommandMetadataFilter | undefined;
  readonly query?: string | undefined;
  readonly issues: readonly CommandMetadataFilterIssue[];
}

interface FilterContext {
  readonly commands: readonly unknown[];
  readonly metadataIndex: CommandMetadataFilterMetadataIndex;
  readonly issues: readonly CommandMetadataFilterIssue[];
}

interface CommandMatchResult {
  readonly matched: boolean;
  readonly issues: readonly CommandMetadataFilterIssue[];
}

const EMPTY_FILTER_ISSUES: readonly CommandMetadataFilterIssue[] =
  Object.freeze([]);
const EMPTY_COMMAND_SUMMARIES: readonly CommandMetadataSummary[] =
  Object.freeze([]);
const EMPTY_METADATA_INDEX: CommandMetadataFilterMetadataIndex = Object.freeze({
  workspaces: Object.freeze({}),
  tags: Object.freeze({}),
  environments: Object.freeze({}),
});
const SAFE_COMMAND_ID_PATTERN = /^[A-Za-z0-9:_-]{1,120}$/u;

export function filterCommandsByMetadata(
  input: CommandMetadataFilterInput,
): CommandMetadataFilterResult {
  return filterCommandMetadataSummaries(input);
}

export function filterCommandMetadataSummaries(
  input: CommandMetadataFilterInput,
): CommandMetadataFilterResult {
  const parsedFilter = parseCommandMetadataFilter(input.filter);

  if (parsedFilter.filter === undefined || hasErrorIssues(parsedFilter.issues)) {
    return commandMetadataFilterResult({
      issues: parsedFilter.issues,
      commandSummaries: EMPTY_COMMAND_SUMMARIES,
      queryApplied: parsedFilter.query !== undefined,
    });
  }

  const context = resolveFilterContext(input, parsedFilter.filter.kind);
  const targetIssue = findMissingTargetIssue(
    parsedFilter.filter,
    context.metadataIndex,
  );
  const blockingIssues = [
    ...parsedFilter.issues,
    ...context.issues,
    ...(targetIssue === undefined ? [] : [targetIssue]),
  ];

  if (hasErrorIssues(blockingIssues)) {
    return commandMetadataFilterResult({
      filter: parsedFilter.filter,
      issues: blockingIssues,
      commandSummaries: EMPTY_COMMAND_SUMMARIES,
      queryApplied: parsedFilter.query !== undefined,
    });
  }

  const issues: CommandMetadataFilterIssue[] = [...blockingIssues];
  const commandSummaries: CommandMetadataSummary[] = [];

  context.commands.forEach((command, index) => {
    const commandPath = indexPath("$.commands", index);
    const match = matchCommandMetadataFilter(
      command,
      parsedFilter.filter as NormalizedCommandMetadataFilter,
      commandPath,
    );
    issues.push(...match.issues);

    if (!match.matched) {
      return;
    }

    const summary = createCommandMetadataSummary(command);

    if (!summary.valid) {
      issues.push(...metadataViewIssuesToFilterIssues(summary.issues));
      return;
    }

    if (
      parsedFilter.query !== undefined &&
      !commandSummaryMatchesSafeQuery(
        summary.view,
        parsedFilter.query,
        context.metadataIndex,
      )
    ) {
      return;
    }

    commandSummaries.push(summary.view);
  });

  return commandMetadataFilterResult({
    filter: parsedFilter.filter,
    issues,
    commandSummaries,
    queryApplied: parsedFilter.query !== undefined,
  });
}

export function matchesCommandMetadataFilter(
  command: unknown,
  filter: NormalizedCommandMetadataFilter,
): boolean {
  return matchCommandMetadataFilter(command, filter, "$").matched;
}

function parseCommandMetadataFilter(filter: unknown): ParsedFilterResult {
  if (!isRecord(filter) || typeof filter["kind"] !== "string") {
    return {
      issues: [
        filterIssue({
          code: "command_metadata_filter.filter.unsupported",
          path: "$.filter.kind",
          message: "Command metadata filter kind is not supported.",
        }),
      ],
    };
  }

  const queryResult = normalizeFilterQuery(filter["query"]);

  if (!queryResult.valid) {
    return {
      issues: [queryResult.issue],
    };
  }

  switch (filter["kind"]) {
    case "workspace":
      return parseMetadataIdFilter({
        kind: "workspace",
        id: filter["workspaceId"],
        path: "$.filter.workspaceId",
        invalidCode: "command_metadata_filter.workspace_id.invalid",
        invalidMessage:
          "Workspace metadata filter id must be a valid workspace metadata id.",
        query: queryResult.query,
      });
    case "tag":
      return parseMetadataIdFilter({
        kind: "tag",
        id: filter["tagId"],
        path: "$.filter.tagId",
        invalidCode: "command_metadata_filter.tag_id.invalid",
        invalidMessage:
          "Tag metadata filter id must be a valid tag metadata id.",
        query: queryResult.query,
      });
    case "environment":
      return parseMetadataIdFilter({
        kind: "environment",
        id: filter["environmentId"],
        path: "$.filter.environmentId",
        invalidCode: "command_metadata_filter.environment_id.invalid",
        invalidMessage:
          "Environment metadata filter id must be a valid environment metadata id.",
        query: queryResult.query,
      });
    default:
      return {
        issues: [
          filterIssue({
            code: "command_metadata_filter.filter.unsupported",
            path: "$.filter.kind",
            message: "Command metadata filter kind is not supported.",
          }),
        ],
      };
  }
}

function parseMetadataIdFilter(input: {
  readonly kind: MetadataIdKind & CommandMetadataFilterKind;
  readonly id: unknown;
  readonly path: string;
  readonly invalidCode: CommandMetadataFilterIssueCode;
  readonly invalidMessage: string;
  readonly query?: string | undefined;
}): ParsedFilterResult {
  const result = normalizeMetadataId({ kind: input.kind, id: input.id });

  if (!result.valid) {
    return {
      issues: [
        filterIssue({
          code: input.invalidCode,
          path: input.path,
          filterKind: input.kind,
          ...(result.issues[0]?.code === undefined
            ? {}
            : { metadataIssueCode: result.issues[0].code }),
          message: input.invalidMessage,
        }),
      ],
      query: input.query,
    };
  }

  return {
    filter: normalizedFilter(input.kind, result.normalizedId),
    issues: EMPTY_FILTER_ISSUES,
    query: input.query,
  };
}

function normalizeFilterQuery(value: unknown): {
  readonly valid: true;
  readonly query?: string | undefined;
} | {
  readonly valid: false;
  readonly issue: CommandMetadataFilterIssue;
} {
  if (value === undefined) {
    return { valid: true };
  }

  if (typeof value !== "string") {
    return {
      valid: false,
      issue: filterIssue({
        code: "command_metadata_filter.query.invalid",
        path: "$.filter.query",
        message: "Filter query must be a non-empty string when provided.",
      }),
    };
  }

  const query = value.trim();

  if (query.length === 0) {
    return {
      valid: false,
      issue: filterIssue({
        code: "command_metadata_filter.query.invalid",
        path: "$.filter.query",
        message: "Filter query must be a non-empty string when provided.",
      }),
    };
  }

  return { valid: true, query };
}

function resolveFilterContext(
  input: CommandMetadataFilterInput,
  filterKind: CommandMetadataFilterKind,
): FilterContext {
  if (input.library !== undefined) {
    return resolveLibraryFilterContext(input.library, filterKind);
  }

  const issues: CommandMetadataFilterIssue[] = [];
  const commands = input.commands;
  const metadataCollection = explicitMetadataCollection(input, filterKind);

  if (!Array.isArray(commands)) {
    issues.push(
      filterIssue({
        code: "command_metadata_filter.library.invalid",
        path: "$.commands",
        filterKind,
        message:
          "Command collection must be an array for command metadata filtering.",
      }),
    );
  }

  if (!Array.isArray(metadataCollection.collection)) {
    issues.push(
      filterIssue({
        code: "command_metadata_filter.library.invalid",
        path: metadataCollection.path,
        filterKind,
        message:
          "Metadata collection must be an array for command metadata filtering.",
      }),
    );
  }

  if (issues.length > 0) {
    return filterContext({
      commands: [],
      metadataIndex: EMPTY_METADATA_INDEX,
      issues,
    });
  }

  const commandCollection = Array.isArray(commands) ? commands : [];
  const collection = Array.isArray(metadataCollection.collection)
    ? metadataCollection.collection
    : [];

  const metadataIndex = buildMetadataIndex({
    collection,
    field: metadataCollection.field,
    path: metadataCollection.path,
    filterKind,
  });

  return filterContext({
    commands: commandCollection,
    metadataIndex: metadataIndex.index,
    issues: metadataIndex.issues,
  });
}

function resolveLibraryFilterContext(
  library: unknown,
  filterKind: CommandMetadataFilterKind,
): FilterContext {
  if (!isRecord(library)) {
    return filterContext({
      commands: [],
      metadataIndex: EMPTY_METADATA_INDEX,
      issues: [
        filterIssue({
          code: "command_metadata_filter.library.invalid",
          path: "$.library",
          filterKind,
          message:
            "Command library must be an object for command metadata filtering.",
        }),
      ],
    });
  }

  const commands = library["commands"];
  const field = metadataCollectionField(filterKind);
  const collection = library[field];
  const issues: CommandMetadataFilterIssue[] = [];

  if (!Array.isArray(commands)) {
    issues.push(
      filterIssue({
        code: "command_metadata_filter.library.invalid",
        path: "$.library.commands",
        filterKind,
        message:
          "Command library commands must be an array for command metadata filtering.",
      }),
    );
  }

  if (!Array.isArray(collection)) {
    issues.push(
      filterIssue({
        code: "command_metadata_filter.library.invalid",
        path: fieldPath("$.library", field),
        filterKind,
        message:
          "Command library metadata collection must be an array for command metadata filtering.",
      }),
    );
  }

  if (issues.length > 0) {
    return filterContext({
      commands: [],
      metadataIndex: EMPTY_METADATA_INDEX,
      issues,
    });
  }

  const commandCollection = Array.isArray(commands) ? commands : [];
  const metadataCollection = Array.isArray(collection) ? collection : [];

  const metadataIndex = buildMetadataIndex({
    collection: metadataCollection,
    field,
    path: fieldPath("$.library", field),
    filterKind,
  });

  return filterContext({
    commands: commandCollection,
    metadataIndex: metadataIndex.index,
    issues: metadataIndex.issues,
  });
}

function explicitMetadataCollection(
  input: CommandMetadataFilterInput,
  filterKind: CommandMetadataFilterKind,
): {
  readonly collection: readonly unknown[] | undefined;
  readonly field: MetadataCollectionField;
  readonly path: string;
} {
  switch (filterKind) {
    case "workspace":
      return {
        collection: input.workspaces,
        field: "workspaces",
        path: "$.workspaces",
      };
    case "tag":
      return {
        collection: input.tags,
        field: "tags",
        path: "$.tags",
      };
    case "environment":
      return {
        collection: input.environments,
        field: "environments",
        path: "$.environments",
      };
  }
}

function buildMetadataIndex(input: {
  readonly collection: readonly unknown[];
  readonly field: MetadataCollectionField;
  readonly path: string;
  readonly filterKind: CommandMetadataFilterKind;
}): {
  readonly index: CommandMetadataFilterMetadataIndex;
  readonly issues: readonly CommandMetadataFilterIssue[];
} {
  const summaries = new Map<string, MetadataSummaryView["summary"]>();
  const pathsById = new Map<string, string[]>();
  const issues: CommandMetadataFilterIssue[] = [];

  input.collection.forEach((metadata, index) => {
    const metadataPath = indexPath(input.path, index);
    const view = createMetadataView(input.filterKind, metadata);

    if (!view.valid) {
      issues.push(
        ...view.issues.map((issue) =>
          filterIssue({
            code: "command_metadata_filter.library.invalid",
            path: metadataPath,
            filterKind: input.filterKind,
            sourceIssueCode: issue.sourceIssueCode,
            metadataIssueCode: issue.metadataIssueCode,
            message:
              "Metadata record could not be normalized for command metadata filtering.",
          }),
        ),
      );
      return;
    }

    const metadataId = view.view.summary.id;
    summaries.set(metadataId, view.view.summary);
    const currentPaths = pathsById.get(metadataId) ?? [];
    currentPaths.push(metadataPath);
    pathsById.set(metadataId, currentPaths);
  });

  pathsById.forEach((paths, metadataId) => {
    if (paths.length < 2) {
      return;
    }

    issues.push(
      filterIssue({
        code: "command_metadata_filter.library.invalid",
        path: paths[1] ?? input.path,
        filterKind: input.filterKind,
        metadataId,
        relatedPaths: paths,
        message:
          "Metadata ids must be unique after normalization for command metadata filtering.",
      }),
    );
  });

  return {
    index: metadataIndexForCollection(input.field, summaries),
    issues: Object.freeze(issues),
  };
}

function createMetadataView(
  filterKind: CommandMetadataFilterKind,
  metadata: unknown,
): MetadataViewResult<MetadataSummaryView> {
  switch (filterKind) {
    case "workspace":
      return createWorkspaceMetadataView(metadata);
    case "tag":
      return createTagMetadataView(metadata);
    case "environment":
      return createEnvironmentMetadataView(metadata);
  }
}

function metadataIndexForCollection(
  field: MetadataCollectionField,
  summaries: ReadonlyMap<string, MetadataSummaryView["summary"]>,
): CommandMetadataFilterMetadataIndex {
  const entries = Object.fromEntries(summaries.entries());

  switch (field) {
    case "workspaces":
      return Object.freeze({
        workspaces: Object.freeze(entries) as Readonly<
          Record<string, WorkspaceMetadataSummary>
        >,
        tags: Object.freeze({}),
        environments: Object.freeze({}),
      });
    case "tags":
      return Object.freeze({
        workspaces: Object.freeze({}),
        tags: Object.freeze(entries) as Readonly<Record<string, TagMetadataSummary>>,
        environments: Object.freeze({}),
      });
    case "environments":
      return Object.freeze({
        workspaces: Object.freeze({}),
        tags: Object.freeze({}),
        environments: Object.freeze(entries) as Readonly<
          Record<string, EnvironmentMetadataSummary>
        >,
      });
  }
}

function findMissingTargetIssue(
  filter: NormalizedCommandMetadataFilter,
  index: CommandMetadataFilterMetadataIndex,
): CommandMetadataFilterIssue | undefined {
  const exists = metadataSummaryForFilter(filter, index) !== undefined;

  if (exists) {
    return undefined;
  }

  switch (filter.kind) {
    case "workspace":
      return missingTargetIssue(
        "command_metadata_filter.workspace.missing",
        "Workspace metadata was not found in the command library.",
        filter,
      );
    case "tag":
      return missingTargetIssue(
        "command_metadata_filter.tag.missing",
        "Tag metadata was not found in the command library.",
        filter,
      );
    case "environment":
      return missingTargetIssue(
        "command_metadata_filter.environment.missing",
        "Environment metadata was not found in the command library.",
        filter,
      );
  }
}

function missingTargetIssue(
  code: CommandMetadataFilterIssueCode,
  message: string,
  filter: NormalizedCommandMetadataFilter,
): CommandMetadataFilterIssue {
  return filterIssue({
    code,
    path: "$.filter",
    filterKind: filter.kind,
    metadataId: filter.metadataId,
    message,
  });
}

function metadataSummaryForFilter(
  filter: NormalizedCommandMetadataFilter,
  index: CommandMetadataFilterMetadataIndex,
): WorkspaceMetadataSummary | TagMetadataSummary | EnvironmentMetadataSummary | undefined {
  switch (filter.kind) {
    case "workspace":
      return index.workspaces[filter.workspaceId];
    case "tag":
      return index.tags[filter.tagId];
    case "environment":
      return index.environments[filter.environmentId];
  }
}

function matchCommandMetadataFilter(
  command: unknown,
  filter: NormalizedCommandMetadataFilter,
  path: string,
): CommandMatchResult {
  if (!isRecord(command)) {
    return commandMatchResult(false, [
      filterIssue({
        code: "command_metadata_filter.command.invalid",
        severity: "warning",
        path,
        filterKind: filter.kind,
        message:
          "Command record could not be normalized for command metadata filtering.",
      }),
    ]);
  }

  const commandId = safeCommandId(command["id"]);

  switch (filter.kind) {
    case "workspace":
      return matchWorkspaceCommandMetadata(command, filter, path, commandId);
    case "tag":
      return matchTagCommandMetadata(command, filter, path, commandId);
    case "environment":
      return matchEnvironmentCommandMetadata(command, filter, path, commandId);
  }
}

function matchWorkspaceCommandMetadata(
  command: Readonly<Record<string, unknown>>,
  filter: NormalizedWorkspaceCommandMetadataFilter,
  path: string,
  commandId: CommandId | undefined,
): CommandMatchResult {
  if (command["workspace"] === undefined) {
    return commandMatchResult(false, EMPTY_FILTER_ISSUES);
  }

  const result = normalizeWorkspaceAssociation(command["workspace"]);

  if (!result.valid) {
    return commandMatchResult(false, [
      commandInvalidIssue({
        path: fieldPath(path, "workspace"),
        filterKind: filter.kind,
        commandId,
        sourceIssueCode: result.issues[0]?.code,
        metadataIssueCode: result.issues[0]?.metadataIssueCode,
      }),
    ]);
  }

  return commandMatchResult(
    result.association.workspaceId === filter.workspaceId,
    EMPTY_FILTER_ISSUES,
  );
}

function matchTagCommandMetadata(
  command: Readonly<Record<string, unknown>>,
  filter: NormalizedTagCommandMetadataFilter,
  path: string,
  commandId: CommandId | undefined,
): CommandMatchResult {
  const tags = command["tags"];

  if (tags === undefined) {
    return commandMatchResult(false, EMPTY_FILTER_ISSUES);
  }

  if (!Array.isArray(tags)) {
    return commandMatchResult(false, [
      commandInvalidIssue({
        path: fieldPath(path, "tags"),
        filterKind: filter.kind,
        commandId,
        sourceIssueCode: "command.tags.not_array",
      }),
    ]);
  }

  const issues: CommandMetadataFilterIssue[] = [];
  let matched = false;

  tags.forEach((tag, tagIndex) => {
    const result = normalizeTag(tag);

    if (!result.valid) {
      issues.push(
        commandInvalidIssue({
          path: indexPath(fieldPath(path, "tags"), tagIndex),
          filterKind: filter.kind,
          commandId,
          sourceIssueCode: result.issues[0]?.code,
          metadataIssueCode: result.issues[0]?.metadataIssueCode,
        }),
      );
      return;
    }

    if (result.tag.id === filter.tagId) {
      matched = true;
    }
  });

  return commandMatchResult(matched, issues);
}

function matchEnvironmentCommandMetadata(
  command: Readonly<Record<string, unknown>>,
  filter: NormalizedEnvironmentCommandMetadataFilter,
  path: string,
  commandId: CommandId | undefined,
): CommandMatchResult {
  if (command["environment"] === undefined) {
    return commandMatchResult(false, EMPTY_FILTER_ISSUES);
  }

  const result = normalizeEnvironmentMetadata(command["environment"]);

  if (!result.valid) {
    return commandMatchResult(false, [
      commandInvalidIssue({
        path: fieldPath(path, "environment"),
        filterKind: filter.kind,
        commandId,
        sourceIssueCode: result.issues[0]?.code,
        metadataIssueCode: result.issues[0]?.metadataIssueCode,
      }),
    ]);
  }

  return commandMatchResult(
    result.environment.id === filter.environmentId,
    EMPTY_FILTER_ISSUES,
  );
}

function commandSummaryMatchesSafeQuery(
  summary: CommandMetadataSummary,
  query: string,
  metadataIndex: CommandMetadataFilterMetadataIndex,
): boolean {
  const normalizedQuery = query.toLowerCase();
  const safeFields = safeCommandQueryFields(summary, metadataIndex);

  return safeFields.some((field) => field.toLowerCase().includes(normalizedQuery));
}

function safeCommandQueryFields(
  summary: CommandMetadataSummary,
  metadataIndex: CommandMetadataFilterMetadataIndex,
): readonly string[] {
  const fields: string[] = [summary.commandId];

  if (summary.workspace !== null) {
    fields.push(summary.workspace.id);

    const workspace = metadataIndex.workspaces[summary.workspace.id];
    if (workspace !== undefined) {
      fields.push(workspace.name);
    }
  }

  summary.tags.forEach((tag) => {
    fields.push(tag.id, tag.label);
  });

  if (summary.environment !== null) {
    fields.push(
      summary.environment.id,
      summary.environment.kind,
      summary.environment.name,
    );
  }

  return Object.freeze(fields);
}

function metadataViewIssuesToFilterIssues(
  issues: readonly MetadataViewIssue[],
): readonly CommandMetadataFilterIssue[] {
  return Object.freeze(
    issues.map((issue) =>
      filterIssue({
        code: "command_metadata_filter.command.invalid",
        severity: "warning",
        path: issue.path,
        commandId: issue.commandId,
        metadataId: issue.metadataId,
        sourceIssueCode: issue.sourceIssueCode,
        metadataIssueCode: issue.metadataIssueCode,
        message:
          "Command metadata summary could not be normalized for command metadata filtering.",
      }),
    ),
  );
}

function normalizedFilter(
  kind: CommandMetadataFilterKind,
  metadataId: string,
): NormalizedCommandMetadataFilter {
  switch (kind) {
    case "workspace":
      return Object.freeze({
        kind,
        workspaceId: metadataId,
        metadataId,
      });
    case "tag":
      return Object.freeze({
        kind,
        tagId: metadataId,
        metadataId,
      });
    case "environment":
      return Object.freeze({
        kind,
        environmentId: metadataId,
        metadataId,
      });
  }
}

function commandMetadataFilterResult(input: {
  readonly filter?: NormalizedCommandMetadataFilter | undefined;
  readonly issues: readonly CommandMetadataFilterIssue[];
  readonly commandSummaries: readonly CommandMetadataSummary[];
  readonly queryApplied: boolean;
}): CommandMetadataFilterResult {
  const issues = Object.freeze([...input.issues]);
  const commandSummaries = Object.freeze([...input.commandSummaries]);

  return Object.freeze({
    valid: !hasErrorIssues(issues),
    ...(input.filter === undefined ? {} : { filter: input.filter }),
    commandSummaries,
    matchCount: commandSummaries.length,
    issues,
    queryApplied: input.queryApplied,
  });
}

function filterContext(input: FilterContext): FilterContext {
  return Object.freeze({
    commands: Object.freeze([...input.commands]),
    metadataIndex: input.metadataIndex,
    issues: Object.freeze([...input.issues]),
  });
}

function commandMatchResult(
  matched: boolean,
  issues: readonly CommandMetadataFilterIssue[],
): CommandMatchResult {
  return Object.freeze({
    matched,
    issues: Object.freeze([...issues]),
  });
}

function commandInvalidIssue(input: {
  readonly path: string;
  readonly filterKind: CommandMetadataFilterKind;
  readonly commandId?: CommandId | undefined;
  readonly sourceIssueCode?: string | undefined;
  readonly metadataIssueCode?: string | undefined;
}): CommandMetadataFilterIssue {
  return filterIssue({
    code: "command_metadata_filter.command.invalid",
    severity: "warning",
    path: input.path,
    filterKind: input.filterKind,
    commandId: input.commandId,
    sourceIssueCode: input.sourceIssueCode,
    metadataIssueCode: input.metadataIssueCode,
    message:
      "Command metadata could not be normalized for command metadata filtering.",
  });
}

function filterIssue(input: {
  readonly code: CommandMetadataFilterIssueCode;
  readonly message: string;
  readonly path: string;
  readonly severity?: CommandMetadataFilterIssueSeverity | undefined;
  readonly filterKind?: CommandMetadataFilterKind | undefined;
  readonly commandId?: CommandId | undefined;
  readonly metadataId?: string | undefined;
  readonly sourceIssueCode?: string | undefined;
  readonly metadataIssueCode?: string | undefined;
  readonly relatedPaths?: readonly string[] | undefined;
}): CommandMetadataFilterIssue {
  return Object.freeze({
    code: input.code,
    severity: input.severity ?? "error",
    message: input.message,
    path: input.path,
    ...(input.filterKind === undefined ? {} : { filterKind: input.filterKind }),
    ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
    ...(input.metadataId === undefined ? {} : { metadataId: input.metadataId }),
    ...(input.sourceIssueCode === undefined
      ? {}
      : { sourceIssueCode: input.sourceIssueCode }),
    ...(input.metadataIssueCode === undefined
      ? {}
      : { metadataIssueCode: input.metadataIssueCode }),
    ...(input.relatedPaths === undefined
      ? {}
      : { relatedPaths: Object.freeze([...input.relatedPaths]) }),
  });
}

function hasErrorIssues(issues: readonly CommandMetadataFilterIssue[]): boolean {
  return issues.some((issue) => issue.severity === "error");
}

function metadataCollectionField(
  filterKind: CommandMetadataFilterKind,
): MetadataCollectionField {
  switch (filterKind) {
    case "workspace":
      return "workspaces";
    case "tag":
      return "tags";
    case "environment":
      return "environments";
  }
}

function safeCommandId(value: unknown): CommandId | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();

  if (!SAFE_COMMAND_ID_PATTERN.test(normalized)) {
    return undefined;
  }

  return normalized;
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
