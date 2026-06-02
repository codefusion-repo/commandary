import {
  defineCommandLibrary,
  planCommandMetadataAssociation,
  validateCommandLibrary,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandLibraryStorageSnapshot,
  CommandMetadataAssociationIssue,
  CommandRecord,
  StorageResult,
} from "@commandary/core";

import {
  loadCliCommandLibrary,
  saveCliCommandLibrary,
} from "../storage/index.ts";
import type { CliResult } from "../output/result.ts";
import { cliFailure, cliSuccess } from "../output/result.ts";

export type CommandWorkspaceSubcommand = "set" | "clear";
export type CommandTagsSubcommand = "set" | "add" | "remove" | "clear";
export type CommandEnvironmentSubcommand = "set" | "clear";
export type CommandEnvironmentSourceSubcommand = "set" | "clear";

export interface CreateCommandResultInput {
  readonly workspaceSubcommand?: string;
  readonly tagsSubcommand?: string;
  readonly environmentSubcommand?: string;
  readonly environmentSourceSubcommand?: string;
  readonly storagePath?: string;
  readonly commandId?: string;
  readonly workspaceId?: string;
  readonly tagIds?: readonly string[];
  readonly environmentId?: string;
  readonly environmentSourceId?: string;
}

export const COMMAND_USAGE_OUTPUT =
  "Usage: cmdry command <workspace|tags|environment|environment-source> ...";
export const COMMAND_WORKSPACE_USAGE_OUTPUT =
  "Usage: cmdry command workspace <set|clear> ...";
export const COMMAND_WORKSPACE_SET_USAGE_OUTPUT =
  "Usage: cmdry command workspace set <storage-path> <command-id> <workspace-id>";
export const COMMAND_WORKSPACE_CLEAR_USAGE_OUTPUT =
  "Usage: cmdry command workspace clear <storage-path> <command-id>";
export const COMMAND_TAGS_USAGE_OUTPUT =
  "Usage: cmdry command tags <set|add|remove|clear> ...";
export const COMMAND_TAGS_SET_USAGE_OUTPUT =
  "Usage: cmdry command tags set <storage-path> <command-id> <tag-id>...";
export const COMMAND_TAGS_ADD_USAGE_OUTPUT =
  "Usage: cmdry command tags add <storage-path> <command-id> <tag-id>...";
export const COMMAND_TAGS_REMOVE_USAGE_OUTPUT =
  "Usage: cmdry command tags remove <storage-path> <command-id> <tag-id>...";
export const COMMAND_TAGS_CLEAR_USAGE_OUTPUT =
  "Usage: cmdry command tags clear <storage-path> <command-id>";
export const COMMAND_ENVIRONMENT_USAGE_OUTPUT =
  "Usage: cmdry command environment <set|clear> ...";
export const COMMAND_ENVIRONMENT_SET_USAGE_OUTPUT =
  "Usage: cmdry command environment set <storage-path> <command-id> <environment-id>";
export const COMMAND_ENVIRONMENT_CLEAR_USAGE_OUTPUT =
  "Usage: cmdry command environment clear <storage-path> <command-id>";
export const COMMAND_ENVIRONMENT_SOURCE_USAGE_OUTPUT =
  "Usage: cmdry command environment-source <set|clear> ...";
export const COMMAND_ENVIRONMENT_SOURCE_SET_USAGE_OUTPUT =
  "Usage: cmdry command environment-source set <storage-path> <command-id> <source-id>";
export const COMMAND_ENVIRONMENT_SOURCE_CLEAR_USAGE_OUTPUT =
  "Usage: cmdry command environment-source clear <storage-path> <command-id>";

const COMMAND_WORKSPACE_SUBCOMMANDS = ["set", "clear"] as const;
const COMMAND_TAGS_SUBCOMMANDS = ["set", "add", "remove", "clear"] as const;
const COMMAND_ENVIRONMENT_SUBCOMMANDS = ["set", "clear"] as const;
const COMMAND_ENVIRONMENT_SOURCE_SUBCOMMANDS = ["set", "clear"] as const;

