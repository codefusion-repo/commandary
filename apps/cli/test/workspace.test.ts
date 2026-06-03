import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  defaultStorageSensitiveDataPolicy,
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineEnvironmentSource,
  defineLocalStorageReference,
  defineTag,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import type { CommandLibraryStorageSnapshot } from "@commandary/core";
import {
  HELP_LINES,
  WORKSPACE_CREATE_USAGE_OUTPUT,
  WORKSPACE_DELETE_USAGE_OUTPUT,
  WORKSPACE_EDIT_USAGE_OUTPUT,
  WORKSPACE_LIST_USAGE_OUTPUT,
  WORKSPACE_SHOW_USAGE_OUTPUT,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  loadCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-workspace");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli workspace command", () => {
  it("routes cmdry workspace create with explicit storage path and creates a normalized workspace", async () => {
    const storagePath = nextStorageFilePath("cmdry-create");
    await initializeCliCommandLibrary({ storagePath });

    const argv = [
      "workspace",
      "create",
      storagePath,
      " Workspace:API ",
      " API Service ",
    ];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const storedSnapshot = await readStoredSnapshot(storagePath);
    const loadResult = await loadCliCommandLibrary({ storagePath });

    expect(parsed).toEqual({
      ok: true,
      commandName: "workspace",
      source: "command",
      rawArguments: argv,
      workspaceSubcommand: "create",
      storagePath,
      workspaceId: " Workspace:API ",
      workspaceName: " API Service ",
    });
    expect(result).toEqual({
      success: true,
      commandName: "workspace",
      issueCode: "cli.workspace.create.ok",
      stdout: [
        "Created workspace.",
        "Workspace ID: workspace:api",
        "Name: API Service",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(storedSnapshot).toMatchObject({
      kind: "command-library-storage-snapshot",
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      library: {
        workspaces: [
          {
            id: "workspace:api",
            name: "API Service",
          },
        ],
      },
      sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
    });
    expect(loadResult).toMatchObject({
      ok: true,
      value: storedSnapshot,
    });
    expectSafeWorkspaceOutput(result.stdout.join("\n"));
  });

  it("uses the same runCli internals for commandary workspace create behavior", async () => {
    const storagePath = nextStorageFilePath("commandary-create");
    await initializeCliCommandLibrary({ storagePath });

    const result = await runCli([
      "workspace",
      "create",
      storagePath,
      "workspace:web",
      "Web",
    ]);

    expect(result).toMatchObject({
      success: true,
      commandName: "workspace",
      issueCode: "cli.workspace.create.ok",
      exitCode: 0,
    });
    expect((await readStoredSnapshot(storagePath)).library.workspaces).toEqual([
      {
        id: "workspace:web",
        name: "Web",
      },
    ]);
  });

  it("fails safely when workspace command or subcommand input is unsupported", async () => {
    expect(await runCli(["workspace"])).toEqual({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.subcommand.required",
      stdout: [],
      stderr: [
        "Workspace requires a subcommand.",
        "Usage: cmdry workspace <create|list|show|edit|delete> ...",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["workspace", "unknown"])).toMatchObject({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.subcommand.unsupported",
      exitCode: 1,
    });
  });

  it("create rejects missing, blank, invalid, and duplicate input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("create-validation");
    await initializeCliCommandLibrary({ storagePath });

    const missingCases = [
      {
        argv: ["workspace", "create"],
        issueCode: "cli.workspace.storage-path.required",
        stderr: [
          "Workspace create requires an explicit storage path.",
          WORKSPACE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "create", storagePath],
        issueCode: "cli.workspace.workspace-id.required",
        stderr: [
          "Workspace create requires an explicit workspace id.",
          WORKSPACE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "create", storagePath, "workspace:api"],
        issueCode: "cli.workspace.name.required",
        stderr: [
          "Workspace create requires an explicit workspace name.",
          WORKSPACE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "create", "   ", "workspace:api", "API"],
        issueCode: "cli.workspace.storage-path.blank",
        stderr: [
          "Workspace create storage path must not be blank.",
          WORKSPACE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "create", storagePath, "   ", "API"],
        issueCode: "cli.workspace.workspace-id.blank",
        stderr: [
          "Workspace create id must not be blank.",
          WORKSPACE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "create", storagePath, "workspace:api", "   "],
        issueCode: "cli.workspace.name.blank",
        stderr: [
          "Workspace create name must not be blank.",
          WORKSPACE_CREATE_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of missingCases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "workspace",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }

    const beforeInvalid = await readFile(storagePath, "utf8");
    const invalidId = await runCli([
      "workspace",
      "create",
      storagePath,
      "workspace/api",
      "API",
    ]);
    expect(invalidId).toMatchObject({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.workspace-id.invalid",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeInvalid);

    await runCli([
      "workspace",
      "create",
      storagePath,
      "workspace:api",
      "API",
    ]);
    const beforeDuplicate = await readFile(storagePath, "utf8");
    const duplicate = await runCli([
      "workspace",
      "create",
      storagePath,
      " Workspace:API ",
      "API Duplicate",
    ]);
    const afterDuplicate = await readFile(storagePath, "utf8");

    expect(duplicate).toEqual({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.workspace.duplicate",
      stdout: [],
      stderr: [
        "Workspace ID already exists in the command library.",
        "Workspace create will not save duplicate workspace ids.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(afterDuplicate).toBe(beforeDuplicate);
  });

  it("list is read-only, preserves stored order, handles empty collections, and prints safe summaries only", async () => {
    const emptyStoragePath = nextStorageFilePath("list-empty");
    await initializeCliCommandLibrary({ storagePath: emptyStoragePath });
    const beforeEmptyList = await readFile(emptyStoragePath, "utf8");

    const emptyList = await runCli(["workspace", "list", emptyStoragePath]);

    expect(emptyList).toEqual({
      success: true,
      commandName: "workspace",
      issueCode: "cli.workspace.list.ok",
      stdout: [
        "Workspace count: 0",
        "No workspaces saved yet.",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(await readFile(emptyStoragePath, "utf8")).toBe(beforeEmptyList);

    const storagePath = nextStorageFilePath("list-order");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeList = await readFile(storagePath, "utf8");
    const result = await runCli(["workspace", "list", storagePath]);
    const afterList = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "workspace",
      issueCode: "cli.workspace.list.ok",
      stdout: [
        "Workspace count: 2",
        "- workspace:api - API",
        "  Description: Public API workspace",
        "- workspace:web - Web",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterList).toBe(beforeList);
    expectSafeWorkspaceOutput(outputText);
  });

  it("show is read-only, normalizes workspace id, fails for missing workspace, and does not print workspace context", async () => {
    const storagePath = nextStorageFilePath("show");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeShow = await readFile(storagePath, "utf8");

    const result = await runCli([
      "workspace",
      "show",
      storagePath,
      " Workspace:API ",
    ]);
    const missing = await runCli([
      "workspace",
      "show",
      storagePath,
      "workspace:missing",
    ]);
    const afterShow = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "workspace",
      issueCode: "cli.workspace.show.ok",
      stdout: [
        "Workspace ID: workspace:api",
        "Name: API",
        "Description: Public API workspace",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(missing).toMatchObject({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.workspace.not-found",
      exitCode: 1,
    });
    expect(afterShow).toBe(beforeShow);
    expectSafeWorkspaceOutput(outputText);
  });

  it("show and list reject missing explicit storage path and missing workspace id", async () => {
    expect(await runCli(["workspace", "list"])).toEqual({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.storage-path.required",
      stdout: [],
      stderr: [
        "Workspace list requires an explicit storage path.",
        WORKSPACE_LIST_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["workspace", "show"])).toMatchObject({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.storage-path.required",
      exitCode: 1,
    });
    expect(await runCli(["workspace", "show", "library.json"])).toEqual({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.workspace-id.required",
      stdout: [],
      stderr: [
        "Workspace show requires an explicit workspace id.",
        WORKSPACE_SHOW_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("edit updates the selected workspace name only and preserves id, context, and unrelated data", async () => {
    const storagePath = nextStorageFilePath("edit");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeEdit = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "workspace",
      "edit",
      storagePath,
      " Workspace:API ",
      " API Platform ",
    ]);
    const afterEdit = await readStoredSnapshot(storagePath);

    expect(result).toEqual({
      success: true,
      commandName: "workspace",
      issueCode: "cli.workspace.edit.ok",
      stdout: [
        "Updated workspace.",
        "Workspace ID: workspace:api",
        "Name: API Platform",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterEdit).toMatchObject({
      kind: beforeEdit.kind,
      storageVersion: beforeEdit.storageVersion,
      metadata: beforeEdit.metadata,
      sensitiveDataPolicy: beforeEdit.sensitiveDataPolicy,
      library: {
        id: beforeEdit.library.id,
        name: beforeEdit.library.name,
        description: beforeEdit.library.description,
        commands: beforeEdit.library.commands,
        tags: beforeEdit.library.tags,
        environments: beforeEdit.library.environments,
        environmentSources: beforeEdit.library.environmentSources,
        localStorage: beforeEdit.library.localStorage,
      },
    });
    expect(afterEdit.library.workspaces).toEqual([
      {
        ...beforeEdit.library.workspaces[0],
        name: "API Platform",
      },
      beforeEdit.library.workspaces[1],
    ]);
    expectSafeWorkspaceOutput(result.stdout.join("\n"));
  });

  it("edit rejects missing, blank, invalid, and missing-workspace input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("edit-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["workspace", "edit"],
        issueCode: "cli.workspace.storage-path.required",
      },
      {
        argv: ["workspace", "edit", storagePath],
        issueCode: "cli.workspace.workspace-id.required",
      },
      {
        argv: ["workspace", "edit", storagePath, "workspace:api"],
        issueCode: "cli.workspace.name.required",
      },
      {
        argv: ["workspace", "edit", storagePath, " ", "API"],
        issueCode: "cli.workspace.workspace-id.blank",
      },
      {
        argv: ["workspace", "edit", storagePath, "workspace:api", " "],
        issueCode: "cli.workspace.name.blank",
      },
      {
        argv: ["workspace", "edit", storagePath, "workspace/api", "API"],
        issueCode: "cli.workspace.workspace-id.invalid",
      },
      {
        argv: ["workspace", "edit", storagePath, "workspace:missing", "Missing"],
        issueCode: "cli.workspace.workspace.not-found",
      },
    ] as const;

    for (const { argv, issueCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "workspace",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("delete removes only the selected unreferenced workspace and preserves unrelated data", async () => {
    const storagePath = nextStorageFilePath("delete");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeDelete = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "workspace",
      "delete",
      storagePath,
      " Workspace:WEB ",
    ]);
    const afterDelete = await readStoredSnapshot(storagePath);

    expect(result).toEqual({
      success: true,
      commandName: "workspace",
      issueCode: "cli.workspace.delete.ok",
      stdout: [
        "Deleted workspace.",
        "Workspace ID: workspace:web",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterDelete).toMatchObject({
      kind: beforeDelete.kind,
      storageVersion: beforeDelete.storageVersion,
      metadata: beforeDelete.metadata,
      sensitiveDataPolicy: beforeDelete.sensitiveDataPolicy,
      library: {
        id: beforeDelete.library.id,
        name: beforeDelete.library.name,
        description: beforeDelete.library.description,
        commands: beforeDelete.library.commands,
        tags: beforeDelete.library.tags,
        environments: beforeDelete.library.environments,
        environmentSources: beforeDelete.library.environmentSources,
        localStorage: beforeDelete.library.localStorage,
      },
    });
    expect(afterDelete.library.workspaces).toEqual([
      beforeDelete.library.workspaces[0],
    ]);
    expectSafeWorkspaceOutput(result.stdout.join("\n"));
  });

  it("delete fails safely for missing workspace and blocks referenced workspace deletion without mutation", async () => {
    const storagePath = nextStorageFilePath("delete-blocked");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const beforeMissing = await readFile(storagePath, "utf8");
    const missing = await runCli([
      "workspace",
      "delete",
      storagePath,
      "workspace:missing",
    ]);
    expect(missing).toMatchObject({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.workspace.not-found",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeMissing);

    const beforeBlocked = await readFile(storagePath, "utf8");
    const blocked = await runCli([
      "workspace",
      "delete",
      storagePath,
      "workspace:api",
    ]);
    const afterBlocked = await readFile(storagePath, "utf8");
    const outputText = blocked.stderr.join("\n");

    expect(blocked).toEqual({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.workspace.referenced",
      stdout: [],
      stderr: [
        "Workspace is referenced by saved commands.",
        "Delete will not remove a referenced workspace.",
        "Referenced command IDs: command:deploy",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(afterBlocked).toBe(beforeBlocked);
    expect(outputText).toContain("command:deploy");
    expectSafeWorkspaceOutput(outputText);
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");

    const snapshot = await readStoredSnapshot(storagePath);
    expect(snapshot.library.commands[0]?.workspace).toEqual({
      workspaceId: "workspace:api",
      label: "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    });
  });

  it("delete rejects missing or invalid input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("delete-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["workspace", "delete"],
        issueCode: "cli.workspace.storage-path.required",
        stderr: [
          "Workspace delete requires an explicit storage path.",
          WORKSPACE_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "delete", storagePath],
        issueCode: "cli.workspace.workspace-id.required",
        stderr: [
          "Workspace delete requires an explicit workspace id.",
          WORKSPACE_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "delete", storagePath, " "],
        issueCode: "cli.workspace.workspace-id.blank",
        stderr: [
          "Workspace delete id must not be blank.",
          WORKSPACE_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["workspace", "delete", storagePath, "workspace/api"],
        issueCode: "cli.workspace.workspace-id.invalid",
        stderr: [
          "Workspace delete id is not valid.",
          WORKSPACE_DELETE_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "workspace",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("all workspace mutation commands preserve unrelated commands and metadata collections", async () => {
    const storagePath = nextStorageFilePath("preserve-all");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    await runCli([
      "workspace",
      "create",
      storagePath,
      "workspace:docs",
      "Docs",
    ]);
    await runCli([
      "workspace",
      "edit",
      storagePath,
      "workspace:docs",
      "Documentation",
    ]);
    const beforeDelete = await readStoredSnapshot(storagePath);
    await runCli([
      "workspace",
      "delete",
      storagePath,
      "workspace:docs",
    ]);
    const afterDelete = await readStoredSnapshot(storagePath);

    expect(afterDelete.library.commands).toEqual(beforeDelete.library.commands);
    expect(afterDelete.library.tags).toEqual(beforeDelete.library.tags);
    expect(afterDelete.library.environments).toEqual(
      beforeDelete.library.environments,
    );
    expect(afterDelete.library.environmentSources).toEqual(
      beforeDelete.library.environmentSources,
    );
    expect(afterDelete.library.localStorage).toEqual(
      beforeDelete.library.localStorage,
    );
    expect(afterDelete.sensitiveDataPolicy).toEqual(
      beforeDelete.sensitiveDataPolicy,
    );
  });

  it("fails safely for unsupported stored workspace shapes", async () => {
    const storagePath = nextStorageFilePath("unsupported-shape");
    const snapshot = createEmptyCliCommandLibrarySnapshot();
    await writeJson(storagePath, {
      ...snapshot,
      library: {
        ...snapshot.library,
        workspaces: [
          {
            id: "workspace:broken",
            name: "\u0000",
          },
        ],
      },
    });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli(["workspace", "list", storagePath]);

    expect(result).toMatchObject({
      success: false,
      commandName: "workspace",
      issueCode: "cli.workspace.storage.invalid",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeFailure);
    expectSafeWorkspaceOutput(result.stderr.join("\n"));
  });

  it("keeps out-of-scope metadata and execution commands unavailable", async () => {
    const unavailableCommands = [
      ["environment-source"],
      ["copy"],
      ["run"],
      ["import"],
      ["export"],
    ];

    for (const argv of unavailableCommands) {
      expect(await runCli(argv)).toMatchObject({
        success: false,
        commandName: "unknown",
        issueCode: "cli.command.unknown",
        exitCode: 1,
      });
    }

    expect(await runCli(["command", "environment"])).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.subcommand.required",
      exitCode: 1,
    });
    expect(await runCli(["list", "workspace", "storage.json"])).toMatchObject({
      success: false,
      commandName: "list",
      issueCode: "cli.list.workspace-id.required",
      exitCode: 1,
    });
    expect(await runCli(["search", "workspace", "storage.json", "api"]))
      .toMatchObject({
        success: false,
        commandName: "search",
        issueCode: "cli.search.query.required",
        exitCode: 1,
      });
    expect(await runCli(["environment", "source"])).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.source.subcommand.required",
      exitCode: 1,
    });
  });

  it("documents workspace commands in help without advertising deferred metadata or execution commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain(
      "  cmdry workspace create <storage-path> <workspace-id> <name>",
    );
    expect(helpText).toContain(
      "  commandary workspace create <storage-path> <workspace-id> <name>",
    );
    expect(helpText).toContain("  cmdry workspace list <storage-path>");
    expect(helpText).toContain(
      "  commandary workspace delete <storage-path> <workspace-id>",
    );
    expect(helpText).toContain(
      "  workspace  Manage workspace metadata with explicit storage paths.",
    );

    [
      "environment-source",
      "copy",
      "run",
      "import",
      "export",
      "secret",
    ].forEach((command) => {
      expect(helpText).not.toMatch(new RegExp(`^\\s+${command}\\s`, "m"));
    });
  });
});

function metadataRichSnapshot(): CommandLibraryStorageSnapshot {
  const apiWorkspace = defineWorkspace({
    id: "workspace:api",
    name: "API",
    description: "Public API workspace",
    context: "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
  });
  const webWorkspace = defineWorkspace({
    id: "workspace:web",
    name: "Web",
    context: "SHOULD_NOT_PRINT_WEB_CONTEXT",
  });
  const tag = defineTag({
    id: "tag:deploy",
    label: "SHOULD_NOT_PRINT_TAG_LABEL",
  });
  const environment = defineBaselineEnvironment("production");
  const environmentSource = defineEnvironmentSource({
    id: "source:manual-production",
    kind: "user-provided",
    label: "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_LABEL",
  });
  const variable = defineVariable({
    name: "SECRET_TOKEN",
    defaultValue: literalVariableDefault("SHOULD_NOT_PRINT_VARIABLE_DEFAULT"),
    sensitivity: sensitiveVariableMarker({
      label: "SHOULD_NOT_PRINT_SECRET_LABEL",
    }),
    prompt: variablePromptNeeded({
      label: "SHOULD_NOT_PRINT_PROMPT_LABEL",
    }),
  });
  const localStorage = defineLocalStorageReference({
    label: "Local library",
  });

  return defineCommandLibraryStorageSnapshot({
    library: defineCommandLibrary({
      id: "library:team",
      name: "Team command library",
      description: "Team-owned local commands.",
      commands: [
        defineCommand({
          id: "command:deploy",
          title: "Deploy",
          commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE",
          workspace: {
            workspaceId: apiWorkspace.id,
            label: "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
          },
          tags: [tag],
          environment,
          environmentSource,
          variables: [variable],
          sensitivity: {
            sensitiveVariableNames: [variable.name],
            notes: "SHOULD_NOT_PRINT_SECRET_REFERENCE",
          },
        }),
      ],
      workspaces: [apiWorkspace, webWorkspace],
      tags: [tag],
      environments: [environment],
      environmentSources: [environmentSource],
      localStorage,
    }),
    metadata: {
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      migration: {
        originalVersion: 1,
        appliedMigrations: [
          {
            migrationId: "storage.v1.no-op",
            sourceVersion: 1,
            targetVersion: 1,
            description: "No-op metadata entry.",
          },
        ],
      },
    },
  });
}

function expectSafeWorkspaceOutput(outputText: string): void {
  [
    "SHOULD_NOT_PRINT_TEMPLATE",
    "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
    "SHOULD_NOT_PRINT_WEB_CONTEXT",
    "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    "SHOULD_NOT_PRINT_TAG_LABEL",
    "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_LABEL",
    "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
    "SHOULD_NOT_PRINT_SECRET_LABEL",
    "SHOULD_NOT_PRINT_PROMPT_LABEL",
    "SHOULD_NOT_PRINT_SECRET_REFERENCE",
    "SECRET_TOKEN",
    "commandTemplate",
    "storageVersion",
    "sensitiveDataPolicy",
    "\"commands\"",
    "{",
    "}",
  ].forEach((unsafeOutput) => {
    expect(outputText).not.toContain(unsafeOutput);
  });
}

function nextStorageFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "library.json");
}

async function readStoredSnapshot(
  filePath: string,
): Promise<CommandLibraryStorageSnapshot> {
  return JSON.parse(
    await readFile(filePath, "utf8"),
  ) as CommandLibraryStorageSnapshot;
}

async function writeText(filePath: string, value: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, value, "utf8");
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeText(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
