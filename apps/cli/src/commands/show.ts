import type {
  CommandLibrary,
  CommandLibraryStorageSnapshot,
  CommandRecord,
  OptionDefinition,
  StorageResult,
  VariableDefinition,
} from "@commandary/core";
import {
  createCommandMetadataDetail,
  createWorkspaceMetadataView,
  validateMetadataReferentialIntegrity,
} from "@commandary/core";
import type {
  CommandMetadataDetail,
  MetadataReferentialIntegrityIssue,
  MetadataReferentialIntegrityIssueCode,
  WorkspaceMetadataView,
} from "@commandary/core";

import { loadCliCommandLibrary } from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export interface CreateShowResultInput {
  readonly storagePath?: string;
  readonly commandId?: string;
}

export const SHOW_USAGE_OUTPUT = "Usage: cmdry show <storage-path> <command-id>";

export async function createShowResult(
  input: CreateShowResultInput,
): Promise<CliResult> {
  const inputFailure = validateShowInput(input);
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } = inputFailureFree(input);
  const result = await loadCliCommandLibrary({ storagePath });

  if (!result.ok) {
    return storageFailureToCliResult(result);
  }

  const command = result.value.library.commands.find(
    (candidate) => candidate.id === commandId,
  );

  if (command === undefined) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.command.not-found",
      stderr: [
        "Command ID was not found in the command library.",
        "Show requires an explicit command id from the selected library.",
      ],
    });
  }

  const output = createShowOutput(result.value.library, command);
  if (!output.ok) {
    return output.failure;
  }

  return cliSuccess({
    commandName: "show",
    issueCode: "cli.show.ok",
    stdout: output.stdout,
  });
}

