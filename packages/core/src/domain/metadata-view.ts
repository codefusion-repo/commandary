import type { CommandId } from "./command.ts";
import {
  createEnvironmentMetadataSummary,
  createEnvironmentSourceSummary,
  detectProductionLikeEnvironmentMetadata,
  normalizeEnvironmentMetadata,
  normalizeEnvironmentSource,
} from "./environment.ts";
import type {
  EnvironmentIssue,
  EnvironmentMetadataSummary,
  EnvironmentSourceId,
  EnvironmentSourceIssue,
  EnvironmentSourceKind,
  EnvironmentSourceSummary,
  NormalizedEnvironmentMetadata,
  NormalizedEnvironmentSource,
  ProductionLikeEnvironmentSignalCode,
  ProductionLikeEnvironmentSignalSource,
} from "./environment.ts";
import { normalizeTag, createTagSummary } from "./tag.ts";
import type { Tag, TagIssue, TagSummary } from "./tag.ts";
import {
  createWorkspaceSummary,
  normalizeWorkspace,
  normalizeWorkspaceAssociation,
} from "./workspace.ts";
import type {
  WorkspaceAssociation,
  WorkspaceId,
  WorkspaceIssue,
  WorkspaceSummary,
} from "./workspace.ts";

export type MetadataViewIssueCode =
  | "metadata_view.input.invalid"
  | "metadata_view.workspace.invalid"
  | "metadata_view.tag.invalid"
  | "metadata_view.environment.invalid"
  | "metadata_view.environment_source.invalid"
  | "metadata_view.command.invalid"
  | "metadata_view.library.invalid";

export type MetadataViewIssueSeverity = "error";

export interface MetadataViewIssue {
  readonly code: MetadataViewIssueCode;
  readonly severity: MetadataViewIssueSeverity;
  readonly message: string;
  readonly path: string;
  readonly commandId?: CommandId;
  readonly metadataId?: string;
  readonly sourceIssueCode?: string;
  readonly metadataIssueCode?: string;
}

export interface ValidMetadataViewResult<TView> {
  readonly valid: true;
  readonly view: TView;
  readonly issues: readonly MetadataViewIssue[];
}

export interface InvalidMetadataViewResult {
  readonly valid: false;
  readonly issues: readonly MetadataViewIssue[];
}

export type MetadataViewResult<TView> =
  | ValidMetadataViewResult<TView>
  | InvalidMetadataViewResult;

export type WorkspaceMetadataSummary = WorkspaceSummary;

export type WorkspaceMetadataDetail = WorkspaceSummary;

export interface WorkspaceMetadataView {
  readonly summary: WorkspaceMetadataSummary;
  readonly detail: WorkspaceMetadataDetail;
}

export type TagMetadataSummary = TagSummary;

export type TagMetadataDetail = TagSummary;

export interface TagMetadataView {
  readonly summary: TagMetadataSummary;
  readonly detail: TagMetadataDetail;
}

export interface EnvironmentMetadataDetail extends EnvironmentMetadataSummary {
  readonly productionLikeAdvisory: ProductionLikeAdvisory;
}

export interface ProductionLikeAdvisory {
  readonly productionLike: boolean;
  readonly signalCodes: readonly ProductionLikeEnvironmentSignalCode[];
  readonly signalSources: readonly ProductionLikeEnvironmentSignalSource[];
  readonly message: string;
}

export interface EnvironmentMetadataView {
  readonly summary: EnvironmentMetadataSummary;
  readonly detail: EnvironmentMetadataDetail;
}

export type EnvironmentSourceMetadataSummary = EnvironmentSourceSummary;

export type EnvironmentSourceMetadataDetail = EnvironmentSourceSummary;

export interface EnvironmentSourceMetadataView {
  readonly summary: EnvironmentSourceMetadataSummary;
  readonly detail: EnvironmentSourceMetadataDetail;
}

export interface CommandWorkspaceMetadataReference {
  readonly id: WorkspaceId;
}

export interface CommandEnvironmentSourceMetadataSummary {
  readonly id: EnvironmentSourceId;
  readonly kind: EnvironmentSourceKind;
}