export async function createCommandResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const associationFamilyCount = [
    input.workspaceSubcommand,
    input.tagsSubcommand,
    input.environmentSubcommand,
    input.environmentSourceSubcommand,
  ].filter((subcommand) => subcommand !== undefined).length;

  if (associationFamilyCount > 1) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.subcommand.unsupported",
      stderr: [
        "Command subcommand is not supported.",
        COMMAND_USAGE_OUTPUT,
      ],
    });
  }

  if (associationFamilyCount === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.subcommand.required",
      stderr: [
        "Command requires a subcommand.",
        COMMAND_USAGE_OUTPUT,
      ],
    });
  }

  if (input.workspaceSubcommand !== undefined) {
    if (!isCommandWorkspaceSubcommand(input.workspaceSubcommand)) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    }

    if (input.workspaceSubcommand === "set") {
      return createCommandWorkspaceSetResult(input);
    }

    return createCommandWorkspaceClearResult(input);
  }

  if (input.environmentSubcommand !== undefined) {
    if (!isCommandEnvironmentSubcommand(input.environmentSubcommand)) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    }

    if (input.environmentSubcommand === "set") {
      return createCommandEnvironmentSetResult(input);
    }

    return createCommandEnvironmentClearResult(input);
  }

  if (input.environmentSourceSubcommand !== undefined) {
    if (!isCommandEnvironmentSourceSubcommand(input.environmentSourceSubcommand)) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    }

    if (input.environmentSourceSubcommand === "set") {
      return createCommandEnvironmentSourceSetResult(input);
    }

    return createCommandEnvironmentSourceClearResult(input);
  }

  if (
    input.tagsSubcommand === undefined ||
    !isCommandTagsSubcommand(input.tagsSubcommand)
  ) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.subcommand.unsupported",
      stderr: [
        "Command subcommand is not supported.",
        COMMAND_USAGE_OUTPUT,
      ],
    });
  }

  switch (input.tagsSubcommand) {
    case "set":
      return createCommandTagsSetResult(input);
    case "add":
      return createCommandTagsAddResult(input);
    case "remove":
      return createCommandTagsRemoveResult(input);
    case "clear":
      return createCommandTagsClearResult(input);
  }
}

async function createCommandWorkspaceSetResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandWorkspaceSetInput(
    input,
    COMMAND_WORKSPACE_SET_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId, workspaceId } =
    inputFailureFreeCommandWorkspaceSet(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "workspace.set",
      commandId,
      workspaceId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command workspace set planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandMetadataAssociationFailure(issue, "set");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace set inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace.noop",
      stderr: [
        "Command workspace association is already set as requested.",
        "No command library update was needed.",
      ],
    });
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace set plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const plannedWorkspace = associationResult.plan.patch.workspace;
  if (plannedWorkspace === undefined || plannedWorkspace === null) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace set plan did not include a workspace association.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyWorkspaceAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.workspace.set.ok",
    stdout: [
      "Updated command workspace.",
      `Command ID: ${associationResult.plan.commandId}`,
      `Workspace ID: ${plannedWorkspace.workspaceId}`,
    ],
  });
}

async function createCommandWorkspaceClearResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandWorkspaceClearInput(
    input,
    COMMAND_WORKSPACE_CLEAR_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } =
    inputFailureFreeCommandWorkspaceClear(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "workspace.clear",
      commandId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command workspace clear planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandMetadataAssociationFailure(issue, "clear");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace clear inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace.noop",
      stderr: [
        "Command workspace association is already cleared.",
        "No command library update was needed.",
      ],
    });
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command workspace clear plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyWorkspaceAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.workspace.clear.ok",
    stdout: [
      "Cleared command workspace.",
      `Command ID: ${associationResult.plan.commandId}`,
    ],
  });
}

async function createCommandTagsSetResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  return createCommandTagsMutationResult(input, {
    action: "set",
    usage: COMMAND_TAGS_SET_USAGE_OUTPUT,
    intentKind: "tags.set",
    successLine: "Updated command tags.",
    successIssueCode: "cli.command.tags.set.ok",
  });
}

async function createCommandTagsAddResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  return createCommandTagsMutationResult(input, {
    action: "add",
    usage: COMMAND_TAGS_ADD_USAGE_OUTPUT,
    intentKind: "tags.add",
    successLine: "Added command tags.",
    successIssueCode: "cli.command.tags.add.ok",
  });
}

async function createCommandTagsRemoveResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  return createCommandTagsMutationResult(input, {
    action: "remove",
    usage: COMMAND_TAGS_REMOVE_USAGE_OUTPUT,
    intentKind: "tags.remove",
    successLine: "Removed command tags.",
    successIssueCode: "cli.command.tags.remove.ok",
  });
}

async function createCommandTagsMutationResult(
  input: CreateCommandResultInput,
  config: {
    readonly action: "set" | "add" | "remove";
    readonly usage: string;
    readonly intentKind: "tags.set" | "tags.add" | "tags.remove";
    readonly successLine: string;
    readonly successIssueCode:
      | "cli.command.tags.set.ok"
      | "cli.command.tags.add.ok"
      | "cli.command.tags.remove.ok";
  },
): Promise<CliResult> {
  const inputFailure = validateCommandTagsMutationInput(
    input,
    config.action,
    config.usage,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId, tagIds } =
    inputFailureFreeCommandTagsMutation(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: config.intentKind,
      commandId,
      tagIds,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          `Command tags ${config.action} planning did not return a valid change.`,
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandTagsAssociationFailure(issue, config.action);
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        `Command tags ${config.action} inputs were not valid.`,
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return commandTagsNoopFailure(config.action);
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        `Command tags ${config.action} plan was not generated.`,
        "Please retry the command.",
      ],
    });
  }

  const plannedTags = associationResult.plan.patch.tags;
  if (plannedTags === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        `Command tags ${config.action} plan did not include tag associations.`,
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyTagsAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: config.successIssueCode,
    stdout: [
      config.successLine,
      `Command ID: ${associationResult.plan.commandId}`,
      `Tag IDs: ${formatTagIds(associationResult.plan.normalizedIds)}`,
    ],
  });
}

