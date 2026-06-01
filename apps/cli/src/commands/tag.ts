import {
  createTagMetadataView,
  defineCommandLibrary,
  findMetadataDeleteBlockers,
  normalizeMetadataId,
  normalizeTag,
  validateCommandLibrary,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandLibraryStorageSnapshot,
  StorageResult,
  Tag,
  TagMetadataView,
} from "@commandary/core";

import {
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export type TagSubcommand = "create" | "list" | "show" | "edit" | "delete";

export interface CreateTagResultInput {
  readonly subcommand?: string;
  readonly storagePath?: string;
  readonly tagId?: string;
  readonly label?: string;
}

export const TAG_USAGE_OUTPUT =
  "Usage: cmdry tag <create|list|show|edit|delete> ...";
export const TAG_CREATE_USAGE_OUTPUT =
  "Usage: cmdry tag create <storage-path> <tag-id> <label>";
export const TAG_LIST_USAGE_OUTPUT =
  "Usage: cmdry tag list <storage-path>";
export const TAG_SHOW_USAGE_OUTPUT =
  "Usage: cmdry tag show <storage-path> <tag-id>";
export const TAG_EDIT_USAGE_OUTPUT =
  "Usage: cmdry tag edit <storage-path> <tag-id> <label>";
export const TAG_DELETE_USAGE_OUTPUT =
  "Usage: cmdry tag delete <storage-path> <tag-id>";

const TAG_SUBCOMMANDS = [
  "create",
  "list",
  "show",
  "edit",
  "delete",
] as const;

interface NormalizedTagCollection {
  readonly tags: readonly Tag[];
  readonly duplicateId?: string;
}

export async function createTagResult(
  input: CreateTagResultInput,
): Promise<CliResult> {
  if (input.subcommand === undefined) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.subcommand.required",
      stderr: [
        "Tag requires a subcommand.",
        TAG_USAGE_OUTPUT,
      ],
    });
  }

  if (!isTagSubcommand(input.subcommand)) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.subcommand.unsupported",
      stderr: [
        "Tag subcommand is not supported.",
        TAG_USAGE_OUTPUT,
      ],
    });
  }

  switch (input.subcommand) {
    case "create":
      return createTagCreateResult(input);
    case "list":
      return createTagListResult(input);
    case "show":
      return createTagShowResult(input);
    case "edit":
      return createTagEditResult(input);
    case "delete":
      return createTagDeleteResult(input);
  }
}

async function createTagCreateResult(
  input: CreateTagResultInput,
): Promise<CliResult> {
  const inputFailure = validateTagMutationInput(
    input,
    "create",
    TAG_CREATE_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, tag } = inputFailureFreeTagMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const existingTags = normalizeTagCollection(
    loadResult.value.library,
  );
  if (existingTags.duplicateId !== undefined) {
    return invalidTagCollectionFailure(existingTags.duplicateId);
  }

  const duplicateTag = existingTags.tags.some(
    (candidate) => candidate.id === tag.id,
  );
  if (duplicateTag) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.tag.duplicate",
      stderr: [
        "Tag ID already exists in the command library.",
        "Tag create will not save duplicate tag ids.",
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    tags: [...loadResult.value.library.tags, tag],
  });
  const libraryFailure = validateUpdatedTagLibrary(updatedLibrary);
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
    commandName: "tag",
    issueCode: "cli.tag.create.ok",
    stdout: [
      "Created tag.",
      `Tag ID: ${tag.id}`,
      `Label: ${tag.label}`,
    ],
  });
}

