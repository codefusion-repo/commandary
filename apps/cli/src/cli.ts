import { createHelpResult } from "./commands/help.ts";
import { createInitResult } from "./commands/init.ts";
import { createInspectResult } from "./commands/inspect.ts";
import { createVersionResult } from "./commands/version.ts";
import type {
  CliCommandName,
  CliFailureIssueCode,
  CliResult,
} from "./output/result.ts";
import { cliFailure } from "./output/result.ts";

export type ParsedCliCommandName = "help" | "init" | "inspect" | "version";
export type ParsedCliCommandSource = "command" | "default" | "global-flag";

export interface ParsedCliCommand {
  readonly ok: true;
  readonly commandName: ParsedCliCommandName;
  readonly source: ParsedCliCommandSource;
  readonly rawArguments: readonly string[];
  readonly storagePath?: string;
}

export interface FailedCliParse {
  readonly ok: false;
  readonly commandName: CliCommandName;
  readonly issueCode: CliFailureIssueCode;
  readonly message: string;
  readonly rawArguments: readonly string[];
  readonly unknownArguments: readonly string[];
}

export type CliParseResult = ParsedCliCommand | FailedCliParse;

interface FailedCliParseInput {
  readonly commandName: CliCommandName;
  readonly issueCode: CliFailureIssueCode;
  readonly message: string;
  readonly rawArguments: readonly string[];
  readonly unknownArguments: readonly string[];
}

const GLOBAL_FLAGS = {
  help: "--help",
  version: "--version",
} as const;

const AVAILABLE_COMMANDS = ["help", "init", "inspect", "version"] as const;

export function parseCliArguments(argv: readonly string[]): CliParseResult {
  const rawArguments = Object.freeze([...argv]);
  const [firstArgument, ...remainingArguments] = rawArguments;

  if (firstArgument === undefined) {
    return parsedCommand("help", "default", rawArguments);
  }

  if (firstArgument === GLOBAL_FLAGS.help) {
    return parseGlobalFlag("help", remainingArguments, rawArguments);
  }

  if (firstArgument === GLOBAL_FLAGS.version) {
    return parseGlobalFlag("version", remainingArguments, rawArguments);
  }

  if (firstArgument.startsWith("-")) {
    return failedParse({
      commandName: "unknown",
      issueCode: "cli.argument.unknown",
      message: `Unknown global flag: ${firstArgument}`,
      rawArguments,
      unknownArguments: rawArguments,
    });
  }

  if (isAvailableCommand(firstArgument)) {
    if (firstArgument === "init" || firstArgument === "inspect") {
      return parseStoragePathCommand(
        firstArgument,
        remainingArguments,
        rawArguments,
      );
    }

    if (remainingArguments.length === 0) {
      return parsedCommand(firstArgument, "command", rawArguments);
    }

    return failedParse({
      commandName: firstArgument,
      issueCode: "cli.argument.unexpected",
      message: `Unexpected argument for ${firstArgument}: ${remainingArguments[0]}`,
      rawArguments,
      unknownArguments: remainingArguments,
    });
  }

  return failedParse({
    commandName: "unknown",
    issueCode: "cli.command.unknown",
    message: `Unknown command: ${firstArgument}`,
    rawArguments,
    unknownArguments: rawArguments,
  });
}

export async function runCli(argv: readonly string[]): Promise<CliResult> {
  return routeCliCommand(parseCliArguments(argv));
}

export async function routeCliCommand(
  parsed: CliParseResult,
): Promise<CliResult> {
  if (!parsed.ok) {
    return cliFailure({
      commandName: parsed.commandName,
      issueCode: parsed.issueCode,
      stderr: [
        parsed.message,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: parsed.unknownArguments,
    });
  }

  switch (parsed.commandName) {
    case "help":
      return createHelpResult();
    case "init":
      return createInitResult(
        parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath },
      );
    case "inspect":
      return createInspectResult(
        parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath },
      );
    case "version":
      return createVersionResult();
  }
}

function parseStoragePathCommand(
  commandName: "init" | "inspect",
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [storagePath, unexpectedArgument] = remainingArguments;

  if (storagePath?.startsWith("-") === true) {
    return failedParse({
      commandName,
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for ${commandName}: ${storagePath}. ` +
        `Use \`cmdry ${commandName} <storage-path>\`.`,
      rawArguments,
      unknownArguments: remainingArguments,
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName,
      issueCode: "cli.argument.unexpected",
      message: `Unexpected argument for ${commandName}: ${unexpectedArgument}`,
      rawArguments,
      unknownArguments: remainingArguments.slice(1),
    });
  }

  return parsedCommand(commandName, "command", rawArguments, storagePath);
}

function parseGlobalFlag(
  commandName: ParsedCliCommandName,
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  if (remainingArguments.length === 0) {
    return parsedCommand(commandName, "global-flag", rawArguments);
  }

  return failedParse({
    commandName,
    issueCode: "cli.argument.unexpected",
    message: `Unexpected argument after ${rawArguments[0]}: ${remainingArguments[0]}`,
    rawArguments,
    unknownArguments: remainingArguments,
  });
}

function parsedCommand(
  commandName: ParsedCliCommandName,
  source: ParsedCliCommandSource,
  rawArguments: readonly string[],
  storagePath?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName,
    source,
    rawArguments: Object.freeze([...rawArguments]),
    ...(storagePath === undefined ? {} : { storagePath }),
  });
}

function failedParse(input: FailedCliParseInput): FailedCliParse {
  return Object.freeze({
    ok: false,
    commandName: input.commandName,
    issueCode: input.issueCode,
    message: input.message,
    rawArguments: Object.freeze([...input.rawArguments]),
    unknownArguments: Object.freeze([...input.unknownArguments]),
  });
}

function isAvailableCommand(
  value: string,
): value is ParsedCliCommandName {
  return (AVAILABLE_COMMANDS as readonly string[]).includes(value);
}