export interface CommandMetadataSummary {
  readonly commandId: CommandId;
  readonly workspace: CommandWorkspaceMetadataReference | null;
  readonly tags: readonly TagMetadataSummary[];
  readonly environment: EnvironmentMetadataSummary | null;
  readonly environmentSource: CommandEnvironmentSourceMetadataSummary | null;
}

export interface CommandMetadataDetail {
  readonly commandId: CommandId;
  readonly workspace: CommandWorkspaceMetadataReference | null;
  readonly tags: readonly TagMetadataDetail[];
  readonly environment: EnvironmentMetadataDetail | null;
  readonly environmentSource: EnvironmentSourceMetadataDetail | null;
}

export interface CommandLibraryMetadataInventorySummary {
  readonly commandCount: number;
  readonly metadataCounts: CommandLibraryMetadataCounts;
  readonly workspaces: readonly WorkspaceMetadataSummary[];
  readonly tags: readonly TagMetadataSummary[];
  readonly environments: readonly EnvironmentMetadataSummary[];
  readonly environmentSources: readonly EnvironmentSourceMetadataSummary[];
  readonly commands: readonly CommandMetadataSummary[];
}

export interface CommandLibraryMetadataCounts {
  readonly workspaces: number;
  readonly tags: number;
  readonly environments: number;
  readonly environmentSources: number;
}

interface NormalizedCommandMetadata {
  readonly commandId: CommandId;
  readonly workspace: CommandWorkspaceMetadataReference | null;
  readonly tags: readonly Tag[];
  readonly environment: NormalizedEnvironmentMetadata | null;
  readonly environmentSource: NormalizedEnvironmentSource | null;
}

interface ValidNormalizedCommandMetadataResult {
  readonly valid: true;
  readonly command: NormalizedCommandMetadata;
  readonly issues: readonly MetadataViewIssue[];
}

interface InvalidNormalizedCommandMetadataResult {
  readonly valid: false;
  readonly issues: readonly MetadataViewIssue[];
}

type NormalizedCommandMetadataResult =
  | ValidNormalizedCommandMetadataResult
  | InvalidNormalizedCommandMetadataResult;

interface DomainIssue {
  readonly code: string;
  readonly field?: string;
  readonly metadataIssueCode?: string;
}

const EMPTY_METADATA_VIEW_ISSUES: readonly MetadataViewIssue[] =
  Object.freeze([]);

const WORKSPACE_METADATA_VIEW_INVALID_MESSAGE =
  "Workspace metadata could not be normalized for safe metadata view.";
const TAG_METADATA_VIEW_INVALID_MESSAGE =
  "Tag metadata could not be normalized for safe metadata view.";
const ENVIRONMENT_METADATA_VIEW_INVALID_MESSAGE =
  "Environment metadata could not be normalized for safe metadata view.";
const ENVIRONMENT_SOURCE_METADATA_VIEW_INVALID_MESSAGE =
  "Environment source metadata could not be normalized for safe metadata view.";
const COMMAND_METADATA_VIEW_INVALID_MESSAGE =
  "Command metadata could not be normalized for safe metadata view.";
const LIBRARY_METADATA_VIEW_INVALID_MESSAGE =
  "Command library metadata inventory could not be normalized for safe metadata view.";

const SAFE_COMMAND_ID_PATTERN = /^[A-Za-z0-9:_-]{1,120}$/u;

export function createWorkspaceMetadataView(
  input: unknown,
): MetadataViewResult<WorkspaceMetadataView> {
  const result = normalizeWorkspace(input);

  if (!result.valid) {
    return invalidMetadataViewResult(
      result.issues.map((issue) =>
        issueFromDomainIssue({
          issue,
          code: "metadata_view.workspace.invalid",
          message: WORKSPACE_METADATA_VIEW_INVALID_MESSAGE,
          basePath: "$",
        }),
      ),
    );
  }

  const summary = createWorkspaceSummary(result.workspace);

  return validMetadataViewResult({
    summary,
    detail: createWorkspaceMetadataDetail(result.workspace),
  });
}