async function createTagListResult(
  input: CreateTagResultInput,
): Promise<CliResult> {
  const inputFailure = validateTagStoragePathInput(
    input,
    "list",
    TAG_LIST_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const storagePath = input.storagePath as string;
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const views = createTagViews(loadResult.value.library.tags);
  if (!views.valid) {
    return views.failure;
  }

  return cliSuccess({
    commandName: "tag",
    issueCode: "cli.tag.list.ok",
    stdout: createTagListOutput(views.views),
  });
}

async function createTagShowResult(
  input: CreateTagResultInput,
): Promise<CliResult> {
  const inputFailure = validateTagLookupInput(
    input,
    "show",
    TAG_SHOW_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, tagId } = inputFailureFreeTagLookup(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findTagByNormalizedId(
    loadResult.value.library.tags,
    tagId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.tag === undefined) {
    return tagNotFoundFailure("show");
  }

  const view = createTagMetadataView(selected.tag);
  if (!view.valid) {
    return invalidTagViewFailure();
  }

  return cliSuccess({
    commandName: "tag",
    issueCode: "cli.tag.show.ok",
    stdout: createTagDetailOutput(view.view),
  });
}

async function createTagEditResult(
  input: CreateTagResultInput,
): Promise<CliResult> {
  const inputFailure = validateTagMutationInput(
    input,
    "edit",
    TAG_EDIT_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, tagId, tag } =
    inputFailureFreeTagMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findTagByNormalizedId(
    loadResult.value.library.tags,
    tagId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.index === undefined || selected.tag === undefined) {
    return tagNotFoundFailure("edit");
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    tags: loadResult.value.library.tags.map(
      (candidate, index) =>
        index === selected.index
          ? {
              ...candidate,
              label: tag.label,
            }
          : candidate,
    ),
  });
  const libraryFailure = validateUpdatedTagLibrary(updatedLibrary);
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
    commandName: "tag",
    issueCode: "cli.tag.edit.ok",
    stdout: [
      "Updated tag.",
      `Tag ID: ${selected.tag.id}`,
      `Label: ${tag.label}`,
    ],
  });
}

async function createTagDeleteResult(
  input: CreateTagResultInput,
): Promise<CliResult> {
  const inputFailure = validateTagLookupInput(
    input,
    "delete",
    TAG_DELETE_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, tagId } = inputFailureFreeTagLookup(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selected = findTagByNormalizedId(
    loadResult.value.library.tags,
    tagId,
  );
  if (!selected.valid) {
    return selected.failure;
  }

  if (selected.index === undefined || selected.tag === undefined) {
    return tagNotFoundFailure("delete");
  }

  const blockers = findMetadataDeleteBlockers({
    library: loadResult.value.library,
    targetKind: "tag",
    targetId: tagId,
  });

  if (blockers.blocked) {
    return tagReferencedFailure(blockers.blockers);
  }

  if (!blockers.valid) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.library.invalid",
      stderr: [
        "Command library metadata references are not valid.",
        `Validation issue: ${blockers.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    tags: loadResult.value.library.tags.filter(
      (_tag, index) => index !== selected.index,
    ),
  });
  const libraryFailure = validateUpdatedTagLibrary(updatedLibrary);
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
    commandName: "tag",
    issueCode: "cli.tag.delete.ok",
    stdout: [
      "Deleted tag.",
      `Tag ID: ${selected.tag.id}`,
    ],
  });
}

function validateTagStoragePathInput(
  input: CreateTagResultInput,
  action: TagSubcommand,
  usage: string,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.storage-path.required",
      stderr: [
        `Tag ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.storage-path.blank",
      stderr: [
        `Tag ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (input.storagePath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for tag ${action}.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  return undefined;
}

function validateTagLookupInput(
  input: CreateTagResultInput,
  action: "show" | "delete",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateTagStoragePathInput(input, action, usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.tagId === undefined) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.tag-id.required",
      stderr: [
        `Tag ${action} requires an explicit tag id.`,
        usage,
      ],
    });
  }

  if (input.tagId.trim().length === 0) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.tag-id.blank",
      stderr: [
        `Tag ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.tagId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for tag ${action} tag id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.tagId],
    });
  }

  const normalized = normalizeTagIdInput(input.tagId);
  if (normalized === undefined) {
    return invalidTagIdFailure(action, usage);
  }

  return undefined;
}

