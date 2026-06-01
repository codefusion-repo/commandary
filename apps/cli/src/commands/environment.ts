import {
  createEnvironmentMetadataView,
  createEnvironmentSourceMetadataView,
  defineCommandLibrary,
  findMetadataDeleteBlockers,
  normalizeEnvironmentSource,
  normalizeEnvironmentMetadata,
  normalizeMetadataId,
  validateCommandLibrary,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandLibraryStorageSnapshot,
  EnvironmentMetadata,
  EnvironmentMetadataView,
  NormalizedEnvironmentMetadata,
  EnvironmentSource,
  NormalizedEnvironmentSource,
  EnvironmentSourceMetadataView,
  StorageResult,
} from "@commandary/core";

import {
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export type EnvironmentSubcommand =
  | "create"
  | "list"
  | "show"
  | "edit"
  | "delete";

export type EnvironmentSourceSubcommand = "create" | "list" | "show";

export interface CreateEnvironmentResultInput {
  readonly subcommand?: string;
  readonly storagePath?: string;
  readonly environmentId?: string;
  readonly name?: string;
  readonly sourceSubcommand?: string;
  readonly sourceId?: string;
  readonly sourceKind?: string;
  readonly sourceLabel?: string;
}

export const ENVIRONMENT_USAGE_OUTPUT =
  "Usage: cmdry environment <create|list|show|edit|delete> ...";
export const ENVIRONMENT_CREATE_USAGE_OUTPUT =
  "Usage: cmdry environment create <storage-path> <environment-id> <name>";
export const ENVIRONMENT_LIST_USAGE_OUTPUT =
  "Usage: cmdry environment list <storage-path>";
export const ENVIRONMENT_SHOW_USAGE_OUTPUT =
  "Usage: cmdry environment show <storage-path> <environment-id>";
export const ENVIRONMENT_EDIT_USAGE_OUTPUT =
  "Usage: cmdry environment edit <storage-path> <environment-id> <name>";
export const ENVIRONMENT_DELETE_USAGE_OUTPUT =
  "Usage: cmdry environment delete <storage-path> <environment-id>";
export const ENVIRONMENT_SOURCE_USAGE_OUTPUT =
  "Usage: cmdry environment source <create|list|show> ...";
export const ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT =
  "Usage: cmdry environment source create <storage-path> <source-id> <kind> <label>";
export const ENVIRONMENT_SOURCE_LIST_OUTPUT =
  "Usage: cmdry environment source list <storage-path>";
export const ENVIRONMENT_SOURCE_SHOW_OUTPUT =
  "Usage: cmdry environment source show <storage-path> <source-id>";

const ENVIRONMENT_SUBCOMMANDS = [
  "create",
  "list",
  "show",
  "edit",
  "delete",
] as const;

const ENVIRONMENT_SOURCE_SUBCOMMANDS = ["create", "list", "show"] as const;

const BASELINE_ENVIRONMENT_IDS = [
  "environment:local",
  "environment:development",
  "environment:staging",
  "environment:production",
  "environment:test",
] as const;

interface NormalizedEnvironmentCollection {
  readonly environments: readonly NormalizedEnvironmentMetadata[];
  readonly duplicateId?: string;
}

interface NormalizedEnvironmentSourceCollection {
  readonly environmentSources: readonly NormalizedEnvironmentSource[];
  readonly duplicateId?: string;
}

export async function createEnvironmentResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  if (input.subcommand === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.subcommand.required",
      stderr: [
        "Environment requires a subcommand.",
        ENVIRONMENT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.subcommand === "source") {
    return createEnvironmentSourceResult(input);
  }

  if (!isEnvironmentSubcommand(input.subcommand)) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.subcommand.unsupported",
      stderr: [
        "Environment subcommand is not supported.",
        ENVIRONMENT_USAGE_OUTPUT,
      ],
    });
  }

  switch (input.subcommand) {
    case "create":
      return createEnvironmentCreateResult(input);
    case "list":
      return createEnvironmentListResult(input);
    case "show":
      return createEnvironmentShowResult(input);
    case "edit":
      return createEnvironmentEditResult(input);
    case "delete":
      return createEnvironmentDeleteResult(input);
  }
}