export function createTagMetadataView(
  input: unknown,
): MetadataViewResult<TagMetadataView> {
  const result = normalizeTag(input);

  if (!result.valid) {
    return invalidMetadataViewResult(
      result.issues.map((issue) =>
        issueFromDomainIssue({
          issue,
          code: "metadata_view.tag.invalid",
          message: TAG_METADATA_VIEW_INVALID_MESSAGE,
          basePath: "$",
        }),
      ),
    );
  }

  const summary = createTagSummary(result.tag);

  return validMetadataViewResult({
    summary,
    detail: createTagMetadataDetail(result.tag),
  });
}

export function createEnvironmentMetadataView(
  input: unknown,
): MetadataViewResult<EnvironmentMetadataView> {
  const result = normalizeEnvironmentMetadata(input);

  if (!result.valid) {
    return invalidMetadataViewResult(
      result.issues.map((issue) =>
        issueFromDomainIssue({
          issue,
          code: "metadata_view.environment.invalid",
          message: ENVIRONMENT_METADATA_VIEW_INVALID_MESSAGE,
          basePath: "$",
        }),
      ),
    );
  }

  return validMetadataViewResult({
    summary: createEnvironmentMetadataSummary(result.environment),
    detail: createEnvironmentMetadataDetail(result.environment),
  });
}

export function createEnvironmentSourceMetadataView(
  input: unknown,
): MetadataViewResult<EnvironmentSourceMetadataView> {
  const result = normalizeEnvironmentSource(input);

  if (!result.valid) {
    return invalidMetadataViewResult(
      result.issues.map((issue) =>
        issueFromDomainIssue({
          issue,
          code: "metadata_view.environment_source.invalid",
          message: ENVIRONMENT_SOURCE_METADATA_VIEW_INVALID_MESSAGE,
          basePath: "$",
        }),
      ),
    );
  }

  const summary = createEnvironmentSourceSummary(result.environmentSource);

  return validMetadataViewResult({
    summary,
    detail: createEnvironmentSourceMetadataDetail(result.environmentSource),
  });
}

export function createCommandMetadataSummary(
  input: unknown,
): MetadataViewResult<CommandMetadataSummary> {
  const result = normalizeCommandMetadata(input, {
    basePath: "$",
    issueCode: "metadata_view.command.invalid",
    message: COMMAND_METADATA_VIEW_INVALID_MESSAGE,
  });

  if (!result.valid) {
    return invalidMetadataViewResult(result.issues);
  }

  return validMetadataViewResult(createCommandSummary(result.command));
}

export function createCommandMetadataDetail(
  input: unknown,
): MetadataViewResult<CommandMetadataDetail> {
  const result = normalizeCommandMetadata(input, {
    basePath: "$",
    issueCode: "metadata_view.command.invalid",
    message: COMMAND_METADATA_VIEW_INVALID_MESSAGE,
  });

  if (!result.valid) {
    return invalidMetadataViewResult(result.issues);
  }

  return validMetadataViewResult(createCommandDetail(result.command));
}

