import {
  createWorkspaceMetadataView,
  defineCommandLibrary,
  findMetadataDeleteBlockers,
  normalizeMetadataId,
  normalizeWorkspace,
  validateCommandLibrary,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandLibraryStorageSnapshot,
  StorageResult,
  Workspace,
  WorkspaceMetadataView,
} from "@commandary/core";

import {
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export type WorkspaceSubcommand = "create" | "list" | "show" | "edit" | "delete";

export interface CreateWorkspaceResultInput {
  readonly subcommand?: string;
  readonly storagePath?: string;
  readonly workspaceId?: string;
  readonly name?: string;
}

export const WORKSPACE_USAGE_OUTPUT =
  "Usage: cmdry workspace <create|list|show|edit|delete> ...";
export const WORKSPACE_CREATE_USAGE_OUTPUT =
  "Usage: cmdry workspace create <storage-path> <workspace-id> <name>";
export const WORKSPACE_LIST_USAGE_OUTPUT =
  "Usage: cmdry workspace list <storage-path>";
export const WORKSPACE_SHOW_USAGE_OUTPUT =
  "Usage: cmdry workspace show <storage-path> <workspace-id>";
export const WORKSPACE_EDIT_USAGE_OUTPUT =
  "Usage: cmdry workspace edit <storage-path> <workspace-id> <name>";
export const WORKSPACE_DELETE_USAGE_OUTPUT =
  "Usage: cmdry workspace delete <storage-path> <workspace-id>";

const WORKSPACE_SUBCOMMANDS = [
  "create",
  "list",
  "show",
  "edit",
  "delete",
] as const;

interface NormalizedWorkspaceCollection {
  readonly workspaces: readonly Workspace[];
  readonly duplicateId?: string;
}

export async function createWorkspaceResult(
  input: CreateWorkspaceResultInput,
): Promise<CliResult> {
  if (input.subcommand === undefined) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.subcommand.required",
      stderr: [
        "Workspace requires a subcommand.",
        WORKSPACE_USAGE_OUTPUT,
      ],
    });
  }

  if (!isWorkspaceSubcommand(input.subcommand)) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.subcommand.unsupported",
      stderr: [
        "Workspace subcommand is not supported.",
        WORKSPACE_USAGE_OUTPUT,
      ],
    });
  }

  switch (input.subcommand) {
    case "create":
      return createWorkspaceCreateResult(input);
    case "list":
      return createWorkspaceListResult(input);
    case "show":
      return createWorkspaceShowResult(input);
    case "edit":
      return createWorkspaceEditResult(input);
    case "delete":
      return createWorkspaceDeleteResult(input);
  }
}

async function createWorkspaceCreateResult(
  input: CreateWorkspaceResultInput,
): Promise<CliResult> {
  const inputFailure = validateWorkspaceMutationInput(
    input,
    "create",
    WORKSPACE_CREATE_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, workspace } = inputFailureFreeWorkspaceMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const existingWorkspaces = normalizeWorkspaceCollection(
    loadResult.value.library,
  );
  if (existingWorkspaces.duplicateId !== undefined) {
    return invalidWorkspaceCollectionFailure(existingWorkspaces.duplicateId);
  }

  const duplicateWorkspace = existingWorkspaces.workspaces.some(
    (candidate) => candidate.id === workspace.id,
  );
  if (duplicateWorkspace) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.workspace.duplicate",
      stderr: [
        "Workspace ID already exists in the command library.",
        "Workspace create will not save duplicate workspace ids.",
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    workspaces: [...loadResult.value.library.workspaces, workspace],
  });
  const libraryFailure = validateUpdatedWorkspaceLibrary(updatedLibrary);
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
    commandName: "workspace",
    issueCode: "cli.workspace.create.ok",
    stdout: [
      "Created workspace.",
      `Workspace ID: ${workspace.id}`,
      `Name: ${workspace.name}`,
    ],
  });
}

