export type CliCommandName =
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
  | "search"
  | "show"
  | "tag"
  | "version"
  | "workspace"
  | "unknown";

export type CliSuccessIssueCode =
  | "cli.add.ok"
  | "cli.delete.ok"
  | "cli.edit.ok"
  | "cli.environment.create.ok"
  | "cli.environment.delete.ok"
  | "cli.environment.edit.ok"
  | "cli.environment.list.ok"
  | "cli.environment.show.ok"
  | "cli.environment.source.create.ok"
  | "cli.environment.source.list.ok"
  | "cli.environment.source.show.ok"
  | "cli.help.ok"
  | "cli.init.ok"
  | "cli.inspect.ok"
  | "cli.list.ok"
  | "cli.pack.inspect.ok"
  | "cli.search.ok"
  | "cli.show.ok"
  | "cli.tag.create.ok"
  | "cli.tag.delete.ok"
  | "cli.tag.edit.ok"
  | "cli.tag.list.ok"
  | "cli.tag.show.ok"
  | "cli.version.ok"
  | "cli.workspace.create.ok"
  | "cli.workspace.delete.ok"
  | "cli.workspace.edit.ok"
  | "cli.workspace.list.ok"
  | "cli.workspace.show.ok"
  | "cli.command.workspace.set.ok"
  | "cli.command.workspace.clear.ok"
  | "cli.command.tags.set.ok"
  | "cli.command.tags.add.ok"
  | "cli.command.tags.remove.ok"
  | "cli.command.tags.clear.ok"
  | "cli.command.environment.set.ok"
  | "cli.command.environment.clear.ok"
  | "cli.command.environment-source.set.ok"
  | "cli.command.environment-source.clear.ok";