async function createCommandTagsClearResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandTagsClearInput(
    input,
    COMMAND_TAGS_CLEAR_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } = inputFailureFreeCommandTagsClear(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "tags.clear",
      commandId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command tags clear planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandTagsAssociationFailure(issue, "clear");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command tags clear inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return commandTagsNoopFailure("clear");
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command tags clear plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyTagsAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.tags.clear.ok",
    stdout: [
      "Cleared command tags.",
      `Command ID: ${associationResult.plan.commandId}`,
    ],
  });
}

async function createCommandEnvironmentSetResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandEnvironmentSetInput(
    input,
    COMMAND_ENVIRONMENT_SET_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId, environmentId } =
    inputFailureFreeCommandEnvironmentSet(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "environment.set",
      commandId,
      environmentId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command environment set planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandEnvironmentAssociationFailure(issue, "set");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment set inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return commandEnvironmentNoopFailure("set");
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment set plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const plannedEnvironment = associationResult.plan.patch.environment;
  if (plannedEnvironment === undefined || plannedEnvironment === null) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment set plan did not include an environment association.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyEnvironmentAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.environment.set.ok",
    stdout: [
      "Updated command environment.",
      `Command ID: ${associationResult.plan.commandId}`,
      `Environment ID: ${plannedEnvironment.id}`,
    ],
  });
}

async function createCommandEnvironmentClearResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandEnvironmentClearInput(
    input,
    COMMAND_ENVIRONMENT_CLEAR_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } =
    inputFailureFreeCommandEnvironmentClear(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "environment.clear",
      commandId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command environment clear planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandEnvironmentAssociationFailure(issue, "clear");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment clear inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return commandEnvironmentNoopFailure("clear");
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment clear plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyEnvironmentAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.environment.clear.ok",
    stdout: [
      "Cleared command environment.",
      `Command ID: ${associationResult.plan.commandId}`,
    ],
  });
}

async function createCommandEnvironmentSourceSetResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandEnvironmentSourceSetInput(
    input,
    COMMAND_ENVIRONMENT_SOURCE_SET_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId, environmentSourceId } =
    inputFailureFreeCommandEnvironmentSourceSet(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "environment-source.set",
      commandId,
      sourceId: environmentSourceId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command environment-source set planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandEnvironmentSourceAssociationFailure(issue, "set");
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment-source set inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return commandEnvironmentSourceNoopFailure("set");
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment-source set plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const plannedEnvironmentSource = associationResult.plan.patch.environmentSource;
  if (
    plannedEnvironmentSource === undefined ||
    plannedEnvironmentSource === null
  ) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment-source set plan did not include an environment source association.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyEnvironmentSourceAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.environment-source.set.ok",
    stdout: [
      "Updated command environment source.",
      `Command ID: ${associationResult.plan.commandId}`,
      `Source ID: ${plannedEnvironmentSource.id}`,
    ],
  });
}

async function createCommandEnvironmentSourceClearResult(
  input: CreateCommandResultInput,
): Promise<CliResult> {
  const inputFailure = validateCommandEnvironmentSourceClearInput(
    input,
    COMMAND_ENVIRONMENT_SOURCE_CLEAR_USAGE_OUTPUT,
  );
  if (inputFailure !== undefined) {
    return inputFailure;
  }

  const { storagePath, commandId } =
    inputFailureFreeCommandEnvironmentSourceClear(input);
  const loadResult = await loadCliCommandLibrary({ storagePath });

  if (!loadResult.ok) {
    return storageFailureToCliResult(loadResult, "load");
  }

  const associationResult = planCommandMetadataAssociation({
    library: loadResult.value.library,
    intent: {
      kind: "environment-source.clear",
      commandId,
    },
  });

  if (!associationResult.valid) {
    const issue = associationResult.issues[0];
    if (issue === undefined) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command environment-source clear planning did not return a valid change.",
          "Please retry the command.",
        ],
      });
    }

    const issueFailure = commandEnvironmentSourceAssociationFailure(
      issue,
      "clear",
    );
    if (issueFailure !== undefined) {
      return issueFailure;
    }

    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment-source clear inputs were not valid.",
        `Validation issue: ${issue.code}`,
      ],
    });
  }

  if (associationResult.noOp) {
    return commandEnvironmentSourceNoopFailure("clear");
  }

  if (associationResult.plan === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.library.invalid",
      stderr: [
        "Command environment-source clear plan was not generated.",
        "Please retry the command.",
      ],
    });
  }

  const updatedLibraryResult = applyEnvironmentSourceAssociationPlan(
    loadResult.value.library,
    associationResult.plan.commandId,
    associationResult.plan.patch,
  );
  if (!updatedLibraryResult.ok) {
    return updatedLibraryResult.value;
  }

  const saveResult = await saveCliCommandLibrary({
    storagePath,
    snapshot: {
      ...loadResult.value,
      library: updatedLibraryResult.value,
    },
  });

  if (!saveResult.ok) {
    return storageFailureToCliResult(saveResult, "save");
  }

  return cliSuccess({
    commandName: "command",
    issueCode: "cli.command.environment-source.clear.ok",
    stdout: [
      "Cleared command environment source.",
      `Command ID: ${associationResult.plan.commandId}`,
    ],
  });
}

function validateCommandWorkspaceSetInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateStoragePath(input.storagePath, "set", usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.required",
      stderr: [
        "Command workspace set requires an explicit command id.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.blank",
      stderr: [
        "Command workspace set command id must not be blank.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command workspace set command id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  if (input.workspaceId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace-id.required",
      stderr: [
        "Command workspace set requires an explicit workspace id.",
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.workspace-id.blank",
      stderr: [
        "Command workspace set workspace id must not be blank.",
        usage,
      ],
    });
  }

  if (input.workspaceId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command workspace set workspace id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.workspaceId],
    });
  }

  return undefined;
}

function validateCommandWorkspaceClearInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateStoragePath(input.storagePath, "clear", usage);
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  if (input.commandId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.required",
      stderr: [
        "Command workspace clear requires an explicit command id.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.blank",
      stderr: [
        "Command workspace clear command id must not be blank.",
        usage,
      ],
    });
  }

  if (input.commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command workspace clear command id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.commandId],
    });
  }

  return undefined;
}

function validateCommandTagsMutationInput(
  input: CreateCommandResultInput,
  action: "set" | "add" | "remove",
  usage: string,
): CliResult | undefined {
  const storageFailure = validateCommandTagsStoragePath(
    input.storagePath,
    action,
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  const commandIdFailure = validateCommandTagsCommandId(
    input.commandId,
    action,
    usage,
  );
  if (commandIdFailure !== undefined) {
    return commandIdFailure;
  }

  if (input.tagIds === undefined || input.tagIds.length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.tag-id.required",
      stderr: [
        `Command tags ${action} requires one or more explicit tag ids.`,
        usage,
      ],
    });
  }

  for (const tagId of input.tagIds) {
    if (tagId.trim().length === 0) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.tag-id.blank",
        stderr: [
          `Command tags ${action} tag ids must not be blank.`,
          usage,
        ],
      });
    }

    if (tagId.trim().startsWith("-")) {
      return cliFailure({
        commandName: "command",
        issueCode: "cli.argument.unknown",
        stderr: [
          `Flags are not supported for command tags ${action} tag ids.`,
          usage,
          "Run `cmdry --help` or `commandary --help` for available commands.",
        ],
        unknownArguments: [tagId],
      });
    }
  }

  return undefined;
}

function validateCommandTagsClearInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateCommandTagsStoragePath(
    input.storagePath,
    "clear",
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  return validateCommandTagsCommandId(input.commandId, "clear", usage);
}

function validateCommandTagsCommandId(
  commandId: string | undefined,
  action: "set" | "add" | "remove" | "clear",
  usage: string,
): CliResult | undefined {
  if (commandId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.required",
      stderr: [
        `Command tags ${action} requires an explicit command id.`,
        usage,
      ],
    });
  }

  if (commandId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.blank",
      stderr: [
        `Command tags ${action} command id must not be blank.`,
        usage,
      ],
    });
  }

  if (commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command tags ${action} command id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [commandId],
    });
  }

  return undefined;
}

function validateCommandTagsStoragePath(
  storagePath: unknown,
  action: "set" | "add" | "remove" | "clear",
  usage: string,
): CliResult | undefined {
  if (storagePath === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.required",
      stderr: [
        `Command tags ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (typeof storagePath !== "string") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.failed",
      stderr: [
        `Command tags ${action} storage path must be a string.`,
        usage,
      ],
    });
  }

  if (storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.blank",
      stderr: [
        `Command tags ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command tags ${action} storage path.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [storagePath],
    });
  }

  return undefined;
}

function validateStoragePath(
  storagePath: unknown,
  action: "set" | "clear",
  usage: string,
): CliResult | undefined {
  if (storagePath === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.required",
      stderr: [
        `Command workspace ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (typeof storagePath !== "string") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.failed",
      stderr: [
        `Command workspace ${action} storage path must be a string.`,
        usage,
      ],
    });
  }

  if (storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.blank",
      stderr: [
        `Command workspace ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command workspace ${action} storage path.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [storagePath],
    });
  }

  return undefined;
}

function validateCommandEnvironmentSetInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateCommandEnvironmentStoragePath(
    input.storagePath,
    "set",
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  const commandIdFailure = validateCommandEnvironmentCommandId(
    input.commandId,
    "set",
    usage,
  );
  if (commandIdFailure !== undefined) {
    return commandIdFailure;
  }

  if (input.environmentId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.environment-id.required",
      stderr: [
        "Command environment set requires an explicit environment id.",
        usage,
      ],
    });
  }

  if (input.environmentId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.environment-id.blank",
      stderr: [
        "Command environment set environment id must not be blank.",
        usage,
      ],
    });
  }

  if (input.environmentId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command environment set environment id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.environmentId],
    });
  }

  return undefined;
}

function validateCommandEnvironmentClearInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateCommandEnvironmentStoragePath(
    input.storagePath,
    "clear",
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  return validateCommandEnvironmentCommandId(input.commandId, "clear", usage);
}

