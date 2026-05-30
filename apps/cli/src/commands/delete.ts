import {
  defineCommandLibrary,
  validateCommandLibrary,
} from "@commandary/core";
import type {
  CommandLibraryStorageSnapshot,
  StorageResult,
} from "@commandary/core";

import {
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export interface CreateDeleteResultInput {
  readonly storagePath?: string;
  readonly commandId?: string;
}

export const DELETE_USAGE_OUTPUT =
  "Usage: cmdry delete <storage-path> <command-id>";

export async function createDeleteResult(
  input: CreateDeleteResultInput,
): Promise<CliResult> {
  const inputFailure = validateDeleteInput(input);
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } = inputFailureFree(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selectedCommandIndex = loadResult.value.library.commands.findIndex(
    (candidate) => candidate.id === commandId,
  );

  if (selectedCommandIndex === -1) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.command.not-found",
      stderr: [
        "Command ID was not found in the command library.",
        "Delete requires an explicit command id from the selected library.",
      ],
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    commands: loadResult.value.library.commands.filter(
      (_command, index) => index !== selectedCommandIndex,
    ),
  });
  const libraryValidation = validateCommandLibrary(updatedLibrary);

  if (!libraryValidation.valid) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.library.invalid",
      stderr: [
        "Updated command library is not valid.",
        `Validation issue: ${libraryValidation.issues[0]?.code ?? "unknown"}`,
      ],
    });
  }

  const updatedSnapshot: CommandLibraryStorageSnapshot = {
    ...loadResult.value,
    library: updatedLibrary,
  };
  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: updatedSnapshot,
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "delete",
    issueCode: "cli.delete.ok",
    stdout: [
      "Deleted command.",
      `Command ID: ${commandId}`,
    ],
  });
}

function validateDeleteInput(
  input: CreateDeleteResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.storage-path.required",
      stderr: [
        "Delete requires explicit storage path and command id.",
        DELETE_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.storage-path.blank",
      stderr: [
        "Delete storage path must not be blank.",
        DELETE_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for delete: ${input.storagePath}. ` +
          "Use `cmdry delete <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.command-id.required",
      stderr: [
        "Delete requires an explicit command id.",
        DELETE_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.command-id.blank",
      stderr: [
        "Delete command id must not be blank.",
        DELETE_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for delete command id: ${input.commandId}. ` +
          "Use `cmdry delete <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  return undefined;
}

function inputFailureFree(
  input: CreateDeleteResultInput,
): Required<CreateDeleteResultInput> {
  return input as Required<CreateDeleteResultInput>;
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
      commandName: "delete",
      issueCode: "cli.delete.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "delete",
      issueCode: "cli.delete.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "delete",
    issueCode: "cli.delete.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load command library at the provided storage path."
        : "Unable to save command library at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
