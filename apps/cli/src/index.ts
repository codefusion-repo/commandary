import { commandaryCoreBootstrapMarker } from "@commandary/core";

export {
  parseCliArguments,
  routeCliCommand,
  runCli,
} from "./cli.ts";
export type {
  CliParseResult,
  FailedCliParse,
  ParsedCliCommand,
  ParsedCliCommandName,
  ParsedCliCommandSource,
} from "./cli.ts";

export { HELP_LINES, createHelpResult } from "./commands/help.ts";
export {
  CLI_VERSION,
  VERSION_OUTPUT,
  createVersionResult,
} from "./commands/version.ts";

export {
  applyCliResultExitCode,
  writeCliResult,
} from "./output/process.ts";
export type {
  CliExitCodeTarget,
  CliOutputStreams,
  CliWritable,
} from "./output/process.ts";

export { cliFailure, cliSuccess } from "./output/result.ts";
export type {
  CliCommandName,
  CliFailureIssueCode,
  CliFailureResult,
  CliIssueCode,
  CliResult,
  CliSuccessIssueCode,
  CliSuccessResult,
} from "./output/result.ts";

export {
  createCliStorageContext,
  createEmptyCliCommandLibrarySnapshot,
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "./storage/index.ts";
export type {
  CliStorageContext,
  CliStorageContextInput,
  CreateEmptyCliCommandLibrarySnapshotInput,
  LoadCliCommandLibraryInput,
  SaveCliCommandLibraryInput,
} from "./storage/index.ts";

export function getCliBootstrapCoreMarker(): string {
  return commandaryCoreBootstrapMarker;
}