function validateCommandEnvironmentCommandId(
  commandId: string | undefined,
  action: "set" | "clear",
  usage: string,
): CliResult | undefined {
  if (commandId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.required",
      stderr: [
        `Command environment ${action} requires an explicit command id.`,
        usage,
      ],
    });
  }

  if (commandId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.blank",
      stderr: [
        `Command environment ${action} command id must not be blank.`,
        usage,
      ],
    });
  }

  if (commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command environment ${action} command id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [commandId],
    });
  }

  return undefined;
}

function validateCommandEnvironmentStoragePath(
  storagePath: unknown,
  action: "set" | "clear",
  usage: string,
): CliResult | undefined {
  if (storagePath === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.required",
      stderr: [
        `Command environment ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (typeof storagePath !== "string") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.failed",
      stderr: [
        `Command environment ${action} storage path must be a string.`,
        usage,
      ],
    });
  }

  if (storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.blank",
      stderr: [
        `Command environment ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command environment ${action} storage path.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [storagePath],
    });
  }

  return undefined;
}

function validateCommandEnvironmentSourceSetInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateCommandEnvironmentSourceStoragePath(
    input.storagePath,
    "set",
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  const commandIdFailure = validateCommandEnvironmentSourceCommandId(
    input.commandId,
    "set",
    usage,
  );
  if (commandIdFailure !== undefined) {
    return commandIdFailure;
  }

  if (input.environmentSourceId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.environment-source-id.required",
      stderr: [
        "Command environment-source set requires an explicit source id.",
        usage,
      ],
    });
  }

  if (input.environmentSourceId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.environment-source-id.blank",
      stderr: [
        "Command environment-source set source id must not be blank.",
        usage,
      ],
    });
  }

  if (input.environmentSourceId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        "Flags are not supported for command environment-source set source id.",
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [input.environmentSourceId],
    });
  }

  return undefined;
}

function validateCommandEnvironmentSourceClearInput(
  input: CreateCommandResultInput,
  usage: string,
): CliResult | undefined {
  const storageFailure = validateCommandEnvironmentSourceStoragePath(
    input.storagePath,
    "clear",
    usage,
  );
  if (storageFailure !== undefined) {
    return storageFailure;
  }

  return validateCommandEnvironmentSourceCommandId(
    input.commandId,
    "clear",
    usage,
  );
}

function validateCommandEnvironmentSourceCommandId(
  commandId: string | undefined,
  action: "set" | "clear",
  usage: string,
): CliResult | undefined {
  if (commandId === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.required",
      stderr: [
        `Command environment-source ${action} requires an explicit command id.`,
        usage,
      ],
    });
  }

  if (commandId.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.command-id.blank",
      stderr: [
        `Command environment-source ${action} command id must not be blank.`,
        usage,
      ],
    });
  }

  if (commandId.trim().startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command environment-source ${action} command id.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [commandId],
    });
  }

  return undefined;
}

function validateCommandEnvironmentSourceStoragePath(
  storagePath: unknown,
  action: "set" | "clear",
  usage: string,
): CliResult | undefined {
  if (storagePath === undefined) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.required",
      stderr: [
        `Command environment-source ${action} requires an explicit storage path.`,
        usage,
      ],
    });
  }

  if (typeof storagePath !== "string") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.failed",
      stderr: [
        `Command environment-source ${action} storage path must be a string.`,
        usage,
      ],
    });
  }

  if (storagePath.trim().length === 0) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage-path.blank",
      stderr: [
        `Command environment-source ${action} storage path must not be blank.`,
        usage,
      ],
    });
  }

  if (storagePath.startsWith("-")) {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.argument.unknown",
      stderr: [
        `Flags are not supported for command environment-source ${action} storage path.`,
        usage,
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      unknownArguments: [storagePath],
    });
  }

  return undefined;
}

