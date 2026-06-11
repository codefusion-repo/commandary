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

export interface CreateAddResultInput {
  readonly storagePath?: string;
  readonly commandId?: string;
  readonly title?: string;
  readonly commandTemplate?: string;
  readonly guidedDefinitions?: GuidedCommandDefinitions;
}

export const ADD_USAGE_OUTPUT =
  "Usage: cmdry add <storage-path> <command-id> <title> <command-template>";

export async function createAddResult(
  input: CreateAddResultInput,
): Promise<CliResult> {
  const inputFailure = validateAddInput(input);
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

  const guidedState = createGuidedCommandDefinitionState(
    input.guidedDefinitions,
  );
  const command = defineCommand({
    id: commandId,
    title,
    commandTemplate,
    variables: guidedState.variables,
    ...(guidedState.options === undefined ? {} : { options: guidedState.options }),
    sensitivity: guidedState.sensitivity,
  });
  const commandValidation = validateCommandRecord(command);

  if (!commandValidation.valid) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.command.invalid",
      stderr: safeValidationIssueLines(
        "Command definitions are not valid.",
        commandValidation.issues,
      ),
    });
  }

  const updatedLibrary = defineCommandLibrary({
    ...loadResult.value.library,
    commands: [...loadResult.value.library.commands, command],
  });
  const libraryValidation = validateCommandLibrary(updatedLibrary);

  if (!libraryValidation.valid) {
    const duplicateCommandId = libraryValidation.issues.some(
      (issue) => issue.code === "command_library.commands.id.duplicate",
    );

    if (duplicateCommandId) {
      return cliFailure({
        commandName: "add",
        issueCode: "cli.add.command-id.duplicate",
        stderr: [
          "Command ID already exists in the command library.",
          "Add will not save duplicate command ids.",
        ],
      });
    }

    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.library.invalid",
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
    commandName: "add",
    issueCode: "cli.add.ok",
    stdout: [
      "Added command.",
      `Command ID: ${commandId}`,
      `Title: ${title}`,
      ...definitionSummaryOutputLines(definitionSummary),
    ],
  });
}

function validateAddInput(
  input: CreateAddResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.storage-path.required",
      stderr: [
        "Add requires explicit storage path, command id, title, and command template.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.storage-path.blank",
      stderr: [
        "Add storage path must not be blank.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.command-id.required",
      stderr: [
        "Add requires an explicit command id.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.command-id.blank",
      stderr: [
        "Add command id must not be blank.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  if (input.title === undefined) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.title.required",
      stderr: [
        "Add requires an explicit command title.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  if (input.title.trim().length === 0) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.title.blank",
      stderr: [
        "Add command title must not be blank.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandTemplate === undefined) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.command-template.required",
      stderr: [
        "Add requires an explicit command template.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandTemplate.trim().length === 0) {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.command-template.blank",
      stderr: [
        "Add command template must not be blank.",
        ADD_USAGE_OUTPUT,
      ],
    });
  }

  return undefined;
}

function inputFailureFree(
  input: CreateAddResultInput,
): Required<Pick<CreateAddResultInput, "storagePath" | "commandId" | "title" | "commandTemplate">> {
  return input as Required<
    Pick<CreateAddResultInput, "storagePath" | "commandId" | "title" | "commandTemplate">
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
      commandName: "add",
      issueCode: "cli.add.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "add",
      issueCode: "cli.add.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "add",
    issueCode: "cli.add.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load command library at the provided storage path."
        : "Unable to save command library at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
