import {
  defineCommandLibrary,
  planCommandMetadataAssociation,
  validateCommandLibrary,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandLibraryStorageSnapshot,
  CommandMetadataAssociationIssue,
  CommandRecord,
  StorageResult,
} from "@commandary/core";

import {
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export type CommandWorkspaceSubcommand = "set" | "clear";

export interface CreateCommandResultInput {
  readonly workspaceSubcommand?: string;
  readonly storagePath?: string;
  readonly commandId?: string;
  readonly workspaceId?: string;
}

export const COMMAND_USAGE_OUTPUT =
  "Usage: cmdry command workspace <set|clear> ...";
export const COMMAND_WORKSPACE_USAGE_OUTPUT =
  "Usage: cmdry command workspace <set|clear> ...";
export const COMMAND_WORKSPACE_SET_USAGE_OUTPUT =
  "Usage: cmdry command workspace set <storage-path> <command-id> <workspace-id>";
export const COMMAND_WORKSPACE_CLEAR_USAGE_OUTPUT =
  "Usage: cmdry command workspace clear <storage-path> <command-id>";

const COMMAND_WORKSPACE_SUBCOMMANDS = ["set", "clear"] as const;

export async function createCommandResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  if (input.workspaceSubcommand === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.subcommand.required",
      stderr: [
        "Command requires a subcommand.",
        COMMAND_USAGE_OUTPUT,
      ],
    });
  }

  if (!isCommandWorkspaceSubcommand(input.workspaceSubcommand)) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.subcommand.unsupported",
      stderr: [
        "Command subcommand is not supported.",
        COMMAND_USAGE_OUTPUT,
      ],
    });
  }

  if (input.workspaceSubcommand === "set") {
    return createCommandWorkspaceSetResult(input);
  }

  return createCommandWorkspaceClearResult(input);
}

async function createCommandWorkspaceSetResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandWorkspaceSetInput(
    input,
    COMMAND_WORKSPACE_SET_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId, workspaceId } =
    inputFailureFreeCommandWorkspaceSet(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "workspace.set",
      commandId,
      workspaceId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command workspace set planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandMetadataAssociationFailure(issue, "set");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace set inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace.noop",
      stderr: [
        "Command workspace association is already set as requested.",
        "No command library update was needed.",
      ],
    });
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace set plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const plannedWorkspace = associationResult.plan.patch.workspace;
  if (plannedWorkspace === undefined || plannedWorkspace === null) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace set plan did not include a workspace association.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyWorkspaceAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.workspace.set.ok",
    stdout: [
      "Updated command workspace.",
      `Command ID: ${associationResult.plan.commandId}`,
      `Workspace ID: ${plannedWorkspace.workspaceId}`,
    ],
  });
}

async function createCommandWorkspaceClearResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandWorkspaceClearInput(
    input,
    COMMAND_WORKSPACE_CLEAR_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } =
    inputFailureFreeCommandWorkspaceClear(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "workspace.clear",
      commandId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command workspace clear planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandMetadataAssociationFailure(issue, "clear");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace clear inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace.noop",
      stderr: [
        "Command workspace association is already cleared.",
        "No command library update was needed.",
      ],
    });
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace clear plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyWorkspaceAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.workspace.clear.ok",
    stdout: [
      "Cleared command workspace.",
      `Command ID: ${associationResult.plan.commandId}`,
    ],
  });
}

function validateCommandWorkspaceSetInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateStoragePath(input.storagePath, "set", usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.required",
      stderr: [
        "Command workspace set requires an explicit command id.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.blank",
      stderr: [
        "Command workspace set command id must not be blank.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command workspace set command id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  if (input.workspaceId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace-id.required",
      stderr: [
        "Command workspace set requires an explicit workspace id.",
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace-id.blank",
      stderr: [
        "Command workspace set workspace id must not be blank.",
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command workspace set workspace id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.workspaceId],
    });
  }

  return undefined;
}

function validateCommandWorkspaceClearInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateStoragePath(input.storagePath, "clear", usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.required",
      stderr: [
        "Command workspace clear requires an explicit command id.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.blank",
      stderr: [
        "Command workspace clear command id must not be blank.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command workspace clear command id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  return undefined;
}

function validateStoragePath(
  storagePath: unknown,
  action: "set" | "clear",
  usage: string,
): CliResult | undefined {
  if (storagePath === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.required",
      stderr: [
        `Command workspace ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (typeof storagePath !== "string") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.failed",
      stderr: [
        `Command workspace ${action} storage path must be a string.`,
        usage,
      ],
    });
  }

  if (storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.blank",
      stderr: [
        `Command workspace ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command workspace ${action} storage path.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [storagePath],
    });
  }

  return undefined;
}

function inputFailureFreeCommandWorkspaceSet(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
  readonly workspaceId: string;
} {
  if (
    input.storagePath === undefined ||
    input.commandId === undefined ||
    input.workspaceId === undefined
  ) {
    throw new Error(
      "Command workspace set input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
    workspaceId: input.workspaceId,
  };
}

function inputFailureFreeCommandWorkspaceClear(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
} {
  if (input.storagePath === undefined || input.commandId === undefined) {
    throw new Error(
      "Command workspace clear input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
  };
}

function commandMetadataAssociationFailure(
  issue: CommandMetadataAssociationIssue,
  action: "set" | "clear",
): CliResult | undefined {
  switch (issue.code) {
    case "command_metadata_association.command_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command-id.invalid",
        stderr: [
          `Command workspace ${action} command id is not valid.`,
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.command.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command workspace ${action} command was not found in the command library.`,
          "Please retry with a valid command id.",
        ],
      });
    case "command_metadata_association.workspace_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.workspace-id.invalid",
        stderr: [
          "Command workspace set workspace id is not valid.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.workspace.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.workspace.missing",
        stderr: [
          "Command workspace set target workspace was not found in the command library.",
          "Use an existing workspace id from the selected storage file.",
        ],
      });
    case "command_metadata_association.library.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command library is not valid for workspace association planning.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.intent.unsupported":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    default:
      return undefined;
  }
}

function applyWorkspaceAssociationPlan(
  library: CommandLibrary,
  commandId: string,
  patch: {
    readonly workspace?:
      | {
          readonly workspaceId: string;
          readonly label?: string;
        }
      | null;
  },
): { readonly ok: true; readonly value: CommandLibrary } | {
  readonly ok: false;
  readonly value: CliResult;
} {
  const selectedIndex = library.commands.findIndex(
    (command) => command.id === commandId,
  );

  if (selectedIndex === -1) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command workspace operation could not resolve ${commandId} after planning.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const selectedCommand = library.commands[selectedIndex];
  if (selectedCommand === undefined) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command workspace operation could not resolve ${commandId}.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const updatedCommand = applyWorkspacePatch(selectedCommand, patch);
  const updatedLibrary = defineCommandLibrary({
    ...library,
    commands: library.commands.map((command, index) =>
      index === selectedIndex ? updatedCommand : command,
    ),
  });

  const validationFailure = validateUpdatedCommandLibrary(updatedLibrary);
  if (validationFailure !== undefined) {
    return {
      ok: false,
      value: validationFailure,
    };
  }

  return {
    ok: true,
    value: updatedLibrary,
  };
}

function applyWorkspacePatch(
  command: CommandRecord,
  patch: {
    readonly workspace?:
      | {
          readonly workspaceId: string;
          readonly label?: string;
        }
      | null;
  },
): CommandRecord {
  if (patch.workspace === undefined) {
    return command;
  }

  if (patch.workspace === null) {
    const { workspace, ...rest } = command;
    return rest as CommandRecord;
  }

  return {
    ...command,
    workspace: {
      workspaceId: patch.workspace.workspaceId,
      ...(patch.workspace.label === undefined
        ? {}
        : {
            label: patch.workspace.label,
          }),
    },
  };
}

function validateUpdatedCommandLibrary(
  library: CommandLibrary,
): CliResult | undefined {
  const validation = validateCommandLibrary(library);
  if (validation.valid) {
    return undefined;
  }

  return cliFailure({
    commandName: "command",
    issueCode: "cli.command.library.invalid",
    stderr: [
      "Updated command library is not valid.",
      `Validation issue: ${validation.issues[0]?.code ?? "unknown"}`,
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
      commandName: "command",
      issueCode: "cli.command.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "command",
    issueCode: "cli.command.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load command metadata at the provided storage path."
        : "Unable to save command metadata at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}

function isCommandWorkspaceSubcommand(
  value: string,
): value is CommandWorkspaceSubcommand {
  return (COMMAND_WORKSPACE_SUBCOMMANDS as readonly string[]).includes(value);
}
