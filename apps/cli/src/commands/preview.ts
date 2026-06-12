import type {
  CommandLibraryStorageSnapshot,
  RedactedPreviewResult,
  StorageResult,
} from "@commandary/core";
import { planCommandRedactedPreview } from "@commandary/core";

import { loadCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export interface PreviewPlanningContext {
  readonly providedValues?: Readonly<Record<string, unknown>>;
  readonly optionSelections?: Readonly<Record<string, unknown>>;
}

export interface CreatePreviewResultInput {
  readonly storagePath?: string;
  readonly commandId?: string;
  readonly planningContext?: PreviewPlanningContext;
}

export const PREVIEW_USAGE_OUTPUT =
  "Usage: cmdry preview <storage-path> <command-id>";

export async function createPreviewResult(
  input: CreatePreviewResultInput,
): Promise<CliResult> {
  const inputFailure = validatePreviewInput(input);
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
      commandName: "preview",
      issueCode: "cli.preview.command.not-found",
      stderr: [
        "Command ID was not found in the command library.",
        "Preview requires an explicit command id from the selected library.",
      ],
    });
  }

  const preview = planCommandRedactedPreview({
    command,
    ...(input.planningContext?.providedValues === undefined
      ? {}
      : { providedValues: input.planningContext.providedValues }),
    ...(input.planningContext?.optionSelections === undefined
      ? {}
      : { optionSelections: input.planningContext.optionSelections }),
  });

  return cliSuccess({
    commandName: "preview",
    issueCode: "cli.preview.ok",
    stdout: createPreviewOutput(preview),
  });
}

function validatePreviewInput(
  input: CreatePreviewResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.preview.storage-path.required",
      stderr: [
        "Preview requires explicit storage path and command id.",
        PREVIEW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.preview.storage-path.blank",
      stderr: [
        "Preview storage path must not be blank.",
        PREVIEW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for preview: ${input.storagePath}. ` +
          "Use `cmdry preview <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.preview.command-id.required",
      stderr: [
        "Preview requires an explicit command id.",
        PREVIEW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.preview.command-id.blank",
      stderr: [
        "Preview command id must not be blank.",
        PREVIEW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.startsWith("-")) {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for preview command id: ${input.commandId}. ` +
          "Use `cmdry preview <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  return undefined;
}

function createPreviewOutput(preview: RedactedPreviewResult): readonly string[] {
  const summary = preview.broadSummary;

  return [
    `Command ID: ${preview.commandId}`,
    `Title: ${preview.commandTitle}`,
    "Redacted preview planning:",
    `Status: ${preview.status}`,
    `Status code: ${preview.statusCode}`,
    `Variables: ${summary.variableCount}`,
    `Options: ${summary.optionCount}`,
    `Default values: ${summary.defaultValueCount}`,
    `Explicit empty values: ${summary.explicitEmptyValueCount}`,
    `Provided prompt values: ${summary.providedValueCount}`,
    `Provided option selections: ${summary.providedOptionSelectionCount}`,
    `Unresolved prompts: ${summary.unresolvedPromptCount}`,
    `Redactions: ${summary.redactionCount}`,
    `Issues: ${summary.issueCount}`,
    `Blocking issues: ${summary.blockingIssueCount}`,
    `Issue codes: ${formatShownList(summary.issueCodes)}`,
    `Detail available: ${summary.hasDetail ? "yes" : "no"}`,
    "Safety: broad summary only; no command materialization, copy, run, shell, clipboard, environment, or env-file access.",
  ];
}

function formatShownList(values: readonly string[]): string {
  return values.length === 0 ? "none" : values.join(", ");
}

function inputFailureFree(
  input: CreatePreviewResultInput,
): Required<Pick<CreatePreviewResultInput, "storagePath" | "commandId">> &
  CreatePreviewResultInput {
  return input as Required<Pick<CreatePreviewResultInput, "storagePath" | "commandId">> &
    CreatePreviewResultInput;
}

function storageFailureToCliResult(
  result: StorageResult<CommandLibraryStorageSnapshot>,
): CliResult {
  if (result.ok) {
    throw new Error("Storage failure mapper received a successful result.");
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.preview.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.preview.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "preview",
      issueCode: "cli.preview.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "preview",
    issueCode: "cli.preview.storage.failed",
    stderr: [
      "Storage operation failed while loading the command library.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