function validateShowInput(
  input: CreateShowResultInput,
): CliResult | undefined {
  if (input.storagePath === undefined) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage-path.required",
      stderr: [
        "Show requires explicit storage path and command id.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage-path.blank",
      stderr: [
        "Show storage path must not be blank.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for show: ${input.storagePath}. ` +
          "Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.storagePath],
    });
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.command-id.required",
      stderr: [
        "Show requires an explicit command id.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.command-id.blank",
      stderr: [
        "Show command id must not be blank.",
        SHOW_USAGE_OUTPUT,
      ],
    });
  }

  if (input.commandId.startsWith("-")) {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for show command id: ${input.commandId}. ` +
          "Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  return undefined;
}

type ShowOutputResult =
  | {
      readonly ok: true;
      readonly stdout: readonly string[];
    }
  | {
      readonly ok: false;
      readonly failure: CliResult;
    };

function createShowOutput(
  library: CommandLibrary,
  command: CommandRecord,
): ShowOutputResult {
  const selectedReferenceFailure = validateSelectedCommandMetadataReferences(
    library,
    command.id,
  );
  if (selectedReferenceFailure !== undefined) {
    return {
      ok: false,
      failure: selectedReferenceFailure,
    };
  }

  const metadata = createCommandMetadataDetail(command);
  if (!metadata.valid) {
    return {
      ok: false,
      failure: invalidCommandMetadataFailure(
        metadata.issues[0]?.code ?? "metadata_view.command.invalid",
      ),
    };
  }

  return {
    ok: true,
    stdout: [
      `Command ID: ${command.id}`,
      `Title: ${command.title}`,
      "Command template:",
      command.commandTemplate,
      ...createShowMetadataOutput(library, metadata.view),
      ...createShowDefinitionOutput(command),
    ],
  };
}

function validateSelectedCommandMetadataReferences(
  library: CommandLibrary,
  commandId: string,
): CliResult | undefined {
  const result = validateMetadataReferentialIntegrity(library);
  const issue = result.issues.find((candidate) =>
    isSelectedMissingMetadataReferenceIssue(candidate, commandId)
  );

  if (issue === undefined) {
    return undefined;
  }

  return unresolvedCommandMetadataFailure(issue.code);
}

function isSelectedMissingMetadataReferenceIssue(
  issue: MetadataReferentialIntegrityIssue,
  commandId: string,
): boolean {
  return issue.commandId === commandId &&
    isMissingMetadataReferenceIssueCode(issue.code);
}

function isMissingMetadataReferenceIssueCode(
  code: MetadataReferentialIntegrityIssueCode,
): boolean {
  return (
    code === "metadata_reference.workspace.missing" ||
    code === "metadata_reference.tag.missing" ||
    code === "metadata_reference.environment.missing" ||
    code === "metadata_reference.environment_source.missing"
  );
}

function createShowMetadataOutput(
  library: CommandLibrary,
  metadata: CommandMetadataDetail,
): readonly string[] {
  const hasMetadata =
    metadata.workspace !== null ||
    metadata.tags.length > 0 ||
    metadata.environment !== null ||
    metadata.environmentSource !== null;

  if (!hasMetadata) {
    return ["Metadata: none"];
  }

  const output: string[] = ["Metadata:"];

  if (metadata.workspace !== null) {
    output.push(`Workspace ID: ${metadata.workspace.id}`);

    const workspaceView = findWorkspaceView(library, metadata.workspace.id);
    if (workspaceView !== undefined) {
      output.push(`Workspace name: ${workspaceView.detail.name}`);
    }
  }

  if (metadata.tags.length > 0) {
    output.push(
      `Tag IDs: ${metadata.tags.map((tag) => tag.id).join(", ")}`,
      `Tag labels: ${metadata.tags.map((tag) => tag.label).join(", ")}`,
    );
  }

  if (metadata.environment !== null) {
    output.push(
      `Environment ID: ${metadata.environment.id}`,
      `Environment name: ${metadata.environment.name}`,
      `Environment kind: ${metadata.environment.kind}`,
    );

    if (metadata.environment.productionLikeAdvisory.productionLike) {
      output.push("Production-like: yes (advisory only)");
    }
  }

  if (metadata.environmentSource !== null) {
    output.push(
      `Environment source ID: ${metadata.environmentSource.id}`,
      `Environment source kind: ${metadata.environmentSource.kind}`,
    );

    if (
      metadata.environmentSource.label !== undefined &&
      isSafeEnvironmentSourceLabelForShow(metadata.environmentSource.label)
    ) {
      output.push(
        `Environment source label: ${metadata.environmentSource.label}`,
      );
    }
  }

  if (metadata.environment !== null || metadata.environmentSource !== null) {
    output.push(
      "Metadata context: display only; show does not enforce run safety or read or resolve environment/source values.",
    );
  }

  return output;
}

function createShowDefinitionOutput(command: CommandRecord): readonly string[] {
  const variables = command.variables;
  const options = command.options ?? [];
  const output = [
    "Command definitions:",
    ...createVariableDefinitionOutput(variables),
    ...createOptionDefinitionOutput(options),
  ];

  return output;
}

function createVariableDefinitionOutput(
  variables: readonly VariableDefinition[],
): readonly string[] {
  const output: string[] = [`Variables: ${variables.length}`];

  if (variables.length === 0) {
    return output;
  }

  const safeVariableNames = variables
    .map((variable) => safeVariableNameForShow(variable))
    .filter((name): name is string => name !== undefined);
  const defaultSummary = summarizeVariableDefaults(variables);

  output.push(
    `Variable names: ${formatShownList(safeVariableNames)}`,
    `Sensitive variables: ${
      variables.filter((variable) => variable.sensitivity.kind === "sensitive")
        .length
    }`,
    `Variables requiring prompt: ${
      variables.filter((variable) => variable.prompt.kind === "prompt-needed")
        .length
    }`,
    `Variables not needing prompt: ${
      variables.filter((variable) => variable.prompt.kind === "not-needed")
        .length
    }`,
    `Variable defaults: ${defaultSummary.provided} provided, ${defaultSummary.emptyString} empty string, ${defaultSummary.notProvided} not provided`,
    "Variable details:",
  );

  for (const variable of variables) {
    output.push(
      `- ${safeVariableNameForShow(variable) ?? "[omitted]"}: type ${variable.type}; sensitivity ${variable.sensitivity.kind}; prompt ${variable.prompt.kind}; default ${variableDefaultState(variable)}`,
    );
  }

  return output;
}

function createOptionDefinitionOutput(
  options: readonly OptionDefinition[],
): readonly string[] {
  const output: string[] = [`Options: ${options.length}`];

  if (options.length === 0) {
    return output;
  }

  const safeOptionIds = options
    .map((option) => safeOptionIdForShow(option))
    .filter((id): id is string => id !== undefined);
  const defaultSummary = summarizeOptionDefaults(options);

  output.push(
    `Option IDs: ${formatShownList(safeOptionIds)}`,
    `Boolean options: ${
      options.filter((option) => option.type === "boolean").length
    }`,
    `Choice options: ${
      options.filter((option) => option.type === "choice").length
    }`,
    `Options requiring prompt: ${
      options.filter((option) => option.prompt.kind === "prompt-needed").length
    }`,
    `Options not needing prompt: ${
      options.filter((option) => option.prompt.kind === "not-needed").length
    }`,
    `Option defaults: ${defaultSummary.provided} provided, ${defaultSummary.notProvided} not provided, ${defaultSummary.falseBoolean} false boolean`,
    "Option details:",
  );

  for (const option of options) {
    output.push(
      `- ${safeOptionIdForShow(option) ?? "[omitted]"}: type ${option.type}; prompt ${option.prompt.kind}; default ${optionDefaultState(option)}${optionChoiceCountOutput(option)}`,
    );
  }

  return output;
}

function summarizeVariableDefaults(
  variables: readonly VariableDefinition[],
): {
  readonly provided: number;
  readonly emptyString: number;
  readonly notProvided: number;
} {
  return {
    provided: variables.filter((variable) =>
      variable.defaultValue.kind !== "not-provided"
    ).length,
    emptyString: variables.filter((variable) =>
      variable.defaultValue.kind === "literal" &&
      variable.defaultValue.value.length === 0
    ).length,
    notProvided: variables.filter((variable) =>
      variable.defaultValue.kind === "not-provided"
    ).length,
  };
}

function summarizeOptionDefaults(
  options: readonly OptionDefinition[],
): {
  readonly provided: number;
  readonly notProvided: number;
  readonly falseBoolean: number;
} {
  return {
    provided: options.filter((option) =>
      option.defaultValue.kind !== "not-provided"
    ).length,
    notProvided: options.filter((option) =>
      option.defaultValue.kind === "not-provided"
    ).length,
    falseBoolean: options.filter((option) =>
      option.defaultValue.kind === "boolean" && option.defaultValue.value === false
    ).length,
  };
}

function variableDefaultState(variable: VariableDefinition): string {
  if (variable.defaultValue.kind === "not-provided") {
    return "not provided";
  }

  if (
    variable.defaultValue.kind === "literal" &&
    variable.defaultValue.value.length === 0
  ) {
    return "empty string";
  }

  return "provided";
}

function optionDefaultState(option: OptionDefinition): string {
  if (option.defaultValue.kind === "not-provided") {
    return "not provided";
  }

  if (option.defaultValue.kind === "boolean") {
    return option.defaultValue.value ? "true" : "false";
  }

  return "provided";
}

function optionChoiceCountOutput(option: OptionDefinition): string {
  if (option.type !== "choice") {
    return "";
  }

  return `; choices ${option.choices.length}`;
}

function safeVariableNameForShow(
  variable: VariableDefinition,
): string | undefined {
  if (variable.sensitivity.kind === "sensitive") {
    return undefined;
  }

  return isSafeDefinitionIdentifierForShow(variable.name)
    ? variable.name
    : undefined;
}

function safeOptionIdForShow(option: OptionDefinition): string | undefined {
  return isSafeDefinitionIdentifierForShow(option.id) ? option.id : undefined;
}

function formatShownList(values: readonly string[]): string {
  return values.length === 0 ? "none shown" : values.join(", ");
}

function isSafeDefinitionIdentifierForShow(identifier: string): boolean {
  const normalized = identifier.trim().toLowerCase();
  const sensitiveTerms = [
    "secret",
    "token",
    "password",
    "credential",
    "private",
    "api_key",
    "apikey",
    "key",
  ];

  return (
    normalized.length > 0 &&
    !/[\\/=\n\r]/u.test(identifier) &&
    !sensitiveTerms.some((term) => normalized.includes(term))
  );
}

function findWorkspaceView(
  library: CommandLibrary,
  workspaceId: string,
): WorkspaceMetadataView | undefined {
  for (const workspace of library.workspaces) {
    const view = createWorkspaceMetadataView(workspace);
    if (!view.valid) {
      continue;
    }

    if (view.view.detail.id === workspaceId) {
      return view.view;
    }
  }

  return undefined;
}

function isSafeEnvironmentSourceLabelForShow(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  const sensitiveTerms = [
    "secret",
    "token",
    "password",
    "credential",
    "private",
    "api key",
    "apikey",
    "key",
  ];

  return (
    normalized.length > 0 &&
    !normalized.startsWith(".") &&
    !normalized.startsWith("~") &&
    !normalized.startsWith("$") &&
    !/[\\/=\n\r]/u.test(label) &&
    !sensitiveTerms.some((term) => normalized.includes(term))
  );
}

function invalidCommandMetadataFailure(issueCode: string): CliResult {
  return cliFailure({
    commandName: "show",
    issueCode: "cli.show.metadata.invalid",
    stderr: [
      "Command metadata could not be rendered safely.",
      `Validation issue: ${issueCode}`,
    ],
  });
}

function unresolvedCommandMetadataFailure(issueCode: string): CliResult {
  return cliFailure({
    commandName: "show",
    issueCode: "cli.show.metadata.invalid",
    stderr: [
      "Command metadata references could not be resolved safely.",
      `Validation issue: ${issueCode}`,
    ],
  });
}

function inputFailureFree(
  input: CreateShowResultInput,
): Required<CreateShowResultInput> {
  return input as Required<CreateShowResultInput>;
}

function storageFailureToCliResult(
  result: StorageResult<CommandLibraryStorageSnapshot>,
): CliResult {
  if (result.ok) {
    throw new Error("Storage failure mapper received a successful result.");
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "show",
      issueCode: "cli.show.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "show",
    issueCode: "cli.show.storage.failed",
    stderr: [
      "Unable to show command at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}
