import { createAddResult } from "./commands/add.ts";
import { createDeleteResult } from "./commands/delete.ts";
import { createEditResult } from "./commands/edit.ts";
import { createCommandResult } from "./commands/command.ts";
import { createEnvironmentResult } from "./commands/environment.ts";
import { createHelpResult } from "./commands/help.ts";
import { createInitResult } from "./commands/init.ts";
import { createInspectResult } from "./commands/inspect.ts";
import { createListResult } from "./commands/list.ts";
import { createPackResult } from "./commands/pack.ts";
import { createPreviewResult } from "./commands/preview.ts";
import { createSearchResult } from "./commands/search.ts";
import { createShowResult } from "./commands/show.ts";
import { createTagResult } from "./commands/tag.ts";
import { createVersionResult } from "./commands/version.ts";
import { createWorkspaceResult } from "./commands/workspace.ts";
import type { GuidedCommandDefinitions } from "./commands/guided-definitions.ts";
import type { PreviewPlanningContext } from "./commands/preview.ts";
import type {
  CliCommandName,
  CliFailureIssueCode,
  CliResult,
} from "./output/result.ts";
import { cliFailure } from "./output/result.ts";

export type ParsedCliCommandName =
  | "add"
  | "delete"
  | "edit"
  | "command"
  | "environment"
  | "help"
  | "init"
  | "inspect"
  | "list"
  | "pack"
  | "preview"
  | "search"
  | "show"
  | "tag"
  | "version"
  | "workspace";
export type ParsedCliCommandSource = "command" | "default" | "global-flag";

export interface ParsedCliCommand {
  readonly ok: true;
  readonly commandName: ParsedCliCommandName;
  readonly source: ParsedCliCommandSource;
  readonly rawArguments: readonly string[];
  readonly storagePath?: string;
  readonly commandId?: string;
  readonly title?: string;
  readonly commandTemplate?: string;
  readonly environmentSubcommand?: string;
  readonly environmentId?: string;
  readonly environmentName?: string;
  readonly environmentSourceSubcommand?: string;
  readonly environmentSourceId?: string;
  readonly environmentSourceKind?: string;
  readonly environmentSourceLabel?: string;
  readonly query?: string;
  readonly listFilterSubcommand?: string;
  readonly searchFilterSubcommand?: string;
  readonly packSubcommand?: string;
  readonly packPath?: string;
  readonly tagSubcommand?: string;
  readonly tagId?: string;
  readonly tagLabel?: string;
  readonly commandWorkspaceSubcommand?: string;
  readonly commandTagsSubcommand?: string;
  readonly commandEnvironmentSubcommand?: string;
  readonly commandEnvironmentSourceSubcommand?: string;
  readonly commandCommandId?: string;
  readonly commandWorkspaceId?: string;
  readonly commandTagIds?: readonly string[];
  readonly commandEnvironmentId?: string;
  readonly commandEnvironmentSourceId?: string;
  readonly workspaceSubcommand?: string;
  readonly workspaceId?: string;
  readonly workspaceName?: string;
}

export interface CliRouteContext {
  readonly guidedDefinitions?: GuidedCommandDefinitions;
  readonly previewPlanning?: PreviewPlanningContext;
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

const AVAILABLE_COMMANDS = [
  "add",
  "delete",
  "edit",
  "command",
  "environment",
  "help",
  "init",
  "inspect",
  "list",
  "pack",
  "preview",
  "search",
  "show",
  "tag",
  "version",
  "workspace",
] as const;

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
    if (firstArgument === "add") {
      return parseAddCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "delete") {
      return parseDeleteCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "edit") {
      return parseEditCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "environment") {
      return parseEnvironmentCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "command") {
      return parseCommandMetadataCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "pack") {
      return parsePackCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "preview") {
      return parsePreviewCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "tag") {
      return parseTagCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "workspace") {
      return parseWorkspaceCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "show") {
      return parseShowCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "search") {
      return parseSearchCommand(remainingArguments, rawArguments);
    }

