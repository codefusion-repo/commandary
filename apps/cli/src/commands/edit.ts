import {
  defineCommand,
  defineCommandLibrary,
  validateCommandRecord,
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
import {
  createGuidedCommandDefinitionState,
  createGuidedCommandDefinitionSummary,
  definitionSummaryOutputLines,
  safeValidationIssueLines,
} from "./guided-definitions.ts";
import type { GuidedCommandDefinitions } from "./guided-definitions.ts";

export interface CreateEditResultInput {
  readonly storagePath?: string;
  readonly commandId?: string;
  readonly title?: string;
  readonly commandTemplate?: string;
  readonly guidedDefinitions?: GuidedCommandDefinitions;
}

export const EDIT_USAGE_OUTPUT =
  "Usage: cmdry edit <storage-path> <command-id> <title> <command-template>";

export async function createEditResult(
  input: CreateEditResultInput,
): Promise<CliResult> {
  const inputFailure = validateEditInput(input);
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId, title, commandTemplate } = inputFailureFree(
    input,
  );
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const selectedCommandIndex = loadResult.value.library.commands.findIndex(
    (candidate) => candidate.id === commandId,
  );

  if (selectedCommandIndex === -1) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.command.not-found",
      stderr: [
        "Command ID was not found in the command library.",
        "Edit requires an explicit command id from the selected library.",
      ],
    });
  }

  const guidedState = createGuidedCommandDefinitionState(
    input.guidedDefinitions,
  );
  const selectedCommand = loadResult.value.library.commands[selectedCommandIndex];
  if (selectedCommand === undefined) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.command.not-found",
      stderr: [
        "Command ID was not found in the command library.",
        "Edit requires an explicit command id from the selected library.",
      ],
    });
  }

  const selectedCommandWithoutOptions = { ...selectedCommand };
  delete selectedCommandWithoutOptions.options;
  const updatedCommand = defineCommand({
    ...selectedCommandWithoutOptions,
    title,
    commandTemplate,
    variables: guidedState.variables,
    ...(guidedState.options === undefined
      ? {}
      : { options: guidedState.options }),
    sensitivity: guidedState.sensitivity,
  });
  const commandValidation = validateCommandRecord(updatedCommand);

  if (!commandValidation.valid) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.command.invalid",
      stderr: safeValidationIssueLines(
        "Command definitions are not valid.",
        commandValidation.issues,
      ),
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    commands: loadResult.value.library.commands.map((command, index) =>
      index === selectedCommandIndex ? updatedCommand : command
    ),
  });
  const libraryValidation = validateCommandLibrary(updatedLibrary);

  if (!libraryValidation.valid) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.library.invalid",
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

  const definitionSummary = createGuidedCommandDefinitionSummary({
    commandTemplate,
    variables: guidedState.variables,
    ...(guidedState.options === undefined ? {} : { options: guidedState.options }),
  });

  return cliSuccess({
    commandName: "edit",
    issueCode: "cli.edit.ok",
    stdout: [
      "Updated command.",
      `Command ID: ${commandId}`,
      `Title: ${title}`,
      ...definitionSummaryOutputLines(definitionSummary),
    ],
  });
}

function validateEditInput(
  input: CreateEditResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.storage-path.required",
      stderr: [
        "Edit requires explicit storage path, command id, title, and command template.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.storage-path.blank",
      stderr: [
        "Edit storage path must not be blank.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for edit: ${input.storagePath}. ` +
          "Use `cmdry edit <storage-path> <command-id> <title> <command-template>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.command-id.required",
      stderr: [
        "Edit requires an explicit command id.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.command-id.blank",
      stderr: [
        "Edit command id must not be blank.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for edit command id: ${input.commandId}. ` +
          "Use `cmdry edit <storage-path> <command-id> <title> <command-template>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  if (input.title === undefined) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.title.required",
      stderr: [
        "Edit requires an explicit command title.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.title.trim().length === 0) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.title.blank",
      stderr: [
        "Edit command title must not be blank.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandTemplate === undefined) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.command-template.required",
      stderr: [
        "Edit requires an explicit command template.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandTemplate.trim().length === 0) {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.command-template.blank",
      stderr: [
        "Edit command template must not be blank.",
        EDIT_USAGE_OUTPUT,
      ],
    });
  }

  return undefined;
}

function inputFailureFree(
  input: CreateEditResultInput,
): Required<Pick<CreateEditResultInput, "storagePath" | "commandId" | "title" | "commandTemplate">> {
  return input as Required<
    Pick<CreateEditResultInput, "storagePath" | "commandId" | "title" | "commandTemplate">
  >;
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
      commandName: "edit",
      issueCode: "cli.edit.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "edit",
      issueCode: "cli.edit.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "edit",
    issueCode: "cli.edit.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load command library at the provided storage path."
        : "Unable to save command library at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