async function createEnvironmentSourceResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  if (input.sourceSubcommand === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.subcommand.required",
      stderr: [
        "Environment source requires a subcommand.",
        ENVIRONMENT_SOURCE_USAGE_OUTPUT,
      ],
    });
  }

  if (!isEnvironmentSourceSubcommand(input.sourceSubcommand)) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.subcommand.unsupported",
      stderr: [
        "Environment source subcommand is not supported.",
        ENVIRONMENT_SOURCE_USAGE_OUTPUT,
      ],
    });
  }

  switch (input.sourceSubcommand) {
    case "create":
      return createEnvironmentSourceCreateResult(input);
    case "list":
      return createEnvironmentSourceListResult(input);
    case "show":
      return createEnvironmentSourceShowResult(input);
  }
}

async function createEnvironmentSourceCreateResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentSourceMutationInput(
    input,
    "create",
    ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, source } =
    inputFailureFreeEnvironmentSourceMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return sourceStorageFailureToCliResult(loadResult, "load");
  }

  const existingSources = normalizeEnvironmentSourceCollection(
    loadResult.value.library.environmentSources,
  );
  if (existingSources.duplicateId !== undefined) {
    return invalidEnvironmentSourceCollectionFailure(
      existingSources.duplicateId,
    );
  }

  const duplicateSource = existingSources.environmentSources.some(
    (candidate) => candidate.id === source.id,
  );
  if (duplicateSource) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.source.duplicate",
      stderr: [
        "Environment source ID already exists in the command library.",
        "Environment source create will not save duplicate environment source ids.",
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    environmentSources: [...loadResult.value.library.environmentSources, source],
  });
  const libraryFailure = validateUpdatedEnvironmentSourceLibrary(updatedLibrary);
  if (libraryFailure !== undefined) {
    return libraryFailure;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibrary,
    },
  });

  if (!saveResult.ok) {
    return sourceStorageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.source.create.ok",
    stdout: [
      "Created environment source.",
      `Source ID: ${source.id}`,
      `Kind: ${source.kind}`,
      `Label: ${source.label}`,
    ],
  });
}

async function createEnvironmentSourceListResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentSourceStoragePathInput(
    input,
    "list",
    ENVIRONMENT_SOURCE_LIST_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const storagePath = input.storagePath as string;
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return sourceStorageFailureToCliResult(loadResult, "load");
  }

  const views = createEnvironmentSourceViews(loadResult.value.library.environmentSources);
  if (!views.valid) {
    return views.failure;
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.source.list.ok",
    stdout: createEnvironmentSourceListOutput(views.views),
  });
}

async function createEnvironmentSourceShowResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentSourceLookupInput(
    input,
    "show",
    ENVIRONMENT_SOURCE_SHOW_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, sourceId } = inputFailureFreeEnvironmentSourceLookup(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return sourceStorageFailureToCliResult(loadResult, "load");
  }

  const selected = findEnvironmentSourceByNormalizedId(
    loadResult.value.library.environmentSources,
    sourceId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.source === undefined) {
    return environmentSourceNotFoundFailure("show");
  }

  const view = createEnvironmentSourceMetadataView(selected.source);
  if (!view.valid) {
    return invalidEnvironmentSourceViewFailure();
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.source.show.ok",
    stdout: createEnvironmentSourceDetailOutput(view.view),
  });
}

function normalizeEnvironmentSourceCollection(
  sourceMetadata: readonly EnvironmentSource[],
): NormalizedEnvironmentSourceCollection {
  const environmentSources = sourceMetadata.map((source) => {
    const normalized = normalizeEnvironmentSource(source);
    if (!normalized.valid) {
      return undefined;
    }

    return normalized.environmentSource;
  });

  const seen = new Set<string>();
  for (const source of environmentSources) {
    if (source === undefined) {
      return {
        environmentSources: [],
        duplicateId: "invalid",
      };
    }

    if (seen.has(source.id)) {
      return {
        environmentSources: [],
        duplicateId: source.id,
      };
    }

    seen.add(source.id);
  }

  return {
    environmentSources: Object.freeze(
      environmentSources as readonly NormalizedEnvironmentSource[],
    ),
  };
}

