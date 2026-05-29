import { initializeCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export interface CreateInitResultInput {
  readonly storagePath?: string;
}

export const INIT_SUCCESS_OUTPUT = [
  "Initialized empty Commandary command library.",
] as const;

const INIT_USAGE_OUTPUT = "Usage: cmdry init <storage-path>";

export async function createInitResult(
  input: CreateInitResultInput,
): Promise<CliResult> {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "init",
      issueCode: "cli.init.storage-path.required",
      stderr: [
        "Init requires an explicit storage path.",
        INIT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "init",
      issueCode: "cli.init.storage-path.blank",
      stderr: [
        "Init storage path must not be blank.",
        INIT_USAGE_OUTPUT,
      ],
    });
  }

  const result = await initializeCliCommandLibrary({
    storagePath: input.storagePath,
  });

  if (result.ok) {
    return cliSuccess({
      commandName: "init",
      issueCode: "cli.init.ok",
      stdout: INIT_SUCCESS_OUTPUT,
    });
  }

  if (
    result.error.code === "storage.conflict" ||
    result.error.code === "storage.snapshot.invalid" ||
    result.error.code === "storage.migration.required"
  ) {
    return cliFailure({
      commandName: "init",
      issueCode: "cli.init.storage.exists",
      stderr: [
        "Storage path already contains data.",
        "Init will not overwrite an existing file.",
      ],
    });
  }

  return cliFailure({
    commandName: "init",
    issueCode: "cli.init.storage.failed",
    stderr: [
      "Unable to initialize command library at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