async function createWorkspaceListResult(
  input: CreateWorkspaceResultInput,
): Promise<CliResult> {
  const inputFailure = validateWorkspaceStoragePathInput(
    input,
    "list",
    WORKSPACE_LIST_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const storagePath = input.storagePath as string;
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const views = createWorkspaceViews(loadResult.value.library.workspaces);
  if (!views.valid) {
    return views.failure;
  }

  return cliSuccess({
    commandName: "workspace",
    issueCode: "cli.workspace.list.ok",
    stdout: createWorkspaceListOutput(views.views),
  });
}

async function createWorkspaceShowResult(
  input: CreateWorkspaceResultInput,
): Promise<CliResult> {
  const inputFailure = validateWorkspaceLookupInput(
    input,
    "show",
    WORKSPACE_SHOW_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, workspaceId } = inputFailureFreeWorkspaceLookup(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findWorkspaceByNormalizedId(
    loadResult.value.library.workspaces,
    workspaceId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.workspace === undefined) {
    return workspaceNotFoundFailure("show");
  }

  const view = createWorkspaceMetadataView(selected.workspace);
  if (!view.valid) {
    return invalidWorkspaceViewFailure();
  }

  return cliSuccess({
    commandName: "workspace",
    issueCode: "cli.workspace.show.ok",
    stdout: createWorkspaceDetailOutput(view.view),
  });
}

async function createWorkspaceEditResult(
  input: CreateWorkspaceResultInput,
): Promise<CliResult> {
  const inputFailure = validateWorkspaceMutationInput(
    input,
    "edit",
    WORKSPACE_EDIT_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, workspaceId, workspace } =
    inputFailureFreeWorkspaceMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findWorkspaceByNormalizedId(
    loadResult.value.library.workspaces,
    workspaceId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.index === undefined || selected.workspace === undefined) {
    return workspaceNotFoundFailure("edit");
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    workspaces: loadResult.value.library.workspaces.map(
      (candidate, index) =>
        index === selected.index
          ? {
              ...candidate,
              name: workspace.name,
            }
          : candidate,
    ),
  });
  const libraryFailure = validateUpdatedWorkspaceLibrary(updatedLibrary);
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
    commandName: "workspace",
    issueCode: "cli.workspace.edit.ok",
    stdout: [
      "Updated workspace.",
      `Workspace ID: ${selected.workspace.id}`,
      `Name: ${workspace.name}`,
    ],
  });
}

async function createWorkspaceDeleteResult(
  input: CreateWorkspaceResultInput,
): Promise<CliResult> {
  const inputFailure = validateWorkspaceLookupInput(
    input,
    "delete",
    WORKSPACE_DELETE_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, workspaceId } = inputFailureFreeWorkspaceLookup(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findWorkspaceByNormalizedId(
    loadResult.value.library.workspaces,
    workspaceId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.index === undefined || selected.workspace === undefined) {
    return workspaceNotFoundFailure("delete");
  }

  const blockers = findMetadataDeleteBlockers({
    library: loadResult.value.library,
    targetKind: "workspace",
    targetId: workspaceId,
  });

  if (blockers.blocked) {
    return workspaceReferencedFailure(blockers.blockers);
  }

  if (!blockers.valid) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.library.invalid",
      stderr: [
        "Command library metadata references are not valid.",
        `Validation issue: ${blockers.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    workspaces: loadResult.value.library.workspaces.filter(
      (_workspace, index) => index !== selected.index,
    ),
  });
  const libraryFailure = validateUpdatedWorkspaceLibrary(updatedLibrary);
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
    commandName: "workspace",
    issueCode: "cli.workspace.delete.ok",
    stdout: [
      "Deleted workspace.",
      `Workspace ID: ${selected.workspace.id}`,
    ],
  });
}

function validateWorkspaceStoragePathInput(
  input: CreateWorkspaceResultInput,
  action: WorkspaceSubcommand,
  usage: string,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.storage-path.required",
      stderr: [
        `Workspace ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.storage-path.blank",
      stderr: [
        `Workspace ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for workspace ${action}.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  return undefined;
}

function validateWorkspaceLookupInput(
  input: CreateWorkspaceResultInput,
  action: "show" | "delete",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateWorkspaceStoragePathInput(input, action, usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.workspaceId === undefined) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.workspace-id.required",
      stderr: [
        `Workspace ${action} requires an explicit workspace id.`,
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().length === 0) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.workspace-id.blank",
      stderr: [
        `Workspace ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for workspace ${action} workspace id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.workspaceId],
    });
  }

  const normalized = normalizeWorkspaceIdInput(input.workspaceId);
  if (normalized === undefined) {
    return invalidWorkspaceIdFailure(action, usage);
  }

  return undefined;
}