function findEnvironmentSourceByNormalizedId(
  environmentSources: readonly EnvironmentSource[],
  sourceId: string,
): {
  readonly valid: true;
  readonly index?: number;
  readonly source?: NormalizedEnvironmentSource;
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeEnvironmentSourceCollection(
    environmentSources,
  );

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidEnvironmentSourceCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const index = normalizedCollection.environmentSources.findIndex(
    (source) => source.id === sourceId,
  );

  if (index === -1) {
    return { valid: true };
  }

  const source = normalizedCollection.environmentSources[index];
  if (source === undefined) {
    return { valid: true };
  }

  return {
    valid: true,
    index,
    source,
  };
}

function createEnvironmentSourceViews(
  environmentSources: readonly EnvironmentSource[],
): {
  readonly valid: true;
  readonly views: readonly EnvironmentSourceMetadataView[];
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeEnvironmentSourceCollection(
    environmentSources,
  );

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidEnvironmentSourceCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const views = normalizedCollection.environmentSources.map((source) => {
    const view = createEnvironmentSourceMetadataView(source);
    if (!view.valid) {
      return undefined;
    }

    return view.view;
  });

  if (views.some((view) => view === undefined)) {
    return {
      valid: false,
      failure: invalidEnvironmentSourceViewFailure(),
    };
  }

  return {
    valid: true,
    views: Object.freeze(views as readonly EnvironmentSourceMetadataView[]),
  };
}

function createEnvironmentSourceListOutput(
  views: readonly EnvironmentSourceMetadataView[],
): readonly string[] {
  const countLine = `Environment source count: ${views.length}`;

  if (views.length === 0) {
    return [
      countLine,
      "No environment sources saved yet.",
    ];
  }

  return [
    countLine,
    ...views.flatMap((view) => {
      const summary = view.summary;
      const header = [
        summary.id,
        summary.kind,
        ...(summary.label === undefined ? [] : [summary.label]),
      ].join(" - ");

      return [
        `- ${header}`,
        ...(summary.description === undefined
          ? []
          : [`  Description: ${summary.description}`]),
      ];
    }),
  ];
}

function createEnvironmentSourceDetailOutput(
  view: EnvironmentSourceMetadataView,
): readonly string[] {
  return [
    `Source ID: ${view.detail.id}`,
    `Kind: ${view.detail.kind}`,
    `Label: ${view.detail.label}`,
    ...(view.detail.description === undefined
      ? []
      : [`Description: ${view.detail.description}`]),
  ];
}

