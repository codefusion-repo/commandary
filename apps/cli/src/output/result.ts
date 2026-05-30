export type CliCommandName =
  | "help"
  | "init"
  | "inspect"
  | "version"
  | "unknown";

export type CliSuccessIssueCode =
  | "cli.help.ok"
  | "cli.init.ok"
  | "cli.inspect.ok"
  | "cli.version.ok";

export type CliFailureIssueCode =
  | "cli.argument.unexpected"
  | "cli.argument.unknown"
  | "cli.command.unknown"
  | "cli.init.storage-path.required"
  | "cli.init.storage-path.blank"
  | "cli.init.storage.exists"
  | "cli.init.storage.failed"
  | "cli.inspect.storage-path.required"
  | "cli.inspect.storage-path.blank"
  | "cli.inspect.storage.not-initialized"
  | "cli.inspect.storage.invalid"
  | "cli.inspect.storage.migration-required"
  | "cli.inspect.storage.failed";

export type CliIssueCode = CliSuccessIssueCode | CliFailureIssueCode;

export interface CliSuccessResult {
  readonly success: true;
  readonly commandName: Exclude<CliCommandName, "unknown">;
  readonly issueCode: CliSuccessIssueCode;
  readonly stdout: readonly string[];
  readonly stderr: readonly string[];
  readonly exitCode: 0;
}

export interface CliFailureResult {
  readonly success: false;
  readonly commandName: CliCommandName;
  readonly issueCode: CliFailureIssueCode;
  readonly stdout: readonly string[];
  readonly stderr: readonly string[];
  readonly exitCode: 1;
  readonly unknownArguments: readonly string[];
}

export type CliResult = CliSuccessResult | CliFailureResult;

export interface CliSuccessInput {
  readonly commandName: Exclude<CliCommandName, "unknown">;
  readonly issueCode: CliSuccessIssueCode;
  readonly stdout: readonly string[];
}

export interface CliFailureInput {
  readonly commandName: CliCommandName;
  readonly issueCode: CliFailureIssueCode;
  readonly stderr: readonly string[];
  readonly unknownArguments?: readonly string[];
}

export function cliSuccess(input: CliSuccessInput): CliSuccessResult {
  return Object.freeze({
    success: true,
    commandName: input.commandName,
    issueCode: input.issueCode,
    stdout: Object.freeze([...input.stdout]),
    stderr: Object.freeze([]),
    exitCode: 0,
  });
}

export function cliFailure(input: CliFailureInput): CliFailureResult {
  return Object.freeze({
    success: false,
    commandName: input.commandName,
    issueCode: input.issueCode,
    stdout: Object.freeze([]),
    stderr: Object.freeze([...input.stderr]),
    exitCode: 1,
    unknownArguments: Object.freeze([...(input.unknownArguments ?? [])]),
  });
}