export function createCommandLibraryMetadataInventorySummary(
  input: unknown,
): MetadataViewResult<CommandLibraryMetadataInventorySummary> {
  if (!isRecord(input)) {
    return invalidMetadataViewResult([
      metadataViewIssue({
        code: "metadata_view.library.invalid",
        message: LIBRARY_METADATA_VIEW_INVALID_MESSAGE,
        path: "$",
        sourceIssueCode: "metadata_view.input.invalid",
      }),
    ]);
  }

  const issues: MetadataViewIssue[] = [];
  const workspaces = normalizeArrayField(
    input,
    "workspaces",
    "$",
    issues,
  ).map((workspace, index) => {
    const result = normalizeWorkspace(workspace);
    if (!result.valid) {
      issues.push(
        ...result.issues.map((issue) =>
          issueFromDomainIssue({
            issue,
            code: "metadata_view.library.invalid",
            message: LIBRARY_METADATA_VIEW_INVALID_MESSAGE,
            basePath: indexPath(fieldPath("$", "workspaces"), index),
          }),
        ),
      );
      return undefined;
    }

    return result.workspace;
  });
  const tags = normalizeArrayField(input, "tags", "$", issues).map(
    (tag, index) => {
      const result = normalizeTag(tag);
      if (!result.valid) {
        issues.push(
          ...result.issues.map((issue) =>
            issueFromDomainIssue({
              issue,
              code: "metadata_view.library.invalid",
              message: LIBRARY_METADATA_VIEW_INVALID_MESSAGE,
              basePath: indexPath(fieldPath("$", "tags"), index),
            }),
          ),
        );
        return undefined;
      }

      return result.tag;
    },
  );
  const environments = normalizeArrayField(
    input,
    "environments",
    "$",
    issues,
  ).map((environment, index) => {
    const result = normalizeEnvironmentMetadata(environment);
    if (!result.valid) {
      issues.push(
        ...result.issues.map((issue) =>
          issueFromDomainIssue({
            issue,
            code: "metadata_view.library.invalid",
            message: LIBRARY_METADATA_VIEW_INVALID_MESSAGE,
            basePath: indexPath(fieldPath("$", "environments"), index),
          }),
        ),
      );
      return undefined;
    }

    return result.environment;
  });
  const environmentSources = normalizeArrayField(
    input,
    "environmentSources",
    "$",
    issues,
  ).map((environmentSource, index) => {
    const result = normalizeEnvironmentSource(environmentSource);
    if (!result.valid) {
      issues.push(
        ...result.issues.map((issue) =>
          issueFromDomainIssue({
            issue,
            code: "metadata_view.library.invalid",
            message: LIBRARY_METADATA_VIEW_INVALID_MESSAGE,
            basePath: indexPath(fieldPath("$", "environmentSources"), index),
          }),
        ),
      );
      return undefined;
    }

    return result.environmentSource;
  });
  const commands = normalizeArrayField(input, "commands", "$", issues).map(
    (command, index) => {
      const result = normalizeCommandMetadata(command, {
        basePath: indexPath(fieldPath("$", "commands"), index),
        issueCode: "metadata_view.library.invalid",
        message: LIBRARY_METADATA_VIEW_INVALID_MESSAGE,
      });
      if (!result.valid) {
        issues.push(...result.issues);
        return undefined;
      }

      return result.command;
    },
  );

  if (issues.length > 0) {
    return invalidMetadataViewResult(issues);
  }

  const workspaceSummaries = defined(workspaces).map(createWorkspaceSummary);
  const tagSummaries = defined(tags).map(createTagSummary);
  const environmentSummaries = defined(environments).map(
    createEnvironmentMetadataSummary,
  );
  const environmentSourceSummaries = defined(environmentSources).map(
    createEnvironmentSourceSummary,
  );
  const commandSummaries = defined(commands).map(createCommandSummary);

  return validMetadataViewResult({
    commandCount: commandSummaries.length,
    metadataCounts: Object.freeze({
      workspaces: workspaceSummaries.length,
      tags: tagSummaries.length,
      environments: environmentSummaries.length,
      environmentSources: environmentSourceSummaries.length,
    }),
    workspaces: Object.freeze(workspaceSummaries),
    tags: Object.freeze(tagSummaries),
    environments: Object.freeze(environmentSummaries),
    environmentSources: Object.freeze(environmentSourceSummaries),
    commands: Object.freeze(commandSummaries),
  });
}

function createWorkspaceMetadataDetail(
  workspace: WorkspaceSummary,
): WorkspaceMetadataDetail {
  // Workspace context can contain local project details, so detail remains summary-shaped.
  return Object.freeze({
    id: workspace.id,
    name: workspace.name,
    ...(workspace.description === undefined
      ? {}
      : { description: workspace.description }),
  });
}

function createTagMetadataDetail(tag: Tag): TagMetadataDetail {
  return Object.freeze({
    id: tag.id,
    label: tag.label,
    ...(tag.description === undefined ? {} : { description: tag.description }),
  });
}