function inputFailureFreeCommandWorkspaceSet(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
  readonly workspaceId: string;
} {
  if (
    input.storagePath === undefined ||
    input.commandId === undefined ||
    input.workspaceId === undefined
  ) {
    throw new Error(
      "Command workspace set input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
    workspaceId: input.workspaceId,
  };
}

function inputFailureFreeCommandWorkspaceClear(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
} {
  if (input.storagePath === undefined || input.commandId === undefined) {
    throw new Error(
      "Command workspace clear input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
  };
}

function inputFailureFreeCommandTagsMutation(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
  readonly tagIds: readonly string[];
} {
  if (
    input.storagePath === undefined ||
    input.commandId === undefined ||
    input.tagIds === undefined
  ) {
    throw new Error(
      "Command tags mutation input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
    tagIds: input.tagIds,
  };
}

function inputFailureFreeCommandTagsClear(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
} {
  if (input.storagePath === undefined || input.commandId === undefined) {
    throw new Error(
      "Command tags clear input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
  };
}

function inputFailureFreeCommandEnvironmentSet(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
  readonly environmentId: string;
} {
  if (
    input.storagePath === undefined ||
    input.commandId === undefined ||
    input.environmentId === undefined
  ) {
    throw new Error(
      "Command environment set input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
    environmentId: input.environmentId,
  };
}

function inputFailureFreeCommandEnvironmentClear(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
} {
  if (input.storagePath === undefined || input.commandId === undefined) {
    throw new Error(
      "Command environment clear input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
  };
}

function inputFailureFreeCommandEnvironmentSourceSet(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
  readonly environmentSourceId: string;
} {
  if (
    input.storagePath === undefined ||
    input.commandId === undefined ||
    input.environmentSourceId === undefined
  ) {
    throw new Error(
      "Command environment-source set input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
    environmentSourceId: input.environmentSourceId,
  };
}

function inputFailureFreeCommandEnvironmentSourceClear(
  input: CreateCommandResultInput,
): {
  readonly storagePath: string;
  readonly commandId: string;
} {
  if (input.storagePath === undefined || input.commandId === undefined) {
    throw new Error(
      "Command environment-source clear input must be normalized after validation.",
    );
  }

  return {
    storagePath: input.storagePath,
    commandId: input.commandId,
  };
}

function commandMetadataAssociationFailure(
  issue: CommandMetadataAssociationIssue,
  action: "set" | "clear",
): CliResult | undefined {
  switch (issue.code) {
    case "command_metadata_association.command_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command-id.invalid",
        stderr: [
          `Command workspace ${action} command id is not valid.`,
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.command.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command workspace ${action} command was not found in the command library.`,
          "Please retry with a valid command id.",
        ],
      });
    case "command_metadata_association.workspace_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.workspace-id.invalid",
        stderr: [
          "Command workspace set workspace id is not valid.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.workspace.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.workspace.missing",
        stderr: [
          "Command workspace set target workspace was not found in the command library.",
          "Use an existing workspace id from the selected storage file.",
        ],
      });
    case "command_metadata_association.library.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command library is not valid for workspace association planning.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.intent.unsupported":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    default:
      return undefined;
  }
}

function commandEnvironmentAssociationFailure(
  issue: CommandMetadataAssociationIssue,
  action: "set" | "clear",
): CliResult | undefined {
  switch (issue.code) {
    case "command_metadata_association.command_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command-id.invalid",
        stderr: [
          `Command environment ${action} command id is not valid.`,
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.command.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command environment ${action} command was not found in the command library.`,
          "Please retry with a valid command id.",
        ],
      });
    case "command_metadata_association.environment_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.environment-id.invalid",
        stderr: [
          "Command environment set environment id is not valid.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.environment.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.environment.missing",
        stderr: [
          "Command environment set target environment was not found in the command library.",
          "Use an existing environment id from the selected storage file.",
        ],
      });
    case "command_metadata_association.library.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command library is not valid for environment association planning.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.intent.unsupported":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    default:
      return undefined;
  }
}

function commandTagsAssociationFailure(
  issue: CommandMetadataAssociationIssue,
  action: "set" | "add" | "remove" | "clear",
): CliResult | undefined {
  switch (issue.code) {
    case "command_metadata_association.command_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command-id.invalid",
        stderr: [
          `Command tags ${action} command id is not valid.`,
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.command.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command tags ${action} command was not found in the command library.`,
          "Please retry with a valid command id.",
        ],
      });
    case "command_metadata_association.tag_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.tag-id.invalid",
        stderr: [
          `Command tags ${action} tag id is not valid.`,
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.tag.duplicate":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.tag.duplicate",
        stderr: [
          `Command tags ${action} includes duplicate tag ids after normalization.`,
          "No command library update was performed.",
        ],
      });
    case "command_metadata_association.tag.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.tag.missing",
        stderr: [
          `Command tags ${action} target tag was not found in the command library.`,
          "Use existing tag ids from the selected storage file.",
        ],
      });
    case "command_metadata_association.library.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command library is not valid for tag association planning.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.intent.unsupported":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    default:
      return undefined;
  }
}

function commandEnvironmentSourceAssociationFailure(
  issue: CommandMetadataAssociationIssue,
  action: "set" | "clear",
): CliResult | undefined {
  switch (issue.code) {
    case "command_metadata_association.command_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command-id.invalid",
        stderr: [
          `Command environment-source ${action} command id is not valid.`,
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.command.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command environment-source ${action} command was not found in the command library.`,
          "Please retry with a valid command id.",
        ],
      });
    case "command_metadata_association.environment_source_id.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.environment-source-id.invalid",
        stderr: [
          "Command environment-source set source id is not valid.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.environment_source.missing":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.environment-source.missing",
        stderr: [
          "Command environment-source set target source was not found in the command library.",
          "Use an existing environment source id from the selected storage file.",
        ],
      });
    case "command_metadata_association.library.invalid":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.library.invalid",
        stderr: [
          "Command library is not valid for environment-source association planning.",
          `Validation issue: ${issue.code}`,
        ],
      });
    case "command_metadata_association.intent.unsupported":
      return cliFailure({
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        stderr: [
          "Command subcommand is not supported.",
          COMMAND_USAGE_OUTPUT,
        ],
      });
    default:
      return undefined;
  }
}

