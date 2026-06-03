import type {
  CommandLibraryStorageSnapshot,
  CommandRecord,
  StorageResult,
} from "@commandary/core";

import { loadCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";
import { createCommandSummaryOutput } from "./command-summary-output.ts";

export interface CreateSearchResultInput {
  readonly storagePath?: string;
  readonly query?: string;
}

export const SEARCH_USAGE_OUTPUT = "Usage: cmdry search <storage-path> <query>";

export async function createSearchResult(
  input: CreateSearchResultInput,
): Promise<CliResult> {
  const inputFailure = validateSearchInput(input);
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, query } = inputFailureFree(input);
  const result = await loadCliCommandLibrary({ storagePath });

  if (!result.ok) {
    return storageFailureToCliResult(result);
  }

  const output = createSearchOutput(result.value, query);
  if (!output.ok) {
    return invalidCommandMetadataFailure(output.issueCode);
  }

  return cliSuccess({
    commandName: "search",
    issueCode: "cli.search.ok",
    stdout: output.stdout,
  });
}

function validateSearchInput(
  input: CreateSearchResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.search.storage-path.required",
      stderr: [
        "Search requires explicit storage path and query.",
        SEARCH_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.search.storage-path.blank",
      stderr: [
        "Search storage path must not be blank.",
        SEARCH_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for search: ${input.storagePath}. ` +
          "Use `cmdry search <storage-path> <query>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  if (input.query === undefined) {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.search.query.required",
      stderr: [
        "Search requires an explicit query.",
        SEARCH_USAGE_OUTPUT,
      ],
    });
  }

  if (input.query.trim().length === 0) {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.search.query.blank",
      stderr: [
        "Search query must not be blank.",
        SEARCH_USAGE_OUTPUT,
      ],
    });
  }

  if (input.query.trim().startsWith("-")) {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for search query: ${input.query}. ` +
          "Use `cmdry search <storage-path> <query>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.query],
    });
  }

  return undefined;
}

function createSearchOutput(
  snapshot: CommandLibraryStorageSnapshot,
  query: string,
):
  | {
      readonly ok: true;
      readonly stdout: readonly string[];
    }
  | {
      readonly ok: false;
      readonly issueCode: string;
    } {
  const normalizedQuery = query.trim().toLowerCase();
  const matches = snapshot.library.commands.filter((command) =>
    commandMatchesQuery(command, normalizedQuery)
  );
  const countLine = `Match count: ${matches.length}`;

  if (matches.length === 0) {
    return {
      ok: true,
      stdout: [
      countLine,
      "No matching commands found.",
      ],
    };
  }

  return createCommandSearchOutput(snapshot, matches, countLine);
}

function createCommandSearchOutput(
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

function commandMatchesQuery(
  command: CommandRecord,
  normalizedQuery: string,
): boolean {
  return (
    command.id.toLowerCase().includes(normalizedQuery) ||
    command.title.toLowerCase().includes(normalizedQuery)
  );
}

function inputFailureFree(
  input: CreateSearchResultInput,
): Required<CreateSearchResultInput> {
  return input as Required<CreateSearchResultInput>;
}

function invalidCommandMetadataFailure(issueCode: string): CliResult {
  return cliFailure({
    commandName: "search",
    issueCode: "cli.search.metadata.invalid",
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
      commandName: "search",
      issueCode: "cli.search.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.search.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "search",
      issueCode: "cli.search.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "search",
    issueCode: "cli.search.storage.failed",
    stderr: [
      "Unable to search commands at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