function createEnvironmentMetadataDetail(
  environment: NormalizedEnvironmentMetadata,
): EnvironmentMetadataDetail {
  const summary = createEnvironmentMetadataSummary(environment);
  const productionLike = detectProductionLikeEnvironmentMetadata(environment);

  return Object.freeze({
    ...summary,
    productionLikeAdvisory: Object.freeze({
      productionLike: productionLike.productionLike,
      signalCodes: Object.freeze(
        productionLike.signals.map((signal) => signal.code),
      ),
      signalSources: Object.freeze(
        productionLike.signals.map((signal) => signal.source),
      ),
      message: productionLike.message,
    }),
  });
}

function createEnvironmentSourceMetadataDetail(
  source: NormalizedEnvironmentSource,
): EnvironmentSourceMetadataDetail {
  return Object.freeze({
    id: source.id,
    kind: source.kind,
    ...(source.label === undefined ? {} : { label: source.label }),
    ...(source.description === undefined
      ? {}
      : { description: source.description }),
  });
}

function normalizeCommandMetadata(
  input: unknown,
  context: {
    readonly basePath: string;
    readonly issueCode: MetadataViewIssueCode;
    readonly message: string;
  },
): NormalizedCommandMetadataResult {
  if (!isRecord(input)) {
    return invalidNormalizedCommandMetadataResult([
      metadataViewIssue({
        code: context.issueCode,
        message: context.message,
        path: context.basePath,
        sourceIssueCode: "metadata_view.input.invalid",
      }),
    ]);
  }

  const issues: MetadataViewIssue[] = [];
  const commandId = normalizeCommandId(input["id"], {
    basePath: context.basePath,
    issueCode: context.issueCode,
    message: context.message,
    issues,
  });
  const workspace = normalizeCommandWorkspace(input["workspace"], {
    basePath: context.basePath,
    commandId,
    issueCode: context.issueCode,
    message: context.message,
    issues,
  });
  const tags = normalizeCommandTags(input["tags"], {
    basePath: context.basePath,
    commandId,
    issueCode: context.issueCode,
    message: context.message,
    issues,
  });
  const environment = normalizeCommandEnvironment(input["environment"], {
    basePath: context.basePath,
    commandId,
    issueCode: context.issueCode,
    message: context.message,
    issues,
  });
  const environmentSource = normalizeCommandEnvironmentSource(
    input["environmentSource"],
    {
      basePath: context.basePath,
      commandId,
      issueCode: context.issueCode,
      message: context.message,
      issues,
    },
  );

  if (commandId === undefined || issues.length > 0) {
    return invalidNormalizedCommandMetadataResult(issues);
  }

  return Object.freeze({
    valid: true,
    command: Object.freeze({
      commandId,
      workspace,
      tags: Object.freeze(tags),
      environment,
      environmentSource,
    }),
    issues: EMPTY_METADATA_VIEW_ISSUES,
  });
}

function normalizeCommandId(
  value: unknown,
  context: {
    readonly basePath: string;
    readonly issueCode: MetadataViewIssueCode;
    readonly message: string;
    readonly issues: MetadataViewIssue[];
  },
): CommandId | undefined {
  if (typeof value !== "string") {
    context.issues.push(
      metadataViewIssue({
        code: context.issueCode,
        message: context.message,
        path: fieldPath(context.basePath, "id"),
        sourceIssueCode: "command.id.invalid",
      }),
    );
    return undefined;
  }

  const normalized = value.trim();

  if (
    normalized.length === 0 ||
    !SAFE_COMMAND_ID_PATTERN.test(normalized)
  ) {
    context.issues.push(
      metadataViewIssue({
        code: context.issueCode,
        message: context.message,
        path: fieldPath(context.basePath, "id"),
        sourceIssueCode: "command.id.invalid",
      }),
    );
    return undefined;
  }

  return normalized;
}

