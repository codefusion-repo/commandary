import type {
  CommandLibraryStorageSnapshot,
  CommandRecord,
  StorageResult,
} from "@commandary/core";

import { loadCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export interface CreateShowResultInput {
  readonly storagePath?: string;
  readonly commandId?: string;
}

export const SHOW_USAGE_OUTPUT = "Usage: cmdry show <storage-path> <command-id>";

export async function createShowResult(
  input: CreateShowResultInput,
): Promise<CliResult> {
  const inputFailure = validateShowInput(input);
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } = inputFailureFree(input);
  const result = await loadCliCommandLibrary({ storagePath });

  if (!result.ok) {
    return storageFailureToCliResult(result);
  }

  const command = result.value.library.commands.find(
    (candidate) => candidate.id === commandId,
  );

  if (command === undefined) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.command.not-found",
      stderr: [
        "Command ID was not found in the command library.",
        "Show requires an explicit command id from the selected library.",
      ],
    });
  }

  return cliSuccess({
    commandName: "show",
    issueCode: "cli.show.ok",
    stdout: createShowOutput(command),
  });
}

function validateShowInput(
  input: CreateShowResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage-path.required",
      stderr: [
        "Show requires explicit storage path and command id.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage-path.blank",
      stderr: [
        "Show storage path must not be blank.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for show: ${input.storagePath}. ` +
          "Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.command-id.required",
      stderr: [
        "Show requires an explicit command id.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.command-id.blank",
      stderr: [
        "Show command id must not be blank.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.startsWith("-")) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for show command id: ${input.commandId}. ` +
          "Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  return undefined;
}

function createShowOutput(command: CommandRecord): readonly string[] {
  return [
    `Command ID: ${command.id}`,
    `Title: ${command.title}`,
    "Command template:",
    command.commandTemplate,
  ];
}

function inputFailureFree(
  input: CreateShowResultInput,
): Required<CreateShowResultInput> {
  return input as Required<CreateShowResultInput>;
}

function storageFailureToCliResult(
  result: StorageResult<CommandLibraryStorageSnapshot>,
): CliResult {
  if (result.ok) {
    throw new Error("Storage failure mapper received a successful result.");
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "show",
    issueCode: "cli.show.storage.failed",
    stderr: [
      "Unable to show command at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