function validateWorkspaceMutationInput(
  input: CreateWorkspaceResultInput,
  action: "create" | "edit",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateWorkspaceStoragePathInput(input, action, usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.workspaceId === undefined) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.workspace-id.required",
      stderr: [
        `Workspace ${action} requires an explicit workspace id.`,
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().length === 0) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.workspace-id.blank",
      stderr: [
        `Workspace ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for workspace ${action} workspace id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.workspaceId],
    });
  }

  if (input.name === undefined) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.name.required",
      stderr: [
        `Workspace ${action} requires an explicit workspace name.`,
        usage,
      ],
    });
  }

  if (input.name.trim().length === 0) {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.name.blank",
      stderr: [
        `Workspace ${action} name must not be blank.`,
        usage,
      ],
    });
  }

  const normalized = normalizeWorkspace({
    id: input.workspaceId,
    name: input.name,
  });

  if (!normalized.valid) {
    const idInvalid = normalized.issues.some((issue) => issue.field === "id");
    return cliFailure({
      commandName: "workspace",
      issueCode: idInvalid
        ? "cli.workspace.workspace-id.invalid"
        : "cli.workspace.name.invalid",
      stderr: [
        idInvalid
          ? "Workspace id is not valid."
          : "Workspace name is not valid.",
        `Validation issue: ${normalized.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  return undefined;
}

function inputFailureFreeWorkspaceMutation(
  input: CreateWorkspaceResultInput,
): {
  readonly storagePath: string;
  readonly workspaceId: string;
  readonly workspace: Workspace;
} {
  const normalized = normalizeWorkspace({
    id: input.workspaceId,
    name: input.name,
  });

  if (!normalized.valid) {
    throw new Error("Workspace mutation input should be normalized after validation.");
  }

  return {
    storagePath: input.storagePath as string,
    workspaceId: normalized.workspace.id,
    workspace: normalized.workspace,
  };
}

function inputFailureFreeWorkspaceLookup(
  input: CreateWorkspaceResultInput,
): {
  readonly storagePath: string;
  readonly workspaceId: string;
} {
  const workspaceId = normalizeWorkspaceIdInput(input.workspaceId);

  if (workspaceId === undefined) {
    throw new Error("Workspace lookup input should be normalized after validation.");
  }

  return {
    storagePath: input.storagePath as string,
    workspaceId,
  };
}

function normalizeWorkspaceIdInput(value: unknown): string | undefined {
  const result = normalizeMetadataId({ kind: "workspace", id: value });
  return result.valid ? result.normalizedId : undefined;
}

function normalizeWorkspaceCollection(
  library: CommandLibrary,
): NormalizedWorkspaceCollection {
  const workspaces = library.workspaces.map((workspace) => {
    const normalized = normalizeWorkspace(workspace);
    if (!normalized.valid) {
      return undefined;
    }

    return normalized.workspace;
  });

  const seen = new Set<string>();
  for (const workspace of workspaces) {
    if (workspace === undefined) {
      return {
        workspaces: [],
        duplicateId: "invalid",
      };
    }

    if (seen.has(workspace.id)) {
      return {
        workspaces: [],
        duplicateId: workspace.id,
      };
    }

    seen.add(workspace.id);
  }

  return {
    workspaces: Object.freeze(workspaces as readonly Workspace[]),
  };
}

function findWorkspaceByNormalizedId(
  workspaces: readonly Workspace[],
  workspaceId: string,
): {
  readonly valid: true;
  readonly index?: number;
  readonly workspace?: Workspace;
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeWorkspaceCollection({
    id: "library:lookup",
    name: "Workspace lookup",
    commands: [],
    workspaces,
    tags: [],
    environments: [],
    environmentSources: [],
  });

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidWorkspaceCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const index = normalizedCollection.workspaces.findIndex(
    (workspace) => workspace.id === workspaceId,
  );

  if (index === -1) {
    return { valid: true };
  }

  const workspace = normalizedCollection.workspaces[index];
  if (workspace === undefined) {
    return { valid: true };
  }

  return {
    valid: true,
    index,
    workspace,
  };
}

function createWorkspaceViews(
  workspaces: readonly Workspace[],
): {
  readonly valid: true;
  readonly views: readonly WorkspaceMetadataView[];
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeWorkspaceCollection({
    id: "library:views",
    name: "Workspace views",
    commands: [],
    workspaces,
    tags: [],
    environments: [],
    environmentSources: [],
  });

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidWorkspaceCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const views = normalizedCollection.workspaces.map((workspace) => {
    const view = createWorkspaceMetadataView(workspace);
    if (!view.valid) {
      return undefined;
    }

    return view.view;
  });

  if (views.some((view) => view === undefined)) {
    return {
      valid: false,
      failure: invalidWorkspaceViewFailure(),
    };
  }

  return {
    valid: true,
    views: Object.freeze(views as readonly WorkspaceMetadataView[]),
  };
}

function createWorkspaceListOutput(
  views: readonly WorkspaceMetadataView[],
): readonly string[] {
  const countLine = `Workspace count: ${views.length}`;

  if (views.length === 0) {
    return [
      countLine,
      "No workspaces saved yet.",
    ];
  }

  return [
    countLine,
    ...views.flatMap((view) => {
      const summary = view.summary;
      return [
        `- ${summary.id} - ${summary.name}`,
        ...(summary.description === undefined
          ? []
          : [`  Description: ${summary.description}`]),
      ];
    }),
  ];
}

function createWorkspaceDetailOutput(
  view: WorkspaceMetadataView,
): readonly string[] {
  return [
    `Workspace ID: ${view.detail.id}`,
    `Name: ${view.detail.name}`,
    ...(view.detail.description === undefined
      ? []
      : [`Description: ${view.detail.description}`]),
  ];
}

function validateUpdatedWorkspaceLibrary(
  library: CommandLibrary,
): CliResult | undefined {
  const validation = validateCommandLibrary(library);
  if (validation.valid) {
    return undefined;
  }

  return cliFailure({
    commandName: "workspace",
    issueCode: "cli.workspace.library.invalid",
    stderr: [
      "Updated command library is not valid.",
      `Validation issue: ${validation.issues[0]?.code ?? "unknown"}`,
    ],
  });
}

function invalidWorkspaceCollectionFailure(metadataId: string): CliResult {
  return cliFailure({
    commandName: "workspace",
    issueCode: "cli.workspace.library.invalid",
    stderr: [
      "Workspace metadata collection is not valid.",
      metadataId === "invalid"
        ? "Validation issue: workspace.metadata.invalid"
        : "Validation issue: workspace.id.duplicate",
    ],
  });
}

function invalidWorkspaceViewFailure(): CliResult {
  return cliFailure({
    commandName: "workspace",
    issueCode: "cli.workspace.library.invalid",
    stderr: [
      "Workspace metadata could not be rendered safely.",
      "Validation issue: metadata_view.workspace.invalid",
    ],
  });
}

function invalidWorkspaceIdFailure(
  action: "show" | "delete",
  usage: string,
): CliResult {
  return cliFailure({
    commandName: "workspace",
    issueCode: "cli.workspace.workspace-id.invalid",
    stderr: [
      `Workspace ${action} id is not valid.`,
      usage,
    ],
  });
}

function workspaceNotFoundFailure(action: "show" | "edit" | "delete"): CliResult {
  return cliFailure({
    commandName: "workspace",
    issueCode: "cli.workspace.workspace.not-found",
    stderr: [
      "Workspace ID was not found in the command library.",
      `Workspace ${action} requires an explicit workspace id from the selected library.`,
    ],
  });
}

function workspaceReferencedFailure(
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
    commandName: "workspace",
    issueCode: "cli.workspace.workspace.referenced",
    stderr: [
      "Workspace is referenced by saved commands.",
      "Delete will not remove a referenced workspace.",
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
      commandName: "workspace",
      issueCode: "cli.workspace.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "workspace",
      issueCode: "cli.workspace.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "workspace",
    issueCode: "cli.workspace.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load workspace metadata at the provided storage path."
        : "Unable to save workspace metadata at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}

function isWorkspaceSubcommand(value: string): value is WorkspaceSubcommand {
  return (WORKSPACE_SUBCOMMANDS as readonly string[]).includes(value);
}