function normalizeCommandWorkspace(
  value: unknown,
  context: {
    readonly basePath: string;
    readonly commandId?: CommandId | undefined;
    readonly issueCode: MetadataViewIssueCode;
    readonly message: string;
    readonly issues: MetadataViewIssue[];
  },
): CommandWorkspaceMetadataReference | null {
  if (value === undefined) {
    return null;
  }

  const result = normalizeWorkspaceAssociation(value);
  if (!result.valid) {
    context.issues.push(
      ...result.issues.map((issue) =>
        issueFromDomainIssue({
          issue,
          code: context.issueCode,
          message: context.message,
          basePath: fieldPath(context.basePath, "workspace"),
          commandId: context.commandId,
        }),
      ),
    );
    return null;
  }

  return createWorkspaceReference(result.association);
}

function normalizeCommandTags(
  value: unknown,
  context: {
    readonly basePath: string;
    readonly commandId?: CommandId | undefined;
    readonly issueCode: MetadataViewIssueCode;
    readonly message: string;
    readonly issues: MetadataViewIssue[];
  },
): readonly Tag[] {
  if (value === undefined) {
    return Object.freeze([]);
  }

  if (!Array.isArray(value)) {
    context.issues.push(
      metadataViewIssue({
        code: context.issueCode,
        message: context.message,
        path: fieldPath(context.basePath, "tags"),
        commandId: context.commandId,
        sourceIssueCode: "command.tags.not_array",
      }),
    );
    return Object.freeze([]);
  }

  const tags: Tag[] = [];
  value.forEach((tag, index) => {
    const result = normalizeTag(tag);
    if (!result.valid) {
      context.issues.push(
        ...result.issues.map((issue) =>
          issueFromDomainIssue({
            issue,
            code: context.issueCode,
            message: context.message,
            basePath: indexPath(fieldPath(context.basePath, "tags"), index),
            commandId: context.commandId,
          }),
        ),
      );
      return;
    }

    tags.push(result.tag);
  });

  return Object.freeze(tags);
}

function normalizeCommandEnvironment(
  value: unknown,
  context: {
    readonly basePath: string;
    readonly commandId?: CommandId | undefined;
    readonly issueCode: MetadataViewIssueCode;
    readonly message: string;
    readonly issues: MetadataViewIssue[];
  },
): NormalizedEnvironmentMetadata | null {
  if (value === undefined) {
    return null;
  }

  const result = normalizeEnvironmentMetadata(value);
  if (!result.valid) {
    context.issues.push(
      ...result.issues.map((issue) =>
        issueFromDomainIssue({
          issue,
          code: context.issueCode,
          message: context.message,
          basePath: fieldPath(context.basePath, "environment"),
          commandId: context.commandId,
        }),
      ),
    );
    return null;
  }

  return result.environment;
}

function normalizeCommandEnvironmentSource(
  value: unknown,
  context: {
    readonly basePath: string;
    readonly commandId?: CommandId | undefined;
    readonly issueCode: MetadataViewIssueCode;
    readonly message: string;
    readonly issues: MetadataViewIssue[];
  },
): NormalizedEnvironmentSource | null {
  if (value === undefined) {
    return null;
  }

  const result = normalizeEnvironmentSource(value);
  if (!result.valid) {
    context.issues.push(
      ...result.issues.map((issue) =>
        issueFromDomainIssue({
          issue,
          code: context.issueCode,
          message: context.message,
          basePath: fieldPath(context.basePath, "environmentSource"),
          commandId: context.commandId,
        }),
      ),
    );
    return null;
  }

  return result.environmentSource;
}

function createCommandSummary(
  command: NormalizedCommandMetadata,
): CommandMetadataSummary {
  return Object.freeze({
    commandId: command.commandId,
    workspace: command.workspace,
    tags: Object.freeze(command.tags.map(createTagSummary)),
    environment: command.environment === null
      ? null
      : createEnvironmentMetadataSummary(command.environment),
    environmentSource: command.environmentSource === null
      ? null
      : createCommandEnvironmentSourceSummary(command.environmentSource),
  });
}

