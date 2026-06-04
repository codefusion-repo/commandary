import type {
  CommandLibrary,
  CommandLibraryStorageSnapshot,
  CommandRecord,
  CommandMetadataFilterIssueCode,
  CommandMetadataFilterResult,
  StorageResult,
} from "@commandary/core";
import { filterCommandMetadataSummaries } from "@commandary/core";

import { loadCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";
import { createCommandSummaryOutput } from "./command-summary-output.ts";

export interface CreateListResultInput {
  readonly storagePath?: string;
  readonly filterSubcommand?: string;
  readonly workspaceId?: string;
  readonly tagId?: string;
  readonly environmentId?: string;
}

export const LIST_USAGE_OUTPUT = "Usage: cmdry list <storage-path>";
export const LIST_WORKSPACE_USAGE_OUTPUT =
  "Usage: cmdry list workspace <storage-path> <workspace-id>";
export const LIST_TAG_USAGE_OUTPUT =
  "Usage: cmdry list tag <storage-path> <tag-id>";
export const LIST_ENVIRONMENT_USAGE_OUTPUT =
  "Usage: cmdry list environment <storage-path> <environment-id>";

export async function createListResult(
  input: CreateListResultInput,
): Promise<CliResult> {
  if (input.filterSubcommand !== undefined) {
    return createFilteredListResult(input);
  }

  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.required",
      stderr: [
        "List requires an explicit storage path.",
        LIST_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.blank",
      stderr: [
        "List storage path must not be blank.",
        LIST_USAGE_OUTPUT,
      ],
    });
  }

  const result = await loadCliCommandLibrary({
    storagePath: input.storagePath,
  });

  if (result.ok) {
    const output = createListOutput(result.value);
    if (!output.ok) {
      return invalidCommandMetadataFailure(output.issueCode);
    }

    return cliSuccess({
      commandName: "list",
      issueCode: "cli.list.ok",
      stdout: output.stdout,
    });
  }

  return storageFailureToCliResult(result);
}

async function createFilteredListResult(
  input: CreateListResultInput,
): Promise<CliResult> {
  const inputFailure = validateMetadataFilterInput(input);
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const storagePath = input.storagePath as string;
  const result = await loadCliCommandLibrary({ storagePath });

  if (!result.ok) {
    return storageFailureToCliResult(result);
  }

  const filterResult = filterCommandMetadataSummaries({
    library: result.value.library,
    filter: createMetadataFilter(input),
  });

  if (!filterResult.valid) {
    return metadataFilterFailure(filterResult);
  }

  const output = createListOutput(
    result.value,
    selectFilteredCommands(result.value.library, filterResult),
  );
  if (!output.ok) {
    return invalidCommandMetadataFailure(output.issueCode);
  }

  return cliSuccess({
    commandName: "list",
    issueCode: "cli.list.ok",
    stdout: output.stdout,
  });
}

function validateMetadataFilterInput(
  input: CreateListResultInput,
): CliResult | undefined {
  if (
    input.filterSubcommand !== "workspace" &&
    input.filterSubcommand !== "tag" &&
    input.filterSubcommand !== "environment"
  ) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.subcommand.unsupported",
      stderr: [
        "List metadata filter is not supported.",
        "Supported list filters: workspace, tag, environment.",
      ],
    });
  }

  if (input.filterSubcommand === "tag") {
    return validateTagFilterInput(input);
  }

  if (input.filterSubcommand === "environment") {
    return validateEnvironmentFilterInput(input);
  }

  return validateWorkspaceFilterInput(input);
}

function validateWorkspaceFilterInput(
  input: CreateListResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.required",
      stderr: [
        "List workspace requires explicit storage path and workspace id.",
        LIST_WORKSPACE_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.blank",
      stderr: [
        "List workspace storage path must not be blank.",
        LIST_WORKSPACE_USAGE_OUTPUT,
      ],
    });
  }

  if (input.workspaceId === undefined) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.workspace-id.required",
      stderr: [
        "List workspace requires an explicit workspace id.",
        LIST_WORKSPACE_USAGE_OUTPUT,
      ],
    });
  }

  if (input.workspaceId.trim().length === 0) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.workspace-id.blank",
      stderr: [
        "List workspace id must not be blank.",
        LIST_WORKSPACE_USAGE_OUTPUT,
      ],
    });
  }

  return undefined;
}

function validateTagFilterInput(
  input: CreateListResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.required",
      stderr: [
        "List tag requires explicit storage path and tag id.",
        LIST_TAG_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.blank",
      stderr: [
        "List tag storage path must not be blank.",
        LIST_TAG_USAGE_OUTPUT,
      ],
    });
  }

  if (input.tagId === undefined) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.tag-id.required",
      stderr: [
        "List tag requires an explicit tag id.",
        LIST_TAG_USAGE_OUTPUT,
      ],
    });
  }

  if (input.tagId.trim().length === 0) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.tag-id.blank",
      stderr: [
        "List tag id must not be blank.",
        LIST_TAG_USAGE_OUTPUT,
      ],
    });
  }

  return undefined;
}

function validateEnvironmentFilterInput(
  input: CreateListResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.required",
      stderr: [
        "List environment requires explicit storage path and environment id.",
        LIST_ENVIRONMENT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage-path.blank",
      stderr: [
        "List environment storage path must not be blank.",
        LIST_ENVIRONMENT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.environmentId === undefined) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.environment-id.required",
      stderr: [
        "List environment requires an explicit environment id.",
        LIST_ENVIRONMENT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.environmentId.trim().length === 0) {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.environment-id.blank",
      stderr: [
        "List environment id must not be blank.",
        LIST_ENVIRONMENT_USAGE_OUTPUT,
      ],
    });
  }

  return undefined;
}