function commandTagsNoopFailure(
  action: "set" | "add" | "remove" | "clear",
): CliResult {
  const actionMessage = (() => {
    switch (action) {
      case "set":
        return "Command tag associations are already set as requested.";
      case "add":
        return "Command tag associations already include the requested tag ids.";
      case "remove":
        return "Command tag associations do not include the requested tag ids.";
      case "clear":
        return "Command tag associations are already cleared.";
    }
  })();

  return cliFailure({
    commandName: "command",
    issueCode: "cli.command.tags.noop",
    stderr: [
      actionMessage,
      "No command library update was needed.",
    ],
  });
}

function commandEnvironmentNoopFailure(action: "set" | "clear"): CliResult {
  return cliFailure({
    commandName: "command",
    issueCode: "cli.command.environment.noop",
    stderr: [
      action === "set"
        ? "Command environment association is already set as requested."
        : "Command environment association is already cleared.",
      "No command library update was needed.",
    ],
  });
}

function commandEnvironmentSourceNoopFailure(action: "set" | "clear"): CliResult {
  return cliFailure({
    commandName: "command",
    issueCode: "cli.command.environment-source.noop",
    stderr: [
      action === "set"
        ? "Command environment source association is already set as requested."
        : "Command environment source association is already cleared.",
      "No command library update was needed.",
    ],
  });
}

function applyWorkspaceAssociationPlan(
  library: CommandLibrary,
  commandId: string,
  patch: {
    readonly workspace?:
      | {
          readonly workspaceId: string;
          readonly label?: string;
        }
      | null;
  },
): { readonly ok: true; readonly value: CommandLibrary } | {
  readonly ok: false;
  readonly value: CliResult;
} {
  const selectedIndex = library.commands.findIndex(
    (command) => command.id === commandId,
  );

  if (selectedIndex === -1) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command workspace operation could not resolve ${commandId} after planning.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const selectedCommand = library.commands[selectedIndex];
  if (selectedCommand === undefined) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command workspace operation could not resolve ${commandId}.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const updatedCommand = applyWorkspacePatch(selectedCommand, patch);
  const updatedLibrary = defineCommandLibrary({
    ...library,
    commands: library.commands.map((command, index) =>
      index === selectedIndex ? updatedCommand : command,
    ),
  });

  const validationFailure = validateUpdatedCommandLibrary(updatedLibrary);
  if (validationFailure !== undefined) {
    return {
      ok: false,
      value: validationFailure,
    };
  }

  return {
    ok: true,
    value: updatedLibrary,
  };
}

function applyWorkspacePatch(
  command: CommandRecord,
  patch: {
    readonly workspace?:
      | {
          readonly workspaceId: string;
          readonly label?: string;
        }
      | null;
  },
): CommandRecord {
  if (patch.workspace === undefined) {
    return command;
  }

  if (patch.workspace === null) {
    const { workspace, ...rest } = command;
    return rest as CommandRecord;
  }

  return {
    ...command,
    workspace: {
      workspaceId: patch.workspace.workspaceId,
      ...(patch.workspace.label === undefined
        ? {}
        : {
            label: patch.workspace.label,
          }),
    },
  };
}

function applyTagsAssociationPlan(
  library: CommandLibrary,
  commandId: string,
  patch: {
    readonly tags?: CommandRecord["tags"];
  },
): { readonly ok: true; readonly value: CommandLibrary } | {
  readonly ok: false;
  readonly value: CliResult;
} {
  const selectedIndex = library.commands.findIndex(
    (command) => command.id === commandId,
  );

  if (selectedIndex === -1) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command tags operation could not resolve ${commandId} after planning.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const selectedCommand = library.commands[selectedIndex];
  if (selectedCommand === undefined) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command tags operation could not resolve ${commandId}.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const updatedCommand = applyTagsPatch(selectedCommand, patch);
  const updatedLibrary = defineCommandLibrary({
    ...library,
    commands: library.commands.map((command, index) =>
      index === selectedIndex ? updatedCommand : command,
    ),
  });

  const validationFailure = validateUpdatedCommandLibrary(updatedLibrary);
  if (validationFailure !== undefined) {
    return {
      ok: false,
      value: validationFailure,
    };
  }

  return {
    ok: true,
    value: updatedLibrary,
  };
}

function applyTagsPatch(
  command: CommandRecord,
  patch: {
    readonly tags?: CommandRecord["tags"];
  },
): CommandRecord {
  if (patch.tags === undefined) {
    return command;
  }

  return {
    ...command,
    tags: [...patch.tags],
  };
}

function applyEnvironmentAssociationPlan(
  library: CommandLibrary,
  commandId: string,
  patch: {
    readonly environment?: CommandRecord["environment"] | null;
  },
): { readonly ok: true; readonly value: CommandLibrary } | {
  readonly ok: false;
  readonly value: CliResult;
} {
  const selectedIndex = library.commands.findIndex(
    (command) => command.id === commandId,
  );

  if (selectedIndex === -1) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command environment operation could not resolve ${commandId} after planning.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const selectedCommand = library.commands[selectedIndex];
  if (selectedCommand === undefined) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command environment operation could not resolve ${commandId}.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const updatedCommand = applyEnvironmentPatch(selectedCommand, patch);
  const updatedLibrary = defineCommandLibrary({
    ...library,
    commands: library.commands.map((command, index) =>
      index === selectedIndex ? updatedCommand : command,
    ),
  });

  const validationFailure = validateUpdatedCommandLibrary(updatedLibrary);
  if (validationFailure !== undefined) {
    return {
      ok: false,
      value: validationFailure,
    };
  }

  return {
    ok: true,
    value: updatedLibrary,
  };
}

