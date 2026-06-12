import { commandaryCoreBootstrapMarker } from "@commandary/core";

export {
  parseCliArguments,
  routeCliCommand,
  runCli,
} from "./cli.ts";
export type {
  CliParseResult,
  CliRouteContext,
  FailedCliParse,
  ParsedCliCommand,
  ParsedCliCommandName,
  ParsedCliCommandSource,
} from "./cli.ts";

export {
  ADD_USAGE_OUTPUT,
  createAddResult,
} from "./commands/add.ts";
export type { CreateAddResultInput } from "./commands/add.ts";
export type { GuidedCommandDefinitions } from "./commands/guided-definitions.ts";
export {
  DELETE_USAGE_OUTPUT,
  createDeleteResult,
} from "./commands/delete.ts";
export type { CreateDeleteResultInput } from "./commands/delete.ts";
export {
  EDIT_USAGE_OUTPUT,
  createEditResult,
} from "./commands/edit.ts";
export type { CreateEditResultInput } from "./commands/edit.ts";
export {
  COMMAND_USAGE_OUTPUT,
  COMMAND_WORKSPACE_USAGE_OUTPUT,
  COMMAND_WORKSPACE_SET_USAGE_OUTPUT,
  COMMAND_WORKSPACE_CLEAR_USAGE_OUTPUT,
  COMMAND_TAGS_USAGE_OUTPUT,
  COMMAND_TAGS_SET_USAGE_OUTPUT,
  COMMAND_TAGS_ADD_USAGE_OUTPUT,
  COMMAND_TAGS_REMOVE_USAGE_OUTPUT,
  COMMAND_TAGS_CLEAR_USAGE_OUTPUT,
  COMMAND_ENVIRONMENT_USAGE_OUTPUT,
  COMMAND_ENVIRONMENT_SET_USAGE_OUTPUT,
  COMMAND_ENVIRONMENT_CLEAR_USAGE_OUTPUT,
  COMMAND_ENVIRONMENT_SOURCE_USAGE_OUTPUT,
  COMMAND_ENVIRONMENT_SOURCE_SET_USAGE_OUTPUT,
  COMMAND_ENVIRONMENT_SOURCE_CLEAR_USAGE_OUTPUT,
  createCommandResult,
} from "./commands/command.ts";
export type {
  CreateCommandResultInput,
  CommandWorkspaceSubcommand,
  CommandTagsSubcommand,
  CommandEnvironmentSubcommand,
  CommandEnvironmentSourceSubcommand,
} from "./commands/command.ts";
export {
  ENVIRONMENT_CREATE_USAGE_OUTPUT,
  ENVIRONMENT_DELETE_USAGE_OUTPUT,
  ENVIRONMENT_EDIT_USAGE_OUTPUT,
  ENVIRONMENT_LIST_USAGE_OUTPUT,
  ENVIRONMENT_SHOW_USAGE_OUTPUT,
  ENVIRONMENT_USAGE_OUTPUT,
  ENVIRONMENT_SOURCE_USAGE_OUTPUT,
  ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
  ENVIRONMENT_SOURCE_LIST_OUTPUT,
  ENVIRONMENT_SOURCE_SHOW_OUTPUT,
  createEnvironmentResult,
} from "./commands/environment.ts";
export type {
  CreateEnvironmentResultInput,
  EnvironmentSubcommand,
  EnvironmentSourceSubcommand,
} from "./commands/environment.ts";
export { HELP_LINES, createHelpResult } from "./commands/help.ts";
export {
  INIT_SUCCESS_OUTPUT,
  createInitResult,
} from "./commands/init.ts";
export type { CreateInitResultInput } from "./commands/init.ts";
export {
  INSPECT_USAGE_OUTPUT,
  createInspectResult,
} from "./commands/inspect.ts";
export type { CreateInspectResultInput } from "./commands/inspect.ts";
export {
  LIST_TAG_USAGE_OUTPUT,
  LIST_ENVIRONMENT_USAGE_OUTPUT,
  LIST_WORKSPACE_USAGE_OUTPUT,
  LIST_USAGE_OUTPUT,
  createListResult,
} from "./commands/list.ts";
export type { CreateListResultInput } from "./commands/list.ts";
export {
  PACK_INSPECT_USAGE_OUTPUT,
  createPackResult,
} from "./commands/pack.ts";
export type { CreatePackResultInput } from "./commands/pack.ts";
export {
  PREVIEW_USAGE_OUTPUT,
  createPreviewResult,
} from "./commands/preview.ts";
export type {
  CreatePreviewResultInput,
  PreviewPlanningContext,
} from "./commands/preview.ts";
export {
  SEARCH_TAG_USAGE_OUTPUT,
  SEARCH_ENVIRONMENT_USAGE_OUTPUT,
  SEARCH_WORKSPACE_USAGE_OUTPUT,
  SEARCH_USAGE_OUTPUT,
  createSearchResult,
} from "./commands/search.ts";
export type { CreateSearchResultInput } from "./commands/search.ts";
export {
  SHOW_USAGE_OUTPUT,
  createShowResult,
} from "./commands/show.ts";
export type { CreateShowResultInput } from "./commands/show.ts";
export {
  TAG_CREATE_USAGE_OUTPUT,
  TAG_DELETE_USAGE_OUTPUT,
  TAG_EDIT_USAGE_OUTPUT,
  TAG_LIST_USAGE_OUTPUT,
  TAG_SHOW_USAGE_OUTPUT,
  TAG_USAGE_OUTPUT,
  createTagResult,
} from "./commands/tag.ts";
export type {
  CreateTagResultInput,
  TagSubcommand,
} from "./commands/tag.ts";
export {
  WORKSPACE_CREATE_USAGE_OUTPUT,
  WORKSPACE_DELETE_USAGE_OUTPUT,
  WORKSPACE_EDIT_USAGE_OUTPUT,
  WORKSPACE_LIST_USAGE_OUTPUT,
  WORKSPACE_SHOW_USAGE_OUTPUT,
  WORKSPACE_USAGE_OUTPUT,
  createWorkspaceResult,
} from "./commands/workspace.ts";
export type {
  CreateWorkspaceResultInput,
  WorkspaceSubcommand,
} from "./commands/workspace.ts";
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
  initializeCliCommandLibrary,
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "./storage/index.ts";
export type {
  CliStorageContext,
  CliStorageContextInput,
  CreateEmptyCliCommandLibrarySnapshotInput,
  InitializeCliCommandLibraryInput,
  LoadCliCommandLibraryInput,
  SaveCliCommandLibraryInput,
} from "./storage/index.ts";

export function getCliBootstrapCoreMarker(): string {
  return commandaryCoreBootstrapMarker;
}