function validateTagMutationInput(
  input: CreateTagResultInput,
  action: "create" | "edit",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateTagStoragePathInput(input, action, usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.tagId === undefined) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.tag-id.required",
      stderr: [
        `Tag ${action} requires an explicit tag id.`,
        usage,
      ],
    });
  }

  if (input.tagId.trim().length === 0) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.tag-id.blank",
      stderr: [
        `Tag ${action} id must not be blank.`,
        usage,
      ],
    });
  }

  if (input.tagId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for tag ${action} tag id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.tagId],
    });
  }

  if (input.label === undefined) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.label.required",
      stderr: [
        `Tag ${action} requires an explicit tag label.`,
        usage,
      ],
    });
  }

  if (input.label.trim().length === 0) {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.label.blank",
      stderr: [
        `Tag ${action} label must not be blank.`,
        usage,
      ],
    });
  }

  const normalized = normalizeTag({
    id: input.tagId,
    label: input.label,
  });

  if (!normalized.valid) {
    const idInvalid = normalized.issues.some((issue) => issue.field === "id");
    return cliFailure({
      commandName: "tag",
      issueCode: idInvalid
        ? "cli.tag.tag-id.invalid"
        : "cli.tag.label.invalid",
      stderr: [
        idInvalid
          ? "Tag id is not valid."
          : "Tag label is not valid.",
        `Validation issue: ${normalized.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  return undefined;
}

function inputFailureFreeTagMutation(
  input: CreateTagResultInput,
): {
  readonly storagePath: string;
  readonly tagId: string;
  readonly tag: Tag;
} {
  const normalized = normalizeTag({
    id: input.tagId,
    label: input.label,
  });

  if (!normalized.valid) {
    throw new Error("Tag mutation input should be normalized after validation.");
  }

  return {
    storagePath: input.storagePath as string,
    tagId: normalized.tag.id,
    tag: normalized.tag,
  };
}

function inputFailureFreeTagLookup(
  input: CreateTagResultInput,
): {
  readonly storagePath: string;
  readonly tagId: string;
} {
  const tagId = normalizeTagIdInput(input.tagId);

  if (tagId === undefined) {
    throw new Error("Tag lookup input should be normalized after validation.");
  }

  return {
    storagePath: input.storagePath as string,
    tagId,
  };
}

function normalizeTagIdInput(value: unknown): string | undefined {
  const result = normalizeMetadataId({ kind: "tag", id: value });
  return result.valid ? result.normalizedId : undefined;
}

function normalizeTagCollection(
  library: CommandLibrary,
): NormalizedTagCollection {
  const tags = library.tags.map((tag) => {
    const normalized = normalizeTag(tag);
    if (!normalized.valid) {
      return undefined;
    }

    return normalized.tag;
  });

  const seen = new Set<string>();
  for (const tag of tags) {
    if (tag === undefined) {
      return {
        tags: [],
        duplicateId: "invalid",
      };
    }

    if (seen.has(tag.id)) {
      return {
        tags: [],
        duplicateId: tag.id,
      };
    }

    seen.add(tag.id);
  }

  return {
    tags: Object.freeze(tags as readonly Tag[]),
  };
}

function findTagByNormalizedId(
  tags: readonly Tag[],
  tagId: string,
): {
  readonly valid: true;
  readonly index?: number;
  readonly tag?: Tag;
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeTagCollection({
    id: "library:lookup",
    name: "Tag lookup",
    commands: [],
    workspaces: [],
    tags,
    environments: [],
    environmentSources: [],
  });

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidTagCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const index = normalizedCollection.tags.findIndex(
    (tag) => tag.id === tagId,
  );

  if (index === -1) {
    return { valid: true };
  }

  const tag = normalizedCollection.tags[index];
  if (tag === undefined) {
    return { valid: true };
  }

  return {
    valid: true,
    index,
    tag,
  };
}

function createTagViews(
  tags: readonly Tag[],
): {
  readonly valid: true;
  readonly views: readonly TagMetadataView[];
} | {
  readonly valid: false;
  readonly failure: CliResult;
} {
  const normalizedCollection = normalizeTagCollection({
    id: "library:views",
    name: "Tag views",
    commands: [],
    workspaces: [],
    tags,
    environments: [],
    environmentSources: [],
  });

  if (normalizedCollection.duplicateId !== undefined) {
    return {
      valid: false,
      failure: invalidTagCollectionFailure(
        normalizedCollection.duplicateId,
      ),
    };
  }

  const views = normalizedCollection.tags.map((tag) => {
    const view = createTagMetadataView(tag);
    if (!view.valid) {
      return undefined;
    }

    return view.view;
  });

  if (views.some((view) => view === undefined)) {
    return {
      valid: false,
      failure: invalidTagViewFailure(),
    };
  }

  return {
    valid: true,
    views: Object.freeze(views as readonly TagMetadataView[]),
  };
}

function createTagListOutput(
  views: readonly TagMetadataView[],
): readonly string[] {
  const countLine = `Tag count: ${views.length}`;

  if (views.length === 0) {
    return [
      countLine,
      "No tags saved yet.",
    ];
  }

  return [
    countLine,
    ...views.flatMap((view) => {
      const summary = view.summary;
      return [
        `- ${summary.id} - ${summary.label}`,
        ...(summary.description === undefined
          ? []
          : [`  Description: ${summary.description}`]),
      ];
    }),
  ];
}

function createTagDetailOutput(
  view: TagMetadataView,
): readonly string[] {
  return [
    `Tag ID: ${view.detail.id}`,
    `Label: ${view.detail.label}`,
    ...(view.detail.description === undefined
      ? []
      : [`Description: ${view.detail.description}`]),
  ];
}

function validateUpdatedTagLibrary(
  library: CommandLibrary,
): CliResult | undefined {
  const validation = validateCommandLibrary(library);
  if (validation.valid) {
    return undefined;
  }

  return cliFailure({
    commandName: "tag",
    issueCode: "cli.tag.library.invalid",
    stderr: [
      "Updated command library is not valid.",
      `Validation issue: ${validation.issues[0]?.code ?? "unknown"}`,
    ],
  });
}

function invalidTagCollectionFailure(metadataId: string): CliResult {
  return cliFailure({
    commandName: "tag",
    issueCode: "cli.tag.library.invalid",
    stderr: [
      "Tag metadata collection is not valid.",
      metadataId === "invalid"
        ? "Validation issue: tag.metadata.invalid"
        : "Validation issue: tag.id.duplicate",
    ],
  });
}

function invalidTagViewFailure(): CliResult {
  return cliFailure({
    commandName: "tag",
    issueCode: "cli.tag.library.invalid",
    stderr: [
      "Tag metadata could not be rendered safely.",
      "Validation issue: metadata_view.tag.invalid",
    ],
  });
}

function invalidTagIdFailure(
  action: "show" | "delete",
  usage: string,
): CliResult {
  return cliFailure({
    commandName: "tag",
    issueCode: "cli.tag.tag-id.invalid",
    stderr: [
      `Tag ${action} id is not valid.`,
      usage,
    ],
  });
}

function tagNotFoundFailure(action: "show" | "edit" | "delete"): CliResult {
  return cliFailure({
    commandName: "tag",
    issueCode: "cli.tag.tag.not-found",
    stderr: [
      "Tag ID was not found in the command library.",
      `Tag ${action} requires an explicit tag id from the selected library.`,
    ],
  });
}

function tagReferencedFailure(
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
    commandName: "tag",
    issueCode: "cli.tag.tag.referenced",
    stderr: [
      "Tag is referenced by saved commands.",
      "Delete will not remove a referenced tag.",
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
      commandName: "tag",
      issueCode: "cli.tag.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "tag",
      issueCode: "cli.tag.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "tag",
    issueCode: "cli.tag.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load tag metadata at the provided storage path."
        : "Unable to save tag metadata at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}

function isTagSubcommand(value: string): value is TagSubcommand {
  return (TAG_SUBCOMMANDS as readonly string[]).includes(value);
}