function applyEnvironmentPatch(
  command: CommandRecord,
  patch: {
    readonly environment?: CommandRecord["environment"] | null;
  },
): CommandRecord {
  if (patch.environment === undefined) {
    return command;
  }

  if (patch.environment === null) {
    const { environment, ...rest } = command;
    return rest as CommandRecord;
  }

  return {
    ...command,
    environment: patch.environment,
  };
}

function applyEnvironmentSourceAssociationPlan(
  library: CommandLibrary,
  commandId: string,
  patch: {
    readonly environmentSource?: CommandRecord["environmentSource"] | null;
  },
): { readonly ok: true; readonly value: CommandLibrary } | {
  readonly ok: false;
  readonly value: CliResult;
} {
  const selectedIndex = library.commands.findIndex(
    (command) => command.id === commandId,
  );

  if (selectedIndex === -1) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command environment-source operation could not resolve ${commandId} after planning.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const selectedCommand = library.commands[selectedIndex];
  if (selectedCommand === undefined) {
    return {
      ok: false,
      value: cliFailure({
        commandName: "command",
        issueCode: "cli.command.command.not-found",
        stderr: [
          `Command environment-source operation could not resolve ${commandId}.`,
          "No command library update was performed.",
        ],
      }),
    };
  }

  const updatedCommand = applyEnvironmentSourcePatch(selectedCommand, patch);
  const updatedLibrary = defineCommandLibrary({
    ...library,
    commands: library.commands.map((command, index) =>
      index === selectedIndex ? updatedCommand : command,
    ),
  });

  const validationFailure = validateUpdatedCommandLibrary(updatedLibrary);
  if (validationFailure !== undefined) {
    return {
      ok: false,
      value: validationFailure,
    };
  }

  return {
    ok: true,
    value: updatedLibrary,
  };
}

function applyEnvironmentSourcePatch(
  command: CommandRecord,
  patch: {
    readonly environmentSource?: CommandRecord["environmentSource"] | null;
  },
): CommandRecord {
  if (patch.environmentSource === undefined) {
    return command;
  }

  if (patch.environmentSource === null) {
    const { environmentSource, ...rest } = command;
    return rest as CommandRecord;
  }

  return {
    ...command,
    environmentSource: patch.environmentSource,
  };
}

function validateUpdatedCommandLibrary(
  library: CommandLibrary,
): CliResult | undefined {
  const validation = validateCommandLibrary(library);
  if (validation.valid) {
    return undefined;
  }

  return cliFailure({
    commandName: "command",
    issueCode: "cli.command.library.invalid",
    stderr: [
      "Updated command library is not valid.",
      `Validation issue: ${validation.issues[0]?.code ?? "unknown"}`,
    ],
  });
}

function formatTagIds(tagIds: readonly string[]): string {
  return tagIds.join(", ");
}

function storageFailureToCliResult(
  result: StorageResult<CommandLibraryStorageSnapshot>,
  operation: "load" | "save",
): CliResult {
  if (result.ok) {
    throw new Error("Storage failure mapper received a successful result.");
  }

  if (result.error.code === "storage.not-initialized") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.not-initialized",
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.snapshot.invalid") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  if (result.error.code === "storage.migration.required") {
    return cliFailure({
      commandName: "command",
      issueCode: "cli.command.storage.migration-required",
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        `Storage error: ${result.error.code}`,
      ],
    });
  }

  return cliFailure({
    commandName: "command",
    issueCode: "cli.command.storage.failed",
    stderr: [
      operation === "load"
        ? "Unable to load command metadata at the provided storage path."
        : "Unable to save command metadata at the provided storage path.",
      `Storage error: ${result.error.code}`,
    ],
  });
}

function isCommandWorkspaceSubcommand(
  value: string,
): value is CommandWorkspaceSubcommand {
  return (COMMAND_WORKSPACE_SUBCOMMANDS as readonly string[]).includes(value);
}

function isCommandTagsSubcommand(
  value: string,
): value is CommandTagsSubcommand {
  return (COMMAND_TAGS_SUBCOMMANDS as readonly string[]).includes(value);
}

function isCommandEnvironmentSubcommand(
  value: string,
): value is CommandEnvironmentSubcommand {
  return (COMMAND_ENVIRONMENT_SUBCOMMANDS as readonly string[]).includes(value);
}

function isCommandEnvironmentSourceSubcommand(
  value: string,
): value is CommandEnvironmentSourceSubcommand {
  return (
    COMMAND_ENVIRONMENT_SOURCE_SUBCOMMANDS as readonly string[]
  ).includes(value);
}
