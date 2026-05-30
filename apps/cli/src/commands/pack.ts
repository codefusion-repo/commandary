import type {
  CommandPackJsonParseIssue,
  CommandPackJsonParseResult,
  CommandPackValidationIssue,
  CommandPackValidationResult,
  SuccessfulCommandPackJsonParseResult,
} from "@commandary/core";
import type { CommandPackJsonFileLoadResult } from "@commandary/storage-node";
import { loadCommandPackJsonFile } from "@commandary/storage-node";

import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export interface CreatePackResultInput {
  readonly subcommand?: string;
  readonly packPath?: string;
}

export const PACK_INSPECT_USAGE_OUTPUT =
  "Usage: cmdry pack inspect <pack-json-path>";

const ONLY_IMPLEMENTED_PACK_WORKFLOW =
  "Only implemented pack workflow: pack inspect <pack-json-path>.";
const MAX_SAFE_ISSUE_MESSAGE_LENGTH = 180;

interface PackSummary {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly family: string;
  readonly commandCount: number;
}

export async function createPackResult(
  input: CreatePackResultInput,
): Promise<CliResult> {
  if (input.subcommand === undefined || input.subcommand.trim().length === 0) {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.pack.subcommand.required",
      stderr: [
        "Pack requires a subcommand.",
        ONLY_IMPLEMENTED_PACK_WORKFLOW,
        PACK_INSPECT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.subcommand !== "inspect") {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.pack.subcommand.unsupported",
      stderr: [
        `Unsupported pack subcommand: ${input.subcommand}`,
        ONLY_IMPLEMENTED_PACK_WORKFLOW,
        PACK_INSPECT_USAGE_OUTPUT,
      ],
    });
  }

  return createPackInspectResult(input);
}

async function createPackInspectResult(
  input: CreatePackResultInput,
): Promise<CliResult> {
  if (input.packPath === undefined) {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.pack.inspect.path.required",
      stderr: [
        "Pack inspect requires an explicit pack JSON file path.",
        PACK_INSPECT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.packPath.trim().length === 0) {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.pack.inspect.path.blank",
      stderr: [
        "Pack inspect path must not be blank.",
        PACK_INSPECT_USAGE_OUTPUT,
      ],
    });
  }

  if (input.packPath.trim().startsWith("-")) {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for pack inspect: ${input.packPath}. ` +
          "Use `cmdry pack inspect <pack-json-path>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.packPath],
    });
  }

  const loadResult = await loadCommandPackJsonFile({
    filePath: input.packPath,
  });

  return loadResultToCliResult(loadResult);
}

function loadResultToCliResult(
  result: CommandPackJsonFileLoadResult,
): CliResult {
  if (!result.ok) {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.pack.inspect.load.failed",
      stderr: [
        "Command pack file load failed.",
        "Load status: failed",
        `Load issue: ${result.error.code}`,
        `Message: ${result.error.message}`,
        "Check the explicit pack JSON file path and try again.",
      ],
    });
  }

  return parseResultToCliResult(result.parseResult);
}

function parseResultToCliResult(
  result: CommandPackJsonParseResult,
): CliResult {
  if (!result.ok) {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.pack.inspect.parse.invalid",
      stderr: createParseFailureOutput(result.issues),
    });
  }

  const validationIssueCounts = countValidationIssues(result.validation);

  if (!result.validation.valid) {
    return cliFailure({
      commandName: "pack",
      issueCode: "cli.pack.inspect.validation.invalid",
      stderr: createValidationOutput(
        result,
        validationIssueCounts.warningCount,
        validationIssueCounts.errorCount,
      ),
    });
  }

  return cliSuccess({
    commandName: "pack",
    issueCode: "cli.pack.inspect.ok",
    stdout: createValidationOutput(
      result,
      validationIssueCounts.warningCount,
      validationIssueCounts.errorCount,
    ),
  });
}

function createParseFailureOutput(
  issues: readonly CommandPackJsonParseIssue[],
): readonly string[] {
  return [
    "Command pack file loaded.",
    "Parse status: invalid",
    `Parse issue count: ${issues.length}`,
    ...formatIssueSection("Parse issues", issues),
  ];
}

function createValidationOutput(
  result: SuccessfulCommandPackJsonParseResult,
  warningCount: number,
  errorCount: number,
): readonly string[] {
  const lines = [
    "Command pack file loaded.",
    "Parse status: ok",
    `Validation status: ${result.validation.valid ? "valid" : "invalid"}`,
  ];

  const packSummary = result.validation.valid
    ? readPackSummary(result.candidate)
    : undefined;
  if (packSummary !== undefined) {
    lines.push(
      `Pack ID: ${packSummary.id}`,
      `Pack name: ${packSummary.name}`,
      `Pack version: ${packSummary.version}`,
      `Pack family: ${packSummary.family}`,
      `Command count: ${packSummary.commandCount}`,
    );
  }

  const warnings = result.validation.issues.filter(
    (issue) => issue.severity === "warning",
  );
  const errors = result.validation.issues.filter(
    (issue) => issue.severity === "error",
  );

  lines.push(`Warning count: ${warningCount}`, `Error count: ${errorCount}`);
  lines.push(...formatIssueSection("Warnings", warnings));
  lines.push(...formatIssueSection("Errors", errors));

  return lines;
}

function countValidationIssues(result: CommandPackValidationResult): {
  readonly warningCount: number;
  readonly errorCount: number;
} {
  return {
    warningCount: result.issues.filter((issue) => issue.severity === "warning")
      .length,
    errorCount: result.issues.filter((issue) => issue.severity === "error")
      .length,
  };
}

function formatIssueSection(
  sectionTitle: string,
  issues: readonly (CommandPackJsonParseIssue | CommandPackValidationIssue)[],
): readonly string[] {
  if (issues.length === 0) {
    return [];
  }

  return [
    `${sectionTitle}:`,
    ...issues.map((issue) => formatSafeIssue(issue)),
  ];
}

function formatSafeIssue(
  issue: CommandPackJsonParseIssue | CommandPackValidationIssue,
): string {
  const safeMessage =
    issue.message.length <= MAX_SAFE_ISSUE_MESSAGE_LENGTH
      ? `: ${issue.message}`
      : "";

  return `- ${issue.code} at ${issue.path}${safeMessage}`;
}

function readPackSummary(candidate: unknown): PackSummary | undefined {
  if (!isRecord(candidate)) {
    return undefined;
  }

  const pack = candidate["pack"];
  const commands = candidate["commands"];
  if (!isRecord(pack) || !Array.isArray(commands)) {
    return undefined;
  }

  const id = pack["id"];
  const name = pack["name"];
  const version = pack["version"];
  const family = pack["family"];
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof version !== "string" ||
    typeof family !== "string"
  ) {
    return undefined;
  }

  return {
    id,
    name,
    version,
    family,
    commandCount: commands.length,
  };
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
