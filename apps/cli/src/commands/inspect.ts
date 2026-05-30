import type { CommandLibraryStorageSnapshot } from "@commandary/core";

import { loadCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export interface CreateInspectResultInput {
  readonly storagePath?: string;
}

export const INSPECT_USAGE_OUTPUT = "Usage: cmdry inspect <storage-path>";

export async function createInspectResult(
  input: CreateInspectResultInput,
): Promise<CliResult> {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "inspect",
      issueCode: "cli.inspect.storage-path.required",
      stderr: [
        "Inspect requires an explicit storage path.",
        INSPECT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "inspect",
      issueCode: "cli.inspect.storage-path.blank",
      stderr: [
        "Inspect storage path must not be blank.",
        INSPECT_USAGE_OUTPUT,
      ],
    });
  }

  const result = await loadCliCommandLibrary({
    storagePath: input.storagePath,
  });

  if (result.ok) {
    return cliSuccess({
      commandName: "inspect",
      issueCode: "cli.inspect.ok",
      stdout: createInspectOutput(result.value),
    });
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "inspect",
      issueCode: "cli.inspect.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "inspect",
      issueCode: "cli.inspect.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "inspect",
      issueCode: "cli.inspect.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "inspect",
    issueCode: "cli.inspect.storage.failed",
    stderr: [
      "Unable to inspect command library at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}

function createInspectOutput(
  snapshot: CommandLibraryStorageSnapshot,
): readonly string[] {
  const { library } = snapshot;

  return [
    "Commandary library",
    `Library ID: ${library.id}`,
    `Name: ${library.name}`,
    `Storage version: ${snapshot.storageVersion}`,
    `Commands: ${library.commands.length}`,
    `Workspaces: ${library.workspaces.length}`,
    `Tags: ${library.tags.length}`,
    `Environments: ${library.environments.length}`,
    `Environment sources: ${library.environmentSources.length}`,
  ];
}
