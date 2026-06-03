import type {
  CommandLibraryStorageSnapshot,
  CommandRecord,
  StorageResult,
} from "@commandary/core";

import { loadCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";
import { createCommandSummaryOutput } from "./command-summary-output.ts";

export interface CreateListResultInput {
  readonly storagePath?: string;
}

export const LIST_USAGE_OUTPUT = "Usage: cmdry list <storage-path>";

export async function createListResult(
  input: CreateListResultInput,
): Promise<CliResult> {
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

function createListOutput(
  snapshot: CommandLibraryStorageSnapshot,
):
  | {
      readonly ok: true;
      readonly stdout: readonly string[];
    }
  | {
      readonly ok: false;
      readonly issueCode: string;
    } {
  const { commands } = snapshot.library;
  const countLine = `Command count: ${commands.length}`;

  if (commands.length === 0) {
    return {
      ok: true,
      stdout: [
      countLine,
      "No commands saved yet.",
      ],
    };
  }

  return createCommandListOutput(snapshot, commands, countLine);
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