function validateEnvironmentSourceStoragePathInput(
  input: CreateEnvironmentResultInput,
  action: EnvironmentSourceSubcommand | "create",
  usage: string,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.storage-path.required",
      stderr: [
        `Environment source ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.storage-path.blank",
      stderr: [
        `Environment source ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for environment source ${action}.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  return undefined;
}

function validateEnvironmentSourceLookupInput(
  input: CreateEnvironmentResultInput,
  action: "show",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateEnvironmentSourceStoragePathInput(
    input,
    action,
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.sourceId === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.source-id.required",
      stderr: [
        `Environment source ${action} requires an explicit source id.`,
        usage,
      ],
    });
  }

  if (input.sourceId.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.source-id.blank",
      stderr: [
        `Environment source ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.sourceId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for environment source ${action} source id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.sourceId],
    });
  }

  const normalized = normalizeEnvironmentSourceIdInput(input.sourceId);
  if (normalized === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.source-id.invalid",
      stderr: [
        `Environment source ${action} id is not valid.`,
        usage,
      ],
    });
  }

  return undefined;
}

function validateEnvironmentSourceMutationInput(
  input: CreateEnvironmentResultInput,
  action: "create",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateEnvironmentSourceStoragePathInput(
    input,
    action,
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.sourceId === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.source-id.required",
      stderr: [
        `Environment source ${action} requires an explicit source id.`,
        usage,
      ],
    });
  }

  if (input.sourceId.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.source-id.blank",
      stderr: [
        `Environment source ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.sourceId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for environment source ${action} source id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.sourceId],
    });
  }

  if (input.sourceKind === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.kind.required",
      stderr: [
        `Environment source ${action} requires an explicit source kind.`,
        usage,
      ],
    });
  }

  if (input.sourceKind.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.kind.blank",
      stderr: [
        `Environment source ${action} kind must not be blank.`,
        usage,
      ],
    });
  }

  if (input.sourceLabel === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.label.required",
      stderr: [
        `Environment source ${action} requires an explicit source label.`,
        usage,
      ],
    });
  }

  if (input.sourceLabel.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.label.blank",
      stderr: [
        `Environment source ${action} label must not be blank.`,
        usage,
      ],
    });
  }

  const normalized = normalizeEnvironmentSourceForMutation(
    input.sourceId,
    input.sourceKind,
    input.sourceLabel,
  );

  if (!normalized.valid) {
    const idInvalid = normalized.issues.some((issue) => issue.field === "id");
    const kindInvalid = normalized.issues.some((issue) =>
      issue.field === "kind",
    );
    const labelInvalid = normalized.issues.some((issue) =>
      issue.field === "label",
    );

    return cliFailure({
      commandName: "environment",
      issueCode: idInvalid
        ? "cli.environment.source.source-id.invalid"
        : kindInvalid
          ? "cli.environment.source.kind.invalid"
          : labelInvalid
            ? "cli.environment.source.label.invalid"
            : "cli.environment.source.library.invalid",
      stderr: [
        idInvalid
          ? "Environment source id is not valid."
          : kindInvalid
            ? "Environment source kind is not valid."
            : labelInvalid
              ? "Environment source label is not valid."
              : "Environment source is not valid.",
        `Validation issue: ${normalized.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  return undefined;
}

function inputFailureFreeEnvironmentSourceMutation(
  input: CreateEnvironmentResultInput,
): {
  readonly storagePath: string;
  readonly source: NormalizedEnvironmentSource;
} {
  const normalized = normalizeEnvironmentSourceForMutation(
    input.sourceId,
    input.sourceKind,
    input.sourceLabel,
  );

  if (!normalized.valid) {
    throw new Error(
      "Environment source mutation input should be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath as string,
    source: Object.freeze({
      id: normalized.environmentSource.id,
      kind: normalized.environmentSource.kind,
      ...(normalized.environmentSource.label === undefined
        ? {}
        : { label: normalized.environmentSource.label }),
    }),
  };
}

function inputFailureFreeEnvironmentSourceLookup(
  input: CreateEnvironmentResultInput,
): {
  readonly storagePath: string;
  readonly sourceId: string;
} {
  const sourceId = normalizeEnvironmentSourceIdInput(input.sourceId);

  if (sourceId === undefined) {
    throw new Error(
      "Environment source lookup input should be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath as string,
    sourceId,
  };
}

function normalizeEnvironmentSourceForMutation(
  sourceId: unknown,
  sourceKind: unknown,
  sourceLabel: unknown,
): ReturnType<typeof normalizeEnvironmentSource> {
  return normalizeEnvironmentSource({
    id: sourceId,
    kind: sourceKind,
    label: sourceLabel,
  });
}

function normalizeEnvironmentSourceIdInput(value: unknown): string | undefined {
  const result = normalizeMetadataId({
    kind: "environment-source",
    id: value,
  });

  return result.valid ? result.normalizedId : undefined;
}

async function createEnvironmentCreateResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentMutationInput(
    input,
    "create",
    ENVIRONMENT_CREATE_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, environment } =
    inputFailureFreeEnvironmentMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const existingEnvironments = normalizeEnvironmentCollection(
    loadResult.value.library,
  );
  if (existingEnvironments.duplicateId !== undefined) {
    return invalidEnvironmentCollectionFailure(
      existingEnvironments.duplicateId,
    );
  }

  const duplicateEnvironment = existingEnvironments.environments.some(
    (candidate) => candidate.id === environment.id,
  );
  if (duplicateEnvironment) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.environment.duplicate",
      stderr: [
        "Environment ID already exists in the command library.",
        "Environment create will not save duplicate environment ids.",
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    environments: [...loadResult.value.library.environments, environment],
  });
  const libraryFailure = validateUpdatedEnvironmentLibrary(updatedLibrary);
  if (libraryFailure !== undefined) {
    return libraryFailure;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibrary,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.create.ok",
    stdout: [
      "Created environment.",
      `Environment ID: ${environment.id}`,
      `Name: ${environment.name}`,
    ],
  });
}

async function createEnvironmentListResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentStoragePathInput(
    input,
    "list",
    ENVIRONMENT_LIST_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const storagePath = input.storagePath as string;
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const views = createEnvironmentViews(loadResult.value.library.environments);
  if (!views.valid) {
    return views.failure;
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.list.ok",
    stdout: createEnvironmentListOutput(views.views),
  });
}

async function createEnvironmentShowResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentLookupInput(
    input,
    "show",
    ENVIRONMENT_SHOW_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, environmentId } =
    inputFailureFreeEnvironmentLookup(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findEnvironmentByNormalizedId(
    loadResult.value.library.environments,
    environmentId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.environment === undefined) {
    return environmentNotFoundFailure("show");
  }

  const view = createEnvironmentMetadataView(selected.environment);
  if (!view.valid) {
    return invalidEnvironmentViewFailure();
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.show.ok",
    stdout: createEnvironmentDetailOutput(view.view),
  });
}

async function createEnvironmentEditResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentMutationInput(
    input,
    "edit",
    ENVIRONMENT_EDIT_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, environmentId, environment } =
    inputFailureFreeEnvironmentMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findEnvironmentByNormalizedId(
    loadResult.value.library.environments,
    environmentId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.index === undefined || selected.environment === undefined) {
    return environmentNotFoundFailure("edit");
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    environments: loadResult.value.library.environments.map(
      (candidate, index): EnvironmentMetadata =>
        index === selected.index
          ? ({
              ...candidate,
              name: environment.name,
            } as EnvironmentMetadata)
          : candidate,
    ),
  });
  const libraryFailure = validateUpdatedEnvironmentLibrary(updatedLibrary);
  if (libraryFailure !== undefined) {
    return libraryFailure;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibrary,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.edit.ok",
    stdout: [
      "Updated environment.",
      `Environment ID: ${selected.environment.id}`,
      `Name: ${environment.name}`,
    ],
  });
}

async function createEnvironmentDeleteResult(
  input: CreateEnvironmentResultInput,
): Promise<CliResult> {
  const inputFailure = validateEnvironmentLookupInput(
    input,
    "delete",
    ENVIRONMENT_DELETE_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, environmentId } =
    inputFailureFreeEnvironmentLookup(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findEnvironmentByNormalizedId(
    loadResult.value.library.environments,
    environmentId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.index === undefined || selected.environment === undefined) {
    return environmentNotFoundFailure("delete");
  }

  const blockers = findMetadataDeleteBlockers({
    library: loadResult.value.library,
    targetKind: "environment",
    targetId: environmentId,
  });

  if (blockers.blocked) {
    return environmentReferencedFailure(blockers.blockers);
  }

  if (!blockers.valid) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.library.invalid",
      stderr: [
        "Command library metadata references are not valid.",
        `Validation issue: ${blockers.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    environments: loadResult.value.library.environments.filter(
      (_environment, index) => index !== selected.index,
    ),
  });
  const libraryFailure = validateUpdatedEnvironmentLibrary(updatedLibrary);
  if (libraryFailure !== undefined) {
    return libraryFailure;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibrary,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "environment",
    issueCode: "cli.environment.delete.ok",
    stdout: [
      "Deleted environment.",
      `Environment ID: ${selected.environment.id}`,
    ],
  });
}

function validateEnvironmentStoragePathInput(
  input: CreateEnvironmentResultInput,
  action: EnvironmentSubcommand,
  usage: string,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.storage-path.required",
      stderr: [
        `Environment ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.storage-path.blank",
      stderr: [
        `Environment ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for environment ${action}.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  return undefined;
}

function validateEnvironmentLookupInput(
  input: CreateEnvironmentResultInput,
  action: "show" | "delete",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateEnvironmentStoragePathInput(input, action, usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.environmentId === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.environment-id.required",
      stderr: [
        `Environment ${action} requires an explicit environment id.`,
        usage,
      ],
    });
  }

  if (input.environmentId.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.environment-id.blank",
      stderr: [
        `Environment ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.environmentId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for environment ${action} environment id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.environmentId],
    });
  }

  const normalized = normalizeEnvironmentIdInput(input.environmentId);
  if (normalized === undefined) {
    return invalidEnvironmentIdFailure(action, usage);
  }

  return undefined;
}

function validateEnvironmentMutationInput(
  input: CreateEnvironmentResultInput,
  action: "create" | "edit",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateEnvironmentStoragePathInput(input, action, usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.environmentId === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.environment-id.required",
      stderr: [
        `Environment ${action} requires an explicit environment id.`,
        usage,
      ],
    });
  }

  if (input.environmentId.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.environment-id.blank",
      stderr: [
        `Environment ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.environmentId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for environment ${action} environment id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.environmentId],
    });
  }

  if (input.name === undefined) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.name.required",
      stderr: [
        `Environment ${action} requires an explicit environment name.`,
        usage,
      ],
    });
  }

  if (input.name.trim().length === 0) {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.name.blank",
      stderr: [
        `Environment ${action} name must not be blank.`,
        usage,
      ],
    });
  }

  const normalized = normalizeEnvironmentForMutation(
    input.environmentId,
    input.name,
  );

  if (!normalized.valid) {
    const idInvalid = normalized.issues.some((issue) => issue.field === "id");
    return cliFailure({
      commandName: "environment",
      issueCode: idInvalid
        ? "cli.environment.environment-id.invalid"
        : "cli.environment.name.invalid",
      stderr: [
        idInvalid
          ? "Environment id is not valid."
          : "Environment name is not valid.",
        `Validation issue: ${normalized.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  return undefined;
}

function inputFailureFreeEnvironmentMutation(
  input: CreateEnvironmentResultInput,
): {
  readonly storagePath: string;
  readonly environmentId: string;
  readonly environment: NormalizedEnvironmentMetadata;
} {
  const normalized = normalizeEnvironmentForMutation(
    input.environmentId,
    input.name,
  );

  if (!normalized.valid) {
    throw new Error(
      "Environment mutation input should be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath as string,
    environmentId: normalized.environment.id,
    environment: normalized.environment,
  };
}

function inputFailureFreeEnvironmentLookup(
  input: CreateEnvironmentResultInput,
): {
  readonly storagePath: string;
  readonly environmentId: string;
} {
  const environmentId = normalizeEnvironmentIdInput(input.environmentId);

  if (environmentId === undefined) {
    throw new Error(
      "Environment lookup input should be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath as string,
    environmentId,
  };
}

function normalizeEnvironmentForMutation(
  environmentId: unknown,
  name: unknown,
) {
  const normalizedId = normalizeEnvironmentIdInput(environmentId);

  if (normalizedId === undefined) {
    return normalizeEnvironmentMetadata({
      kind: "custom",
      id: environmentId,
      name,
    });
  }

  return normalizeEnvironmentMetadata({
    kind: isBaselineEnvironmentId(normalizedId) ? "baseline" : "custom",
    id: environmentId,
    name,
  });
}

function normalizeEnvironmentIdInput(value: unknown): string | undefined {
  const result = normalizeMetadataId({ kind: "environment", id: value });
  return result.valid ? result.normalizedId : undefined;
}

function isBaselineEnvironmentId(environmentId: string): boolean {
  return (BASELINE_ENVIRONMENT_IDS as readonly string[]).includes(environmentId);
}

function normalizeEnvironmentCollection(
  library: CommandLibrary,
): NormalizedEnvironmentCollection {
  const environments = library.environments.map((environment) => {
    const normalized = normalizeEnvironmentMetadata(environment);
    if (!normalized.valid) {
      return undefined;
    }

    return normalized.environment;
  });

  const seen = new Set<string>();
  for (const environment of environments) {
    if (environment === undefined) {
      return {
        environments: [],
        duplicateId: "invalid",
      };
    }

    if (seen.has(environment.id)) {
      return {
        environments: [],
        duplicateId: environment.id,
      };
    }

    seen.add(environment.id);
  }

  return {
    environments: Object.freeze(
      environments as readonly NormalizedEnvironmentMetadata[],
    ),
  };
}

function findEnvironmentByNormalizedId(
  environments: readonly EnvironmentMetadata[],
  environmentId: string,
): {
  readonly valid: true;
  readonly index?: number;
  readonly environment?: NormalizedEnvironmentMetadata;
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeEnvironmentCollection({
    id: "library:lookup",
    name: "Environment lookup",
    commands: [],
    workspaces: [],
    tags: [],
    environments,
    environmentSources: [],
  });

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidEnvironmentCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const index = normalizedCollection.environments.findIndex(
    (environment) => environment.id === environmentId,
  );

  if (index === -1) {
    return { valid: true };
  }

  const environment = normalizedCollection.environments[index];
  if (environment === undefined) {
    return { valid: true };
  }

  return {
    valid: true,
    index,
    environment,
  };
}

function createEnvironmentViews(
  environments: readonly EnvironmentMetadata[],
): {
  readonly valid: true;
  readonly views: readonly EnvironmentMetadataView[];
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeEnvironmentCollection({
    id: "library:views",
    name: "Environment views",
    commands: [],
    workspaces: [],
    tags: [],
    environments,
    environmentSources: [],
  });

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidEnvironmentCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const views = normalizedCollection.environments.map((environment) => {
    const view = createEnvironmentMetadataView(environment);
    if (!view.valid) {
      return undefined;
    }

    return view.view;
  });

  if (views.some((view) => view === undefined)) {
    return {
      valid: false,
      failure: invalidEnvironmentViewFailure(),
    };
  }

  return {
    valid: true,
    views: Object.freeze(views as readonly EnvironmentMetadataView[]),
  };
}

function createEnvironmentListOutput(
  views: readonly EnvironmentMetadataView[],
): readonly string[] {
  const countLine = `Environment count: ${views.length}`;

  if (views.length === 0) {
    return [
      countLine,
      "No environments saved yet.",
    ];
  }

  return [
    countLine,
    ...views.flatMap((view) => {
      const summary = view.summary;
      return [
        `- ${summary.id} - ${summary.kind} - ${summary.name}`,
        ...(summary.description === undefined
          ? []
          : [`  Description: ${summary.description}`]),
        ...(summary.productionLike
          ? ["  Production-like: yes (advisory only)"]
          : []),
      ];
    }),
  ];
}

function createEnvironmentDetailOutput(
  view: EnvironmentMetadataView,
): readonly string[] {
  return [
    `Environment ID: ${view.detail.id}`,
    `Name: ${view.detail.name}`,
    `Kind: ${view.detail.kind}`,
    ...(view.detail.description === undefined
      ? []
      : [`Description: ${view.detail.description}`]),
    ...(view.detail.productionLikeAdvisory.productionLike
      ? ["Production-like: yes (advisory only)"]
      : []),
  ];
}

function validateUpdatedEnvironmentLibrary(
  library: CommandLibrary,
): CliResult | undefined {
  const validation = validateCommandLibrary(library);
  if (validation.valid) {
    return undefined;
  }

  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.library.invalid",
    stderr: [
      "Updated command library is not valid.",
      `Validation issue: ${validation.issues[0]?.code ?? "unknown"}`,
    ],
  });
}

function validateUpdatedEnvironmentSourceLibrary(
  library: CommandLibrary,
): CliResult | undefined {
  const validation = validateCommandLibrary(library);
  if (validation.valid) {
    return undefined;
  }

  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.source.library.invalid",
    stderr: [
      "Updated command library is not valid.",
      `Validation issue: ${validation.issues[0]?.code ?? "unknown"}`,
    ],
  });
}

function invalidEnvironmentCollectionFailure(metadataId: string): CliResult {
  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.library.invalid",
    stderr: [
      "Environment metadata collection is not valid.",
      metadataId === "invalid"
        ? "Validation issue: environment.metadata.invalid"
        : "Validation issue: environment.id.duplicate",
    ],
  });
}

function invalidEnvironmentSourceCollectionFailure(metadataId: string): CliResult {
  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.source.library.invalid",
    stderr: [
      "Environment source metadata collection is not valid.",
      metadataId === "invalid"
        ? "Validation issue: environment_source.input.not_object"
        : "Validation issue: environment.source.id.duplicate",
    ],
  });
}

function invalidEnvironmentViewFailure(): CliResult {
  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.library.invalid",
    stderr: [
      "Environment metadata could not be rendered safely.",
      "Validation issue: metadata_view.environment.invalid",
    ],
  });
}

function invalidEnvironmentSourceViewFailure(): CliResult {
  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.source.library.invalid",
    stderr: [
      "Environment source metadata could not be rendered safely.",
      "Validation issue: metadata_view.environment_source.invalid",
    ],
  });
}

function invalidEnvironmentIdFailure(
  action: "show" | "delete",
  usage: string,
): CliResult {
  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.environment-id.invalid",
    stderr: [
      `Environment ${action} id is not valid.`,
      usage,
    ],
  });
}

function environmentNotFoundFailure(
  action: "show" | "edit" | "delete",
): CliResult {
  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.environment.not-found",
    stderr: [
      "Environment ID was not found in the command library.",
      `Environment ${action} requires an explicit environment id from the selected library.`,
    ],
  });
}

function environmentSourceNotFoundFailure(
  action: "show",
): CliResult {
  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.source.source.not-found",
    stderr: [
      "Environment source ID was not found in the command library.",
      `Environment source ${action} requires an explicit source id from the selected library.`,
    ],
  });
}

function environmentReferencedFailure(
  blockers: readonly { readonly commandId?: string }[],
): CliResult {
  const commandIds = [
    ...new Set(
      blockers
        .map((blocker) => blocker.commandId)
        .filter((commandId): commandId is string => commandId !== undefined),
    ),
  ];

  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.environment.referenced",
    stderr: [
      "Environment is referenced by saved commands.",
      "Delete will not remove a referenced environment.",
      ...(commandIds.length === 0
        ? []
        : [`Referenced command IDs: ${commandIds.join(", ")}`]),
    ],
  });
}

function storageFailureToCliResult(
  result: StorageResult<CommandLibraryStorageSnapshot>,
  operation: "load" | "save",
): CliResult {
  if (result.ok) {
    throw new Error("Storage failure mapper received a successful result.");
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load environment metadata at the provided storage path."
        : "Unable to save environment metadata at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}

function sourceStorageFailureToCliResult(
  result: StorageResult<CommandLibraryStorageSnapshot>,
  operation: "load" | "save",
): CliResult {
  if (result.ok) {
    throw new Error("Storage failure mapper received a successful result.");
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "environment",
      issueCode: "cli.environment.source.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "environment",
    issueCode: "cli.environment.source.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load environment source metadata at the provided storage path."
        : "Unable to save environment source metadata at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}

function isEnvironmentSubcommand(value: string): value is EnvironmentSubcommand {
  return (ENVIRONMENT_SUBCOMMANDS as readonly string[]).includes(value);
}

function isEnvironmentSourceSubcommand(
  value: string,
): value is EnvironmentSourceSubcommand {
  return (ENVIRONMENT_SOURCE_SUBCOMMANDS as readonly string[]).includes(value);
}
