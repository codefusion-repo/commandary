import { parseCommandPackJson } from "@commandary/core";
import type { CommandPackJsonParseResult } from "@commandary/core";
import { readFile } from "node:fs/promises";

export interface LoadCommandPackJsonFileInput {
  readonly filePath: string;
}

export type CommandPackJsonFileLoadOperation = "loadCommandPackJsonFile";

export type CommandPackJsonFileLoadFailureCode =
  | "command_pack_json_file_load.input.missing"
  | "command_pack_json_file_load.input.type"
  | "command_pack_json_file_load.input.blank"
  | "command_pack_json_file_load.file.not_found"
  | "command_pack_json_file_load.file.unreadable";

export interface CommandPackJsonFileLoadError {
  readonly code: CommandPackJsonFileLoadFailureCode;
  readonly operation: CommandPackJsonFileLoadOperation;
  readonly message: string;
  readonly recoverable: boolean;
  readonly filePath?: string;
}

export interface SuccessfulCommandPackJsonFileLoadResult {
  readonly ok: true;
  readonly filePath: string;
  readonly parseResult: CommandPackJsonParseResult;
}

export interface FailedCommandPackJsonFileLoadResult {
  readonly ok: false;
  readonly error: CommandPackJsonFileLoadError;
}

export type CommandPackJsonFileLoadResult =
  | SuccessfulCommandPackJsonFileLoadResult
  | FailedCommandPackJsonFileLoadResult;

const COMMAND_PACK_JSON_FILE_LOAD_OPERATION =
  "loadCommandPackJsonFile" as const;

export async function loadCommandPackJsonFile(
  input: LoadCommandPackJsonFileInput,
): Promise<CommandPackJsonFileLoadResult> {
  const pathValidation = validateLoadInput(input);
  if (!pathValidation.ok) {
    return pathValidation;
  }

  const filePath = pathValidation.filePath;

  try {
    const jsonText = await readFile(filePath, "utf8");

    return Object.freeze({
      ok: true,
      filePath,
      parseResult: parseCommandPackJson(jsonText),
    });
  } catch (error) {
    return commandPackJsonFileLoadFailure({
      code:
        getSystemErrorCode(error) === "ENOENT"
          ? "command_pack_json_file_load.file.not_found"
          : "command_pack_json_file_load.file.unreadable",
      filePath,
      message:
        getSystemErrorCode(error) === "ENOENT"
          ? "Command pack JSON file was not found at the provided path."
          : "Command pack JSON file could not be read from the provided path.",
      recoverable: true,
    });
  }
}

function validateLoadInput(
  input: LoadCommandPackJsonFileInput,
):
  | { readonly ok: true; readonly filePath: string }
  | FailedCommandPackJsonFileLoadResult {
  if (typeof input !== "object" || input === null) {
    return commandPackJsonFileLoadFailure({
      code: "command_pack_json_file_load.input.missing",
      message:
        "Command pack JSON file load input must include a caller-provided file path.",
      recoverable: true,
    });
  }

  const filePath = (input as { readonly filePath?: unknown }).filePath;

  if (filePath === undefined) {
    return commandPackJsonFileLoadFailure({
      code: "command_pack_json_file_load.input.missing",
      message:
        "Command pack JSON file load input must include a caller-provided file path.",
      recoverable: true,
    });
  }

  if (typeof filePath !== "string") {
    return commandPackJsonFileLoadFailure({
      code: "command_pack_json_file_load.input.type",
      message: "Command pack JSON file path must be a string.",
      recoverable: true,
    });
  }

  if (filePath.trim().length === 0) {
    return commandPackJsonFileLoadFailure({
      code: "command_pack_json_file_load.input.blank",
      filePath,
      message: "Command pack JSON file path must be non-empty.",
      recoverable: true,
    });
  }

  return Object.freeze({ ok: true, filePath });
}

function commandPackJsonFileLoadFailure(input: {
  readonly code: CommandPackJsonFileLoadFailureCode;
  readonly message: string;
  readonly recoverable: boolean;
  readonly filePath?: string;
}): FailedCommandPackJsonFileLoadResult {
  return Object.freeze({
    ok: false,
    error: Object.freeze({
      code: input.code,
      operation: COMMAND_PACK_JSON_FILE_LOAD_OPERATION,
      message: input.message,
      recoverable: input.recoverable,
      ...(input.filePath === undefined ? {} : { filePath: input.filePath }),
    }),
  });
}

function getSystemErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const code = (error as { readonly code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}