    if (firstArgument === "list") {
      return parseListCommand(remainingArguments, rawArguments);
    }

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

export async function runCli(
  argv: readonly string[],
  context: CliRouteContext = {},
): Promise<CliResult> {
  return routeCliCommand(parseCliArguments(argv), context);
}

export async function routeCliCommand(
  parsed: CliParseResult,
  context: CliRouteContext = {},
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
    case "add":
      return createAddResult({
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.commandId === undefined
          ? {}
          : { commandId: parsed.commandId }),
        ...(parsed.title === undefined ? {} : { title: parsed.title }),
        ...(parsed.commandTemplate === undefined
          ? {}
          : { commandTemplate: parsed.commandTemplate }),
        ...(context.guidedDefinitions === undefined
          ? {}
          : { guidedDefinitions: context.guidedDefinitions }),
      });
    case "delete":
      return createDeleteResult({
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.commandId === undefined
          ? {}
          : { commandId: parsed.commandId }),
      });
    case "edit":
      return createEditResult({
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.commandId === undefined
          ? {}
          : { commandId: parsed.commandId }),
        ...(parsed.title === undefined ? {} : { title: parsed.title }),
        ...(parsed.commandTemplate === undefined
          ? {}
          : { commandTemplate: parsed.commandTemplate }),
        ...(context.guidedDefinitions === undefined
          ? {}
          : { guidedDefinitions: context.guidedDefinitions }),
      });
    case "environment":
      return createEnvironmentResult({
        ...(parsed.environmentSubcommand === undefined
          ? {}
          : { subcommand: parsed.environmentSubcommand }),
        ...(parsed.environmentSourceSubcommand === undefined
          ? {}
          : { sourceSubcommand: parsed.environmentSourceSubcommand }),
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.environmentId === undefined
          ? {}
          : { environmentId: parsed.environmentId }),
        ...(parsed.environmentName === undefined
          ? {}
          : { name: parsed.environmentName }),
        ...(parsed.environmentSourceId === undefined
          ? {}
          : { sourceId: parsed.environmentSourceId }),
        ...(parsed.environmentSourceKind === undefined
          ? {}
          : { sourceKind: parsed.environmentSourceKind }),
        ...(parsed.environmentSourceLabel === undefined
          ? {}
          : { sourceLabel: parsed.environmentSourceLabel }),
      });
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
    case "list":
      return createListResult({
        ...(parsed.listFilterSubcommand === undefined
          ? {}
          : { filterSubcommand: parsed.listFilterSubcommand }),
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.workspaceId === undefined
          ? {}
          : { workspaceId: parsed.workspaceId }),
        ...(parsed.tagId === undefined ? {} : { tagId: parsed.tagId }),
        ...(parsed.environmentId === undefined
          ? {}
          : { environmentId: parsed.environmentId }),
      });
    case "pack":
      return createPackResult({
        ...(parsed.packSubcommand === undefined
          ? {}
          : { subcommand: parsed.packSubcommand }),
        ...(parsed.packPath === undefined ? {} : { packPath: parsed.packPath }),
      });
    case "preview":
      return createPreviewResult({
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.commandId === undefined
          ? {}
          : { commandId: parsed.commandId }),
        ...(context.previewPlanning === undefined
          ? {}
          : { planningContext: context.previewPlanning }),
      });
    case "search":
      return createSearchResult({
        ...(parsed.searchFilterSubcommand === undefined
          ? {}
          : { filterSubcommand: parsed.searchFilterSubcommand }),
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.workspaceId === undefined
          ? {}
          : { workspaceId: parsed.workspaceId }),
        ...(parsed.tagId === undefined ? {} : { tagId: parsed.tagId }),
        ...(parsed.environmentId === undefined
          ? {}
          : { environmentId: parsed.environmentId }),
        ...(parsed.query === undefined ? {} : { query: parsed.query }),
      });
    case "show":
      return createShowResult({
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.commandId === undefined
          ? {}
          : { commandId: parsed.commandId }),
      });
    case "tag":
      return createTagResult({
        ...(parsed.tagSubcommand === undefined
          ? {}
          : { subcommand: parsed.tagSubcommand }),
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.tagId === undefined ? {} : { tagId: parsed.tagId }),
        ...(parsed.tagLabel === undefined ? {} : { label: parsed.tagLabel }),
      });
    case "command":
      return createCommandResult({
        ...(parsed.commandWorkspaceSubcommand === undefined
          ? {}
          : { workspaceSubcommand: parsed.commandWorkspaceSubcommand }),
        ...(parsed.commandTagsSubcommand === undefined
          ? {}
          : { tagsSubcommand: parsed.commandTagsSubcommand }),
        ...(parsed.commandEnvironmentSubcommand === undefined
          ? {}
          : { environmentSubcommand: parsed.commandEnvironmentSubcommand }),
        ...(parsed.commandEnvironmentSourceSubcommand === undefined
          ? {}
          : {
              environmentSourceSubcommand:
                parsed.commandEnvironmentSourceSubcommand,
            }),
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.commandCommandId === undefined
          ? {}
          : { commandId: parsed.commandCommandId }),
        ...(parsed.commandWorkspaceId === undefined
          ? {}
          : { workspaceId: parsed.commandWorkspaceId }),
        ...(parsed.commandTagIds === undefined
          ? {}
          : { tagIds: parsed.commandTagIds }),
        ...(parsed.commandEnvironmentId === undefined
          ? {}
          : { environmentId: parsed.commandEnvironmentId }),
        ...(parsed.commandEnvironmentSourceId === undefined
          ? {}
          : { environmentSourceId: parsed.commandEnvironmentSourceId }),
      });
    case "version":
      return createVersionResult();
    case "workspace":
      return createWorkspaceResult({
        ...(parsed.workspaceSubcommand === undefined
          ? {}
          : { subcommand: parsed.workspaceSubcommand }),
        ...(parsed.storagePath === undefined
          ? {}
          : { storagePath: parsed.storagePath }),
        ...(parsed.workspaceId === undefined
          ? {}
          : { workspaceId: parsed.workspaceId }),
        ...(parsed.workspaceName === undefined
          ? {}
          : { name: parsed.workspaceName }),
      });
  }
}

function parseEnvironmentCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    subcommand,
    storagePath,
    environmentId,
    environmentName,
    unexpectedArgument,
  ] = remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for environment: ${subcommand}. ` +
        "Use `cmdry environment <create|list|show|edit|delete> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === "list") {
    if (environmentId !== undefined) {
      return failedParse({
        commandName: "environment",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for environment list.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedEnvironmentCommand(rawArguments, subcommand, storagePath);
  }

  if (subcommand === "show" || subcommand === "delete") {
    if (environmentName !== undefined) {
      return failedParse({
        commandName: "environment",
        issueCode: "cli.argument.unexpected",
        message: `Unexpected extra argument for environment ${subcommand}.`,
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedEnvironmentCommand(
      rawArguments,
      subcommand,
      storagePath,
      environmentId,
    );
  }

  if (subcommand === "create" || subcommand === "edit") {
    if (unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "environment",
        issueCode: "cli.argument.unexpected",
        message: `Unexpected extra argument for environment ${subcommand}.`,
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedEnvironmentCommand(
      rawArguments,
      subcommand,
      storagePath,
      environmentId,
      environmentName,
    );
  }

  if (subcommand === "source") {
    return parseEnvironmentSourceCommand(remainingArguments, rawArguments);
  }

  return parsedEnvironmentCommand(
    rawArguments,
    subcommand,
    storagePath,
    environmentId,
    environmentName,
  );
}

function parseEnvironmentSourceCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    _subcommand,
    sourceSubcommand,
    storagePath,
    sourceId,
    sourceKind,
    sourceLabel,
    unexpectedArgument,
  ] = remainingArguments;

  if (sourceSubcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "environment",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for environment source: ${sourceSubcommand}. ` +
        "Use `cmdry environment source <create|list|show> ...`.",
      rawArguments,
      unknownArguments: [sourceSubcommand],
    });
  }

  if (sourceSubcommand === "list") {
    if (
      sourceId !== undefined ||
      sourceKind !== undefined ||
      sourceLabel !== undefined ||
      unexpectedArgument !== undefined
    ) {
      return failedParse({
        commandName: "environment",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for environment source list.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedEnvironmentCommand(
      rawArguments,
      "source",
      storagePath,
      undefined,
      undefined,
      "list",
      undefined,
      undefined,
      undefined,
    );
  }

  if (sourceSubcommand === "show") {
    if (
      sourceKind !== undefined ||
      sourceLabel !== undefined ||
      unexpectedArgument !== undefined
    ) {
      return failedParse({
        commandName: "environment",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for environment source show.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedEnvironmentCommand(
      rawArguments,
      "source",
      storagePath,
      sourceId,
      undefined,
      "show",
      sourceId,
      undefined,
      undefined,
    );
  }

  if (sourceSubcommand === "create") {
    if (unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "environment",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for environment source create.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedEnvironmentCommand(
      rawArguments,
      "source",
      storagePath,
      sourceId,
      sourceKind,
      "create",
      sourceId,
      sourceKind,
      sourceLabel,
    );
  }

  if (sourceSubcommand === undefined) {
    return parsedEnvironmentCommand(rawArguments, "source");
  }

  return parsedEnvironmentCommand(
    rawArguments,
    "source",
    storagePath,
    sourceId,
    sourceKind,
    sourceSubcommand,
    sourceId,
    sourceKind,
    sourceLabel,
  );
}

function parseTagCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    subcommand,
    storagePath,
    tagId,
    tagLabel,
    unexpectedArgument,
  ] = remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "tag",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for tag: ${subcommand}. ` +
        "Use `cmdry tag <create|list|show|edit|delete> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === "list") {
    if (tagId !== undefined) {
      return failedParse({
        commandName: "tag",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for tag list.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedTagCommand(rawArguments, subcommand, storagePath);
  }

  if (subcommand === "show" || subcommand === "delete") {
    if (tagLabel !== undefined) {
      return failedParse({
        commandName: "tag",
        issueCode: "cli.argument.unexpected",
        message: `Unexpected extra argument for tag ${subcommand}.`,
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedTagCommand(
      rawArguments,
      subcommand,
      storagePath,
      tagId,
    );
  }

  if (subcommand === "create" || subcommand === "edit") {
    if (unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "tag",
        issueCode: "cli.argument.unexpected",
        message: `Unexpected extra argument for tag ${subcommand}.`,
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedTagCommand(
      rawArguments,
      subcommand,
      storagePath,
      tagId,
      tagLabel,
    );
  }

  return parsedTagCommand(
    rawArguments,
    subcommand,
    storagePath,
    tagId,
    tagLabel,
  );
}

function parseWorkspaceCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    subcommand,
    storagePath,
    workspaceId,
    workspaceName,
    unexpectedArgument,
  ] = remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "workspace",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for workspace: ${subcommand}. ` +
        "Use `cmdry workspace <create|list|show|edit|delete> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === "list") {
    if (workspaceId !== undefined) {
      return failedParse({
        commandName: "workspace",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for workspace list.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedWorkspaceCommand(rawArguments, subcommand, storagePath);
  }

  if (subcommand === "show" || subcommand === "delete") {
    if (workspaceName !== undefined) {
      return failedParse({
        commandName: "workspace",
        issueCode: "cli.argument.unexpected",
        message: `Unexpected extra argument for workspace ${subcommand}.`,
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedWorkspaceCommand(
      rawArguments,
      subcommand,
      storagePath,
      workspaceId,
    );
  }

  if (subcommand === "create" || subcommand === "edit") {
    if (unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "workspace",
        issueCode: "cli.argument.unexpected",
        message: `Unexpected extra argument for workspace ${subcommand}.`,
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedWorkspaceCommand(
      rawArguments,
      subcommand,
      storagePath,
      workspaceId,
      workspaceName,
    );
  }

  return parsedWorkspaceCommand(
    rawArguments,
    subcommand,
    storagePath,
    workspaceId,
    workspaceName,
  );
}

function parseCommandMetadataCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [subcommand] = remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for command: ${subcommand}. ` +
        "Use `cmdry command <workspace|tags|environment|environment-source> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === undefined) {
    return parsedCommand("command", "command", rawArguments);
  }

  if (subcommand === "workspace") {
    return parseCommandMetadataWorkspaceCommand(remainingArguments, rawArguments);
  }

  if (subcommand === "tags") {
    return parseCommandMetadataTagsCommand(remainingArguments, rawArguments);
  }

  if (subcommand === "environment") {
    return parseCommandMetadataEnvironmentCommand(
      remainingArguments,
      rawArguments,
    );
  }

  if (subcommand === "environment-source") {
    return parseCommandMetadataEnvironmentSourceCommand(
      remainingArguments,
      rawArguments,
    );
  }

  return parsedCommandMetadataWorkspaceCommand(rawArguments, subcommand);
}

function parseCommandMetadataWorkspaceCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [_, subcommand, storagePath, commandId, workspaceId, unexpectedArgument] =
    remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for command workspace: ${subcommand}. ` +
        "Use `cmdry command workspace <set|clear> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === undefined) {
    return parsedCommandMetadataWorkspaceCommand(rawArguments);
  }

  if (subcommand === "set") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command workspace set: ${storagePath}. ` +
          "Use `cmdry command workspace <set|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command workspace set command id: ${commandId}. ` +
          "Use `cmdry command workspace <set|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    if (workspaceId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command workspace set workspace id: ${workspaceId}. ` +
          "Use `cmdry command workspace set <storage-path> <command-id> <workspace-id>`.",
        rawArguments,
        unknownArguments: [workspaceId],
      });
    }

    if (unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for command workspace set.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedCommandMetadataWorkspaceCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
      workspaceId,
    );
  }

  if (subcommand === "clear") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command workspace clear: ${storagePath}. ` +
          "Use `cmdry command workspace <set|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command workspace clear command id: ${commandId}. ` +
          "Use `cmdry command workspace <set|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    if (workspaceId !== undefined || unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for command workspace clear.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedCommandMetadataWorkspaceCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
    );
  }

  return parsedCommandMetadataWorkspaceCommand(
    rawArguments,
    subcommand,
    storagePath,
    commandId,
    workspaceId,
  );
}

function parseCommandMetadataTagsCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [_, subcommand, storagePath, commandId, ...tagIds] =
    remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for command tags: ${subcommand}. ` +
        "Use `cmdry command tags <set|add|remove|clear> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === undefined) {
    return parsedCommandMetadataTagsCommand(rawArguments);
  }

  if (subcommand === "set" || subcommand === "add" || subcommand === "remove") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command tags ${subcommand}: ${storagePath}. ` +
          "Use `cmdry command tags <set|add|remove|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command tags ${subcommand} command id: ${commandId}. ` +
          "Use `cmdry command tags <set|add|remove|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    const flagTagId = tagIds.find((tagId) => tagId.trim().startsWith("-"));
    if (flagTagId !== undefined) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command tags ${subcommand} tag ids: ${flagTagId}. ` +
          `Use \`cmdry command tags ${subcommand} <storage-path> <command-id> <tag-id>...\`.`,
        rawArguments,
        unknownArguments: [flagTagId],
      });
    }

    return parsedCommandMetadataTagsCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
      tagIds,
    );
  }

  if (subcommand === "clear") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command tags clear: ${storagePath}. ` +
          "Use `cmdry command tags <set|add|remove|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command tags clear command id: ${commandId}. ` +
          "Use `cmdry command tags <set|add|remove|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    if (tagIds.length > 0) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for command tags clear.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedCommandMetadataTagsCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
    );
  }

  return parsedCommandMetadataTagsCommand(
    rawArguments,
    subcommand,
    storagePath,
    commandId,
    tagIds,
  );
}

function parseCommandMetadataEnvironmentCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    _,
    subcommand,
    storagePath,
    commandId,
    environmentId,
    unexpectedArgument,
  ] = remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for command environment: ${subcommand}. ` +
        "Use `cmdry command environment <set|clear> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === undefined) {
    return parsedCommandMetadataEnvironmentCommand(rawArguments);
  }

  if (subcommand === "set") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment set: ${storagePath}. ` +
          "Use `cmdry command environment <set|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment set command id: ${commandId}. ` +
          "Use `cmdry command environment <set|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    if (environmentId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment set environment id: ${environmentId}. ` +
          "Use `cmdry command environment set <storage-path> <command-id> <environment-id>`.",
        rawArguments,
        unknownArguments: [environmentId],
      });
    }

    if (unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for command environment set.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedCommandMetadataEnvironmentCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
      environmentId,
    );
  }

  if (subcommand === "clear") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment clear: ${storagePath}. ` +
          "Use `cmdry command environment <set|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment clear command id: ${commandId}. ` +
          "Use `cmdry command environment <set|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    if (environmentId !== undefined || unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for command environment clear.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedCommandMetadataEnvironmentCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
    );
  }

  return parsedCommandMetadataEnvironmentCommand(
    rawArguments,
    subcommand,
    storagePath,
    commandId,
    environmentId,
  );
}

function parseCommandMetadataEnvironmentSourceCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    _,
    subcommand,
    storagePath,
    commandId,
    sourceId,
    unexpectedArgument,
  ] = remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for command environment-source: ${subcommand}. ` +
        "Use `cmdry command environment-source <set|clear> ...`.",
      rawArguments,
      unknownArguments: [subcommand],
    });
  }

  if (subcommand === undefined) {
    return parsedCommandMetadataEnvironmentSourceCommand(rawArguments);
  }

  if (subcommand === "set") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment-source set: ${storagePath}. ` +
          "Use `cmdry command environment-source <set|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment-source set command id: ${commandId}. ` +
          "Use `cmdry command environment-source <set|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    if (sourceId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment-source set source id: ${sourceId}. ` +
          "Use `cmdry command environment-source set <storage-path> <command-id> <source-id>`.",
        rawArguments,
        unknownArguments: [sourceId],
      });
    }

    if (unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for command environment-source set.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedCommandMetadataEnvironmentSourceCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
      sourceId,
    );
  }

  if (subcommand === "clear") {
    if (storagePath?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment-source clear: ${storagePath}. ` +
          "Use `cmdry command environment-source <set|clear> ...`.",
        rawArguments,
        unknownArguments: [storagePath],
      });
    }

    if (commandId?.trim().startsWith("-") === true) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        message:
          `Flags are not supported for command environment-source clear command id: ${commandId}. ` +
          "Use `cmdry command environment-source <set|clear> ...`.",
        rawArguments,
        unknownArguments: [commandId],
      });
    }

    if (sourceId !== undefined || unexpectedArgument !== undefined) {
      return failedParse({
        commandName: "command",
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for command environment-source clear.",
        rawArguments,
        unknownArguments: [],
      });
    }

    return parsedCommandMetadataEnvironmentSourceCommand(
      rawArguments,
      subcommand,
      storagePath,
      commandId,
    );
  }

  return parsedCommandMetadataEnvironmentSourceCommand(
    rawArguments,
    subcommand,
    storagePath,
    commandId,
    sourceId,
  );
}

function parsedCommandMetadataWorkspaceCommand(
  rawArguments: readonly string[],
  commandWorkspaceSubcommand?: string,
  storagePath?: string,
  commandCommandId?: string,
  commandWorkspaceId?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "command",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(commandWorkspaceSubcommand === undefined
      ? {}
      : { commandWorkspaceSubcommand }),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(commandCommandId === undefined ? {} : { commandCommandId }),
    ...(commandWorkspaceId === undefined ? {} : { commandWorkspaceId }),
  });
}

function parsedCommandMetadataTagsCommand(
  rawArguments: readonly string[],
  commandTagsSubcommand?: string,
  storagePath?: string,
  commandCommandId?: string,
  commandTagIds?: readonly string[],
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "command",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(commandTagsSubcommand === undefined ? {} : { commandTagsSubcommand }),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(commandCommandId === undefined ? {} : { commandCommandId }),
    ...(commandTagIds === undefined
      ? {}
      : { commandTagIds: Object.freeze([...commandTagIds]) }),
  });
}

function parsedCommandMetadataEnvironmentCommand(
  rawArguments: readonly string[],
  commandEnvironmentSubcommand?: string,
  storagePath?: string,
  commandCommandId?: string,
  commandEnvironmentId?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "command",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(commandEnvironmentSubcommand === undefined
      ? {}
      : { commandEnvironmentSubcommand }),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(commandCommandId === undefined ? {} : { commandCommandId }),
    ...(commandEnvironmentId === undefined
      ? {}
      : { commandEnvironmentId }),
  });
}

function parsedCommandMetadataEnvironmentSourceCommand(
  rawArguments: readonly string[],
  commandEnvironmentSourceSubcommand?: string,
  storagePath?: string,
  commandCommandId?: string,
  commandEnvironmentSourceId?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "command",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(commandEnvironmentSourceSubcommand === undefined
      ? {}
      : { commandEnvironmentSourceSubcommand }),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(commandCommandId === undefined ? {} : { commandCommandId }),
    ...(commandEnvironmentSourceId === undefined
      ? {}
      : { commandEnvironmentSourceId }),
  });
}

function parsePackCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [subcommand, packPath, unexpectedArgument] = remainingArguments;

  if (subcommand?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "pack",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for pack: ${subcommand}. ` +
        "Use `cmdry pack inspect <pack-json-path>`.",
      rawArguments,
      unknownArguments: remainingArguments,
    });
  }

  if (subcommand !== "inspect") {
    return parsedPackCommand(rawArguments, subcommand, packPath);
  }

  if (packPath?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "pack",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for pack inspect: ${packPath}. ` +
        "Use `cmdry pack inspect <pack-json-path>`.",
      rawArguments,
      unknownArguments: remainingArguments.slice(1),
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "pack",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected extra argument for pack inspect.",
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedPackCommand(rawArguments, subcommand, packPath);
}

function parseDeleteCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [storagePath, commandId, unexpectedArgument] = remainingArguments;

  if (storagePath?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "delete",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for delete: ${storagePath}. ` +
        "Use `cmdry delete <storage-path> <command-id>`.",
      rawArguments,
      unknownArguments: [storagePath],
    });
  }

  if (commandId?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "delete",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for delete command id: ${commandId}. ` +
        "Use `cmdry delete <storage-path> <command-id>`.",
      rawArguments,
      unknownArguments: [commandId],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "delete",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected extra argument for delete.",
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedCommand(
    "delete",
    "command",
    rawArguments,
    storagePath,
    commandId,
  );
}

function parseAddCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    storagePath,
    commandId,
    title,
    commandTemplate,
    unexpectedArgument,
  ] = remainingArguments;

  if (storagePath?.startsWith("-") === true) {
    return failedParse({
      commandName: "add",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for add: ${storagePath}. ` +
        "Use `cmdry add <storage-path> <command-id> <title> <command-template>`.",
      rawArguments,
      unknownArguments: [storagePath],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "add",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected extra argument for add.",
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedCommand(
    "add",
    "command",
    rawArguments,
    storagePath,
    commandId,
    title,
    commandTemplate,
  );
}

function parseEditCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    storagePath,
    commandId,
    title,
    commandTemplate,
    unexpectedArgument,
  ] = remainingArguments;

  if (storagePath?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "edit",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for edit: ${storagePath}. ` +
        "Use `cmdry edit <storage-path> <command-id> <title> <command-template>`.",
      rawArguments,
      unknownArguments: [storagePath],
    });
  }

  if (commandId?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "edit",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for edit command id: ${commandId}. ` +
        "Use `cmdry edit <storage-path> <command-id> <title> <command-template>`.",
      rawArguments,
      unknownArguments: [commandId],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "edit",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected extra argument for edit.",
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedCommand(
    "edit",
    "command",
    rawArguments,
    storagePath,
    commandId,
    title,
    commandTemplate,
  );
}

function parseSearchCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [filterSubcommand] = remainingArguments;

  if (isListSearchMetadataFilterSubcommand(filterSubcommand)) {
    return parseSearchMetadataFilterCommand(remainingArguments, rawArguments);
  }

  const [storagePath, query, unexpectedArgument] = remainingArguments;

  if (storagePath?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "search",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for search: ${storagePath}. ` +
        "Use `cmdry search <storage-path> <query>`.",
      rawArguments,
      unknownArguments: remainingArguments,
    });
  }

  if (query?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "search",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for search query: ${query}. ` +
        "Use `cmdry search <storage-path> <query>`.",
      rawArguments,
      unknownArguments: [query],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "search",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected extra argument for search.",
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedCommand(
    "search",
    "command",
    rawArguments,
    storagePath,
    undefined,
    undefined,
    undefined,
    query,
  );
}

function parseSearchMetadataFilterCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    filterSubcommand,
    storagePath,
    filterId,
    query,
    unexpectedArgument,
  ] = remainingArguments;
  const filterUsage = searchMetadataFilterUsage(filterSubcommand);
  const filterIdName = metadataFilterIdName(filterSubcommand);

  if (storagePath?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "search",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for search ${filterSubcommand}: ${storagePath}. ` +
        `Use \`${filterUsage}\`.`,
      rawArguments,
      unknownArguments: [storagePath],
    });
  }

  if (filterId?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "search",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for search ${filterSubcommand} ${filterIdName}: ${filterId}. ` +
        `Use \`${filterUsage}\`.`,
      rawArguments,
      unknownArguments: [filterId],
    });
  }

  if (query?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "search",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for search ${filterSubcommand} query: ${query}. ` +
        `Use \`${filterUsage}\`.`,
      rawArguments,
      unknownArguments: [query],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "search",
      issueCode: "cli.argument.unexpected",
      message: `Unexpected extra argument for search ${filterSubcommand}.`,
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedSearchCommand({
    rawArguments,
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(filterSubcommand === "workspace" && filterId !== undefined
      ? { workspaceId: filterId }
      : {}),
    ...(filterSubcommand === "tag" && filterId !== undefined
      ? { tagId: filterId }
      : {}),
    ...(filterSubcommand === "environment" && filterId !== undefined
      ? { environmentId: filterId }
      : {}),
    ...(query === undefined ? {} : { query }),
    ...(filterSubcommand === undefined ? {} : { filterSubcommand }),
  });
}

function parseShowCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [storagePath, commandId, unexpectedArgument] = remainingArguments;

  if (storagePath?.startsWith("-") === true) {
    return failedParse({
      commandName: "show",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for show: ${storagePath}. ` +
        "Use `cmdry show <storage-path> <command-id>`.",
      rawArguments,
      unknownArguments: remainingArguments,
    });
  }

  if (commandId?.startsWith("-") === true) {
    return failedParse({
      commandName: "show",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for show command id: ${commandId}. ` +
        "Use `cmdry show <storage-path> <command-id>`.",
      rawArguments,
      unknownArguments: [commandId],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "show",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected extra argument for show.",
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedCommand(
    "show",
    "command",
    rawArguments,
    storagePath,
    commandId,
  );
}

function parsePreviewCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [storagePath, commandId, unexpectedArgument] = remainingArguments;

  if (storagePath?.startsWith("-") === true) {
    return failedParse({
      commandName: "preview",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for preview: ${storagePath}. ` +
        "Use `cmdry preview <storage-path> <command-id>`.",
      rawArguments,
      unknownArguments: remainingArguments,
    });
  }

  if (commandId?.startsWith("-") === true) {
    return failedParse({
      commandName: "preview",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for preview command id: ${commandId}. ` +
        "Use `cmdry preview <storage-path> <command-id>`.",
      rawArguments,
      unknownArguments: [commandId],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "preview",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected extra argument for preview.",
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedCommand(
    "preview",
    "command",
    rawArguments,
    storagePath,
    commandId,
  );
}

function parseStoragePathCommand(
  commandName: "init" | "inspect" | "list",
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
    if (commandName === "list") {
      return failedParse({
        commandName,
        issueCode: "cli.argument.unexpected",
        message: "Unexpected extra argument for list.",
        rawArguments,
        unknownArguments: [],
      });
    }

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

function parseListCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [filterSubcommand] = remainingArguments;

  if (isListSearchMetadataFilterSubcommand(filterSubcommand)) {
    return parseListMetadataFilterCommand(remainingArguments, rawArguments);
  }

  return parseStoragePathCommand("list", remainingArguments, rawArguments);
}

function parseListMetadataFilterCommand(
  remainingArguments: readonly string[],
  rawArguments: readonly string[],
): CliParseResult {
  const [
    filterSubcommand,
    storagePath,
    filterId,
    unexpectedArgument,
  ] = remainingArguments;
  const filterUsage = listMetadataFilterUsage(filterSubcommand);
  const filterIdName = metadataFilterIdName(filterSubcommand);

  if (storagePath?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "list",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for list ${filterSubcommand}: ${storagePath}. ` +
        `Use \`${filterUsage}\`.`,
      rawArguments,
      unknownArguments: [storagePath],
    });
  }

  if (filterId?.trim().startsWith("-") === true) {
    return failedParse({
      commandName: "list",
      issueCode: "cli.argument.unknown",
      message:
        `Flags are not supported for list ${filterSubcommand} ${filterIdName}: ${filterId}. ` +
        `Use \`${filterUsage}\`.`,
      rawArguments,
      unknownArguments: [filterId],
    });
  }

  if (unexpectedArgument !== undefined) {
    return failedParse({
      commandName: "list",
      issueCode: "cli.argument.unexpected",
      message: `Unexpected extra argument for list ${filterSubcommand}.`,
      rawArguments,
      unknownArguments: [],
    });
  }

  return parsedListCommand({
    rawArguments,
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(filterSubcommand === "workspace" && filterId !== undefined
      ? { workspaceId: filterId }
      : {}),
    ...(filterSubcommand === "tag" && filterId !== undefined
      ? { tagId: filterId }
      : {}),
    ...(filterSubcommand === "environment" && filterId !== undefined
      ? { environmentId: filterId }
      : {}),
    ...(filterSubcommand === undefined ? {} : { filterSubcommand }),
  });
}

function isListSearchMetadataFilterSubcommand(
  value: string | undefined,
): value is "workspace" | "tag" | "environment" {
  return value === "workspace" || value === "tag" || value === "environment";
}

function metadataFilterIdName(filterSubcommand: string | undefined): string {
  return filterSubcommand === "tag"
    ? "tag id"
    : filterSubcommand === "environment"
      ? "environment id"
      : "workspace id";
}

function listMetadataFilterUsage(filterSubcommand: string | undefined): string {
  if (filterSubcommand === "environment") {
    return "cmdry list environment <storage-path> <environment-id>";
  }

  return filterSubcommand === "tag"
    ? "cmdry list tag <storage-path> <tag-id>"
    : "cmdry list workspace <storage-path> <workspace-id>";
}

function searchMetadataFilterUsage(
  filterSubcommand: string | undefined,
): string {
  if (filterSubcommand === "environment") {
    return "cmdry search environment <storage-path> <environment-id> <query>";
  }

  return filterSubcommand === "tag"
    ? "cmdry search tag <storage-path> <tag-id> <query>"
    : "cmdry search workspace <storage-path> <workspace-id> <query>";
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
  commandId?: string,
  title?: string,
  commandTemplate?: string,
  query?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName,
    source,
    rawArguments: Object.freeze([...rawArguments]),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(commandId === undefined ? {} : { commandId }),
    ...(title === undefined ? {} : { title }),
    ...(commandTemplate === undefined ? {} : { commandTemplate }),
    ...(query === undefined ? {} : { query }),
  });
}