export type CliFailureIssueCode =
  | "cli.argument.unexpected"
  | "cli.argument.unknown"
  | "cli.add.command-id.blank"
  | "cli.add.command-id.duplicate"
  | "cli.add.command-id.required"
  | "cli.add.command-template.blank"
  | "cli.add.command-template.required"
  | "cli.add.command.invalid"
  | "cli.add.library.invalid"
  | "cli.add.storage-path.blank"
  | "cli.add.storage-path.required"
  | "cli.add.storage.failed"
  | "cli.add.storage.invalid"
  | "cli.add.storage.migration-required"
  | "cli.add.storage.not-initialized"
  | "cli.add.title.blank"
  | "cli.add.title.required"
  | "cli.command.unknown"
  | "cli.command.subcommand.required"
  | "cli.command.subcommand.unsupported"
  | "cli.command.command-id.required"
  | "cli.command.command-id.blank"
  | "cli.command.command-id.invalid"
  | "cli.command.command.not-found"
  | "cli.command.storage-path.required"
  | "cli.command.storage-path.blank"
  | "cli.command.storage.failed"
  | "cli.command.storage.invalid"
  | "cli.command.storage.migration-required"
  | "cli.command.storage.not-initialized"
  | "cli.command.workspace-id.required"
  | "cli.command.workspace-id.blank"
  | "cli.command.workspace-id.invalid"
  | "cli.command.workspace.missing"
  | "cli.command.workspace.noop"
  | "cli.command.tag-id.required"
  | "cli.command.tag-id.blank"
  | "cli.command.tag-id.invalid"
  | "cli.command.tag.duplicate"
  | "cli.command.tag.missing"
  | "cli.command.tags.noop"
  | "cli.command.environment-id.required"
  | "cli.command.environment-id.blank"
  | "cli.command.environment-id.invalid"
  | "cli.command.environment.missing"
  | "cli.command.environment.noop"
  | "cli.command.environment-source-id.required"
  | "cli.command.environment-source-id.blank"
  | "cli.command.environment-source-id.invalid"
  | "cli.command.environment-source.missing"
  | "cli.command.environment-source.noop"
  | "cli.command.library.invalid"
  | "cli.delete.command-id.blank"
  | "cli.delete.command-id.required"
  | "cli.delete.command.not-found"
  | "cli.delete.library.invalid"
  | "cli.delete.storage-path.blank"
  | "cli.delete.storage-path.required"
  | "cli.delete.storage.failed"
  | "cli.delete.storage.invalid"
  | "cli.delete.storage.migration-required"
  | "cli.delete.storage.not-initialized"
  | "cli.edit.command-id.blank"
  | "cli.edit.command-id.required"
  | "cli.edit.command-template.blank"
  | "cli.edit.command-template.required"
  | "cli.edit.command.invalid"
  | "cli.edit.command.not-found"
  | "cli.edit.library.invalid"
  | "cli.edit.storage-path.blank"
  | "cli.edit.storage-path.required"
  | "cli.edit.storage.failed"
  | "cli.edit.storage.invalid"
  | "cli.edit.storage.migration-required"
  | "cli.edit.storage.not-initialized"
  | "cli.edit.title.blank"
  | "cli.edit.title.required"
  | "cli.environment.environment.duplicate"
  | "cli.environment.environment.not-found"
  | "cli.environment.environment.referenced"
  | "cli.environment.environment-id.blank"
  | "cli.environment.environment-id.invalid"
  | "cli.environment.environment-id.required"
  | "cli.environment.library.invalid"
  | "cli.environment.name.blank"
  | "cli.environment.name.invalid"
  | "cli.environment.name.required"
  | "cli.environment.storage.failed"
  | "cli.environment.storage.invalid"
  | "cli.environment.storage.migration-required"
  | "cli.environment.storage.not-initialized"
  | "cli.environment.storage-path.blank"
  | "cli.environment.storage-path.required"
  | "cli.environment.subcommand.required"
  | "cli.environment.subcommand.unsupported"
  | "cli.environment.source.storage.failed"
  | "cli.environment.source.storage.invalid"
  | "cli.environment.source.storage.migration-required"
  | "cli.environment.source.storage.not-initialized"
  | "cli.environment.source.storage-path.blank"
  | "cli.environment.source.storage-path.required"
  | "cli.environment.source.subcommand.required"
  | "cli.environment.source.subcommand.unsupported"
  | "cli.environment.source.source.duplicate"
  | "cli.environment.source.source.not-found"
  | "cli.environment.source.source-id.blank"
  | "cli.environment.source.source-id.invalid"
  | "cli.environment.source.source-id.required"
  | "cli.environment.source.label.blank"
  | "cli.environment.source.label.invalid"
  | "cli.environment.source.label.required"
  | "cli.environment.source.kind.blank"
  | "cli.environment.source.kind.invalid"
  | "cli.environment.source.kind.required"
  | "cli.environment.source.library.invalid"
  | "cli.init.storage-path.required"
  | "cli.init.storage-path.blank"
  | "cli.init.storage.exists"
  | "cli.init.storage.failed"
  | "cli.inspect.storage-path.required"
  | "cli.inspect.storage-path.blank"
  | "cli.inspect.storage.not-initialized"
  | "cli.inspect.storage.invalid"
  | "cli.inspect.storage.migration-required"
  | "cli.inspect.storage.failed"
  | "cli.list.storage-path.required"
  | "cli.list.storage-path.blank"
  | "cli.list.subcommand.unsupported"
  | "cli.list.workspace-id.required"
  | "cli.list.workspace-id.blank"
  | "cli.list.workspace-id.invalid"
  | "cli.list.workspace.missing"
  | "cli.list.tag-id.required"
  | "cli.list.tag-id.blank"
  | "cli.list.tag-id.invalid"
  | "cli.list.tag.missing"
  | "cli.list.environment-id.required"
  | "cli.list.environment-id.blank"
  | "cli.list.environment-id.invalid"
  | "cli.list.environment.missing"
  | "cli.list.storage.not-initialized"
  | "cli.list.storage.invalid"
  | "cli.list.metadata.invalid"
  | "cli.list.storage.migration-required"
  | "cli.list.storage.failed"
  | "cli.pack.inspect.load.failed"
  | "cli.pack.inspect.parse.invalid"
  | "cli.pack.inspect.path.blank"
  | "cli.pack.inspect.path.required"
  | "cli.pack.inspect.validation.invalid"
  | "cli.pack.subcommand.required"
  | "cli.pack.subcommand.unsupported"
  | "cli.search.query.blank"
  | "cli.search.query.required"
  | "cli.search.subcommand.unsupported"
  | "cli.search.workspace-id.required"
  | "cli.search.workspace-id.blank"
  | "cli.search.workspace-id.invalid"
  | "cli.search.workspace.missing"
  | "cli.search.tag-id.required"
  | "cli.search.tag-id.blank"
  | "cli.search.tag-id.invalid"
  | "cli.search.tag.missing"
  | "cli.search.environment-id.required"
  | "cli.search.environment-id.blank"
  | "cli.search.environment-id.invalid"
  | "cli.search.environment.missing"
  | "cli.search.storage-path.blank"
  | "cli.search.storage-path.required"
  | "cli.search.storage.failed"
  | "cli.search.storage.invalid"
  | "cli.search.metadata.invalid"
  | "cli.search.storage.migration-required"
  | "cli.search.storage.not-initialized"
  | "cli.show.command-id.blank"
  | "cli.show.command-id.required"
  | "cli.show.command.not-found"
  | "cli.show.metadata.invalid"
  | "cli.show.storage-path.blank"
  | "cli.show.storage-path.required"
  | "cli.show.storage.failed"
  | "cli.show.storage.invalid"
  | "cli.show.storage.migration-required"
  | "cli.show.storage.not-initialized"
  | "cli.tag.label.blank"
  | "cli.tag.label.invalid"
  | "cli.tag.label.required"
  | "cli.tag.library.invalid"
  | "cli.tag.storage.failed"
  | "cli.tag.storage.invalid"
  | "cli.tag.storage.migration-required"
  | "cli.tag.storage.not-initialized"
  | "cli.tag.storage-path.blank"
  | "cli.tag.storage-path.required"
  | "cli.tag.subcommand.required"
  | "cli.tag.subcommand.unsupported"
  | "cli.tag.tag.duplicate"
  | "cli.tag.tag.not-found"
  | "cli.tag.tag.referenced"
  | "cli.tag.tag-id.blank"
  | "cli.tag.tag-id.invalid"
  | "cli.tag.tag-id.required"
  | "cli.workspace.library.invalid"
  | "cli.workspace.name.blank"
  | "cli.workspace.name.invalid"
  | "cli.workspace.name.required"
  | "cli.workspace.storage.failed"
  | "cli.workspace.storage.invalid"
  | "cli.workspace.storage.migration-required"
  | "cli.workspace.storage.not-initialized"
  | "cli.workspace.storage-path.blank"
  | "cli.workspace.storage-path.required"
  | "cli.workspace.subcommand.required"
  | "cli.workspace.subcommand.unsupported"
  | "cli.workspace.workspace.duplicate"
  | "cli.workspace.workspace.not-found"
  | "cli.workspace.workspace.referenced"
  | "cli.workspace.workspace-id.blank"
  | "cli.workspace.workspace-id.invalid"
  | "cli.workspace.workspace-id.required";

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