function createMetadataFilter(input: CreateListResultInput):
  | { readonly kind: "workspace"; readonly workspaceId: string }
  | { readonly kind: "tag"; readonly tagId: string }
  | { readonly kind: "environment"; readonly environmentId: string } {
  if (input.filterSubcommand === "tag") {
    return {
      kind: "tag",
      tagId: input.tagId as string,
    };
  }

  if (input.filterSubcommand === "environment") {
    return {
      kind: "environment",
      environmentId: input.environmentId as string,
    };
  }

  return {
    kind: "workspace",
    workspaceId: input.workspaceId as string,
  };
}

function createListOutput(
  snapshot: CommandLibraryStorageSnapshot,
  selectedCommands: readonly CommandRecord[] = snapshot.library.commands,
):
  | {
      readonly ok: true;
      readonly stdout: readonly string[];
    }
  | {
      readonly ok: false;
      readonly issueCode: string;
    } {
  const commands = selectedCommands;
  const countLine = `Command count: ${commands.length}`;

  if (commands.length === 0) {
    return {
      ok: true,
      stdout: [
      countLine,
      snapshot.library.commands.length === 0
        ? "No commands saved yet."
        : "No matching commands found.",
      ],
    };
  }

  return createCommandListOutput(snapshot, commands, countLine);
}

function selectFilteredCommands(
  library: CommandLibrary,
  filterResult: CommandMetadataFilterResult,
): readonly CommandRecord[] {
  const returnedCommandIds = new Set(
    filterResult.commandSummaries.map((summary) => summary.commandId),
  );

  return library.commands.filter((command) =>
    returnedCommandIds.has(command.id)
  );
}

function metadataFilterFailure(result: CommandMetadataFilterResult): CliResult {
  const issueCode = firstFilterIssueCode(result);

  switch (issueCode) {
    case "command_metadata_filter.workspace_id.invalid":
      return cliFailure({
        commandName: "list",
        issueCode: "cli.list.workspace-id.invalid",
        stderr: [
          "List workspace id is invalid.",
          "Validation issue: command_metadata_filter.workspace_id.invalid",
        ],
      });
    case "command_metadata_filter.workspace.missing":
      return cliFailure({
        commandName: "list",
        issueCode: "cli.list.workspace.missing",
        stderr: [
          "Workspace metadata was not found in the command library.",
          "Validation issue: command_metadata_filter.workspace.missing",
        ],
      });
    case "command_metadata_filter.tag_id.invalid":
      return cliFailure({
        commandName: "list",
        issueCode: "cli.list.tag-id.invalid",
        stderr: [
          "List tag id is invalid.",
          "Validation issue: command_metadata_filter.tag_id.invalid",
        ],
      });
    case "command_metadata_filter.tag.missing":
      return cliFailure({
        commandName: "list",
        issueCode: "cli.list.tag.missing",
        stderr: [
          "Tag metadata was not found in the command library.",
          "Validation issue: command_metadata_filter.tag.missing",
        ],
      });
    case "command_metadata_filter.environment_id.invalid":
      return cliFailure({
        commandName: "list",
        issueCode: "cli.list.environment-id.invalid",
        stderr: [
          "List environment id is invalid.",
          "Validation issue: command_metadata_filter.environment_id.invalid",
        ],
      });
    case "command_metadata_filter.environment.missing":
      return cliFailure({
        commandName: "list",
        issueCode: "cli.list.environment.missing",
        stderr: [
          "Environment metadata was not found in the command library.",
          "Validation issue: command_metadata_filter.environment.missing",
        ],
      });
    default:
      return invalidCommandMetadataFailure(issueCode);
  }
}

function firstFilterIssueCode(
  result: CommandMetadataFilterResult,
): CommandMetadataFilterIssueCode {
  return result.issues[0]?.code ?? "command_metadata_filter.library.invalid";
}

function createCommandListOutput(
  snapshot: CommandLibraryStorageSnapshot,
  commands: readonly CommandRecord[],
  countLine: string,
):
  | {
      readonly ok: true;
      readonly stdout: readonly string[];
    }
  | {
      readonly ok: false;
      readonly issueCode: string;
    } {
  const stdout: string[] = [countLine];

  for (const command of commands) {
    const output = createCommandSummaryOutput(snapshot.library, command);
    if (!output.ok) {
      return { ok: false, issueCode: output.issueCode };
    }

    stdout.push(...output.lines);
  }

  return { ok: true, stdout };
}

function invalidCommandMetadataFailure(issueCode: string): CliResult {
  return cliFailure({
    commandName: "list",
    issueCode: "cli.list.metadata.invalid",
    stderr: [
      "Command metadata could not be rendered safely.",
      `Validation issue: ${issueCode}`,
    ],
  });
}

function storageFailureToCliResult(
  result: StorageResult<CommandLibraryStorageSnapshot>,
): CliResult {
  if (result.ok) {
    throw new Error("Storage failure mapper received a successful result.");
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "list",
      issueCode: "cli.list.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "list",
    issueCode: "cli.list.storage.failed",
    stderr: [
      "Unable to list commands at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