function parsedListCommand(input: {
  readonly rawArguments: readonly string[];
  readonly storagePath?: string;
  readonly workspaceId?: string;
  readonly tagId?: string;
  readonly environmentId?: string;
  readonly filterSubcommand?: string;
}): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "list",
    source: "command",
    rawArguments: Object.freeze([...input.rawArguments]),
    ...(input.storagePath === undefined ? {} : { storagePath: input.storagePath }),
    ...(input.workspaceId === undefined ? {} : { workspaceId: input.workspaceId }),
    ...(input.tagId === undefined ? {} : { tagId: input.tagId }),
    ...(input.environmentId === undefined
      ? {}
      : { environmentId: input.environmentId }),
    ...(input.filterSubcommand === undefined
      ? {}
      : { listFilterSubcommand: input.filterSubcommand }),
  });
}

function parsedSearchCommand(input: {
  readonly rawArguments: readonly string[];
  readonly storagePath?: string;
  readonly workspaceId?: string;
  readonly tagId?: string;
  readonly environmentId?: string;
  readonly query?: string;
  readonly filterSubcommand?: string;
}): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "search",
    source: "command",
    rawArguments: Object.freeze([...input.rawArguments]),
    ...(input.storagePath === undefined ? {} : { storagePath: input.storagePath }),
    ...(input.workspaceId === undefined ? {} : { workspaceId: input.workspaceId }),
    ...(input.tagId === undefined ? {} : { tagId: input.tagId }),
    ...(input.environmentId === undefined
      ? {}
      : { environmentId: input.environmentId }),
    ...(input.query === undefined ? {} : { query: input.query }),
    ...(input.filterSubcommand === undefined
      ? {}
      : { searchFilterSubcommand: input.filterSubcommand }),
  });
}

function parsedPackCommand(
  rawArguments: readonly string[],
  packSubcommand?: string,
  packPath?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "pack",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(packSubcommand === undefined ? {} : { packSubcommand }),
    ...(packPath === undefined ? {} : { packPath }),
  });
}

function parsedEnvironmentCommand(
  rawArguments: readonly string[],
  environmentSubcommand?: string,
  storagePath?: string,
  environmentId?: string,
  environmentName?: string,
  environmentSourceSubcommand?: string,
  environmentSourceId?: string,
  environmentSourceKind?: string,
  environmentSourceLabel?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "environment",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(environmentSubcommand === undefined ? {} : { environmentSubcommand }),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(environmentId === undefined ? {} : { environmentId }),
    ...(environmentName === undefined ? {} : { environmentName }),
    ...(environmentSourceSubcommand === undefined
      ? {}
      : { environmentSourceSubcommand }),
    ...(environmentSourceId === undefined
      ? {}
      : { environmentSourceId }),
    ...(environmentSourceKind === undefined
      ? {}
      : { environmentSourceKind }),
    ...(environmentSourceLabel === undefined
      ? {}
      : { environmentSourceLabel }),
  });
}

function parsedTagCommand(
  rawArguments: readonly string[],
  tagSubcommand?: string,
  storagePath?: string,
  tagId?: string,
  tagLabel?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "tag",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(tagSubcommand === undefined ? {} : { tagSubcommand }),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(tagId === undefined ? {} : { tagId }),
    ...(tagLabel === undefined ? {} : { tagLabel }),
  });
}

function parsedWorkspaceCommand(
  rawArguments: readonly string[],
  workspaceSubcommand?: string,
  storagePath?: string,
  workspaceId?: string,
  workspaceName?: string,
): ParsedCliCommand {
  return Object.freeze({
    ok: true,
    commandName: "workspace",
    source: "command",
    rawArguments: Object.freeze([...rawArguments]),
    ...(workspaceSubcommand === undefined ? {} : { workspaceSubcommand }),
    ...(storagePath === undefined ? {} : { storagePath }),
    ...(workspaceId === undefined ? {} : { workspaceId }),
    ...(workspaceName === undefined ? {} : { workspaceName }),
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