function createCommandDetail(
  command: NormalizedCommandMetadata,
): CommandMetadataDetail {
  return Object.freeze({
    commandId: command.commandId,
    workspace: command.workspace,
    tags: Object.freeze(command.tags.map(createTagMetadataDetail)),
    environment: command.environment === null
      ? null
      : createEnvironmentMetadataDetail(command.environment),
    environmentSource: command.environmentSource === null
      ? null
      : createEnvironmentSourceMetadataDetail(command.environmentSource),
  });
}

function createCommandEnvironmentSourceSummary(
  source: NormalizedEnvironmentSource,
): CommandEnvironmentSourceMetadataSummary {
  return Object.freeze({
    id: source.id,
    kind: source.kind,
  });
}

function createWorkspaceReference(
  association: WorkspaceAssociation,
): CommandWorkspaceMetadataReference {
  return Object.freeze({
    id: association.workspaceId,
  });
}

function normalizeArrayField(
  record: Readonly<Record<string, unknown>>,
  field: "commands" | "workspaces" | "tags" | "environments" | "environmentSources",
  basePath: string,
  issues: MetadataViewIssue[],
): readonly unknown[] {
  const value = record[field];

  if (value === undefined) {
    return Object.freeze([]);
  }

  if (!Array.isArray(value)) {
    issues.push(
      metadataViewIssue({
        code: "metadata_view.library.invalid",
        message: LIBRARY_METADATA_VIEW_INVALID_MESSAGE,
        path: fieldPath(basePath, field),
        sourceIssueCode: "metadata_view.input.invalid",
      }),
    );
    return Object.freeze([]);
  }

  return Object.freeze([...value]);
}

function validMetadataViewResult<TView>(
  view: TView,
): ValidMetadataViewResult<TView> {
  return Object.freeze({
    valid: true,
    view: Object.freeze(view),
    issues: EMPTY_METADATA_VIEW_ISSUES,
  });
}

function invalidMetadataViewResult(
  issues: readonly MetadataViewIssue[],
): InvalidMetadataViewResult {
  return Object.freeze({
    valid: false,
    issues: Object.freeze([...issues]),
  });
}

function invalidNormalizedCommandMetadataResult(
  issues: readonly MetadataViewIssue[],
): InvalidNormalizedCommandMetadataResult {
  return Object.freeze({
    valid: false,
    issues: Object.freeze([...issues]),
  });
}

function issueFromDomainIssue(input: {
  readonly issue: DomainIssue;
  readonly code: MetadataViewIssueCode;
  readonly message: string;
  readonly basePath: string;
  readonly commandId?: CommandId | undefined;
}): MetadataViewIssue {
  return metadataViewIssue({
    code: input.code,
    message: input.message,
    path: input.issue.field === undefined
      ? input.basePath
      : fieldPath(input.basePath, input.issue.field),
    commandId: input.commandId,
    sourceIssueCode: input.issue.code,
    metadataIssueCode: input.issue.metadataIssueCode,
  });
}

function metadataViewIssue(input: {
  readonly code: MetadataViewIssueCode;
  readonly message: string;
  readonly path: string;
  readonly commandId?: CommandId | undefined;
  readonly metadataId?: string | undefined;
  readonly sourceIssueCode?: string | undefined;
  readonly metadataIssueCode?: string | undefined;
}): MetadataViewIssue {
  return Object.freeze({
    code: input.code,
    severity: "error",
    message: input.message,
    path: input.path,
    ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
    ...(input.metadataId === undefined ? {} : { metadataId: input.metadataId }),
    ...(input.sourceIssueCode === undefined
      ? {}
      : { sourceIssueCode: input.sourceIssueCode }),
    ...(input.metadataIssueCode === undefined
      ? {}
      : { metadataIssueCode: input.metadataIssueCode }),
  });
}

function fieldPath(basePath: string, field: string): string {
  return `${basePath}.${field}`;
}

function indexPath(basePath: string, index: number): string {
  return `${basePath}[${index}]`;
}

function defined<TValue>(
  values: readonly (TValue | undefined)[],
): readonly TValue[] {
  return Object.freeze(
    values.filter((value): value is TValue => value !== undefined),
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
