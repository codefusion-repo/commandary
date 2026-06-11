import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  booleanOptionDefault,
  defaultStorageSensitiveDataPolicy,
  defineBaselineEnvironment,
  defineBooleanOption,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineEnvironmentSource,
  defineLocalStorageReference,
  defineSafetyMetadata,
  defineTag,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  optionPromptNotNeeded,
  sensitiveVariableMarker,
  variablePromptNeeded,
  variablePromptNotNeeded,
} from "@commandary/core";
import type { CommandLibraryStorageSnapshot } from "@commandary/core";
import {
  EDIT_USAGE_OUTPUT,
  HELP_LINES,
  VERSION_OUTPUT,
  createEditResult,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  loadCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-edit");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli edit command", () => {
  it("routes cmdry edit with explicit storage path and command data through runCli", async () => {
    const storagePath = nextStorageFilePath("cmdry");
    const replacementTemplate = "SHOULD_NOT_PRINT_UPDATED_TEMPLATE";
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
            }),
            defineCommand({
              id: "command:test",
              title: "Run tests",
              commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
            }),
          ],
        }),
      }),
    });

    const argv = [
      "edit",
      storagePath,
      "command:deploy",
      "Deploy production",
      replacementTemplate,
    ];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const storedSnapshot = await readStoredSnapshot(storagePath);
    const loadResult = await loadCliCommandLibrary({ storagePath });

    expect(parsed).toEqual({
      ok: true,
      commandName: "edit",
      source: "command",
      rawArguments: argv,
      storagePath,
      commandId: "command:deploy",
      title: "Deploy production",
      commandTemplate: replacementTemplate,
    });
    expect(result).toEqual({
      success: true,
      commandName: "edit",
      issueCode: "cli.edit.ok",
      stdout: [
        "Updated command.",
        "Command ID: command:deploy",
        "Title: Deploy production",
        "Detected placeholders: 0",
        "Variables: 0",
        "Variable defaults: 0",
        "Empty variable defaults: 0",
        "Sensitive variables: 0",
        "Options: 0",
        "Boolean options: 0",
        "Choice options: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(storedSnapshot.library.commands).toEqual([
      expect.objectContaining({
        id: "command:deploy",
        title: "Deploy production",
        commandTemplate: replacementTemplate,
      }),
      expect.objectContaining({
        id: "command:test",
        title: "Run tests",
        commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
      }),
    ]);
    expect(loadResult).toMatchObject({
      ok: true,
      value: storedSnapshot,
    });
    expect(result.stdout.join("\n")).not.toContain(replacementTemplate);
    expect(result.stdout.join("\n")).not.toContain(
      "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
    );
  });

  it("uses the same runCli internals for commandary edit behavior", async () => {
    const storagePath = nextStorageFilePath("commandary");
    await initializeCliCommandLibrary({ storagePath });
    await runCli([
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
    ]);

    const result = await runCli([
      "edit",
      storagePath,
      "command:test",
      "Run focused tests",
      "pnpm test -- --runInBand",
    ]);

    expect(result).toMatchObject({
      success: true,
      commandName: "edit",
      issueCode: "cli.edit.ok",
      exitCode: 0,
    });
    expect((await readStoredSnapshot(storagePath)).library.commands[0]).toMatchObject({
      id: "command:test",
      title: "Run focused tests",
      commandTemplate: "pnpm test -- --runInBand",
    });
  });

  it("replaces guided variables and options for the selected command after shared validation", async () => {
    const storagePath = nextStorageFilePath("guided-replace");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "deploy {{old_target}}",
              variables: [
                defineVariable({
                  name: "old_target",
                  defaultValue: literalVariableDefault("old"),
                  prompt: variablePromptNotNeeded,
                }),
              ],
            }),
            defineCommand({
              id: "command:test",
              title: "Run tests",
              commandTemplate: "pnpm test",
            }),
          ],
        }),
      }),
    });

    const result = await runCli(
      [
        "edit",
        storagePath,
        "command:deploy",
        "Deploy production",
        "deploy {{target}}",
      ],
      {
        guidedDefinitions: {
          variables: [
            defineVariable({
              name: "target",
              defaultValue: literalVariableDefault("SHOULD_NOT_PRINT_DEFAULT"),
              prompt: variablePromptNotNeeded,
            }),
          ],
          options: [
            defineBooleanOption({
              id: "dry_run",
              defaultValue: booleanOptionDefault(false),
              prompt: optionPromptNotNeeded,
            }),
          ],
        },
      },
    );
    const storedSnapshot = await readStoredSnapshot(storagePath);
    const editedCommand = storedSnapshot.library.commands[0];

    expect(result).toEqual({
      success: true,
      commandName: "edit",
      issueCode: "cli.edit.ok",
      stdout: [
        "Updated command.",
        "Command ID: command:deploy",
        "Title: Deploy production",
        "Detected placeholders: 1",
        "Variables: 1",
        "Variable defaults: 1",
        "Empty variable defaults: 0",
        "Sensitive variables: 0",
        "Options: 1",
        "Boolean options: 1",
        "Choice options: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(editedCommand).toMatchObject({
      id: "command:deploy",
      title: "Deploy production",
      variables: [
        expect.objectContaining({
          name: "target",
          defaultValue: { kind: "literal", value: "SHOULD_NOT_PRINT_DEFAULT" },
        }),
      ],
      options: [
        expect.objectContaining({
          id: "dry_run",
          defaultValue: { kind: "boolean", value: false },
        }),
      ],
      sensitivity: {
        sensitiveVariableNames: [],
      },
    });
    expect(editedCommand?.variables.map((variable) => variable.name)).not.toContain(
      "old_target",
    );
    expect(storedSnapshot.library.commands[1]).toMatchObject({
      id: "command:test",
      title: "Run tests",
      commandTemplate: "pnpm test",
    });
    expect(result.stdout.join("\n")).not.toContain("SHOULD_NOT_PRINT_DEFAULT");
    expect(result.stdout.join("\n")).not.toContain("target");
  });

  it("fails guided edit validation safely without mutating the selected command", async () => {
    const storagePath = nextStorageFilePath("guided-failure");
    const originalSnapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate: "pnpm deploy",
          }),
        ],
      }),
    });
    await saveCliCommandLibrary({ storagePath, snapshot: originalSnapshot });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await createEditResult({
      storagePath,
      commandId: "command:deploy",
      title: "Deploy invalid",
      commandTemplate: "deploy {{target}}",
      guidedDefinitions: {
        variables: [
          defineVariable({
            name: "target",
            prompt: variablePromptNotNeeded,
          }),
        ],
      },
    });
    const afterFailure = await readFile(storagePath, "utf8");

    expect(result).toMatchObject({
      success: false,
      commandName: "edit",
      issueCode: "cli.edit.command.invalid",
      stderr: expect.arrayContaining([
        "Validation issue: command.variable.prompt.not_needed.default_missing",
      ]),
    });
    expect(result.stderr.join("\n")).not.toContain("deploy {{target}}");
    expect(afterFailure).toBe(beforeFailure);
  });

  it("preserves command id, unrelated commands, non-definition command metadata, library metadata, and storage policy", async () => {
    const storagePath = nextStorageFilePath("metadata");
    const workspace = defineWorkspace({
      id: "workspace:api",
      name: "API",
      context: "project repository",
    });
    const tag = defineTag({ id: "tag:deploy", label: "deploy" });
    const environment = defineBaselineEnvironment("production");
    const environmentSource = defineEnvironmentSource({
      id: "source:manual-production",
      kind: "user-provided",
      label: "Manual production values",
    });
    const variable = defineVariable({
      name: "DEPLOY_TARGET",
      defaultValue: literalVariableDefault("production"),
      sensitivity: sensitiveVariableMarker({ label: "Target" }),
      prompt: variablePromptNeeded({ label: "Target environment" }),
    });
    const localStorage = defineLocalStorageReference({
      label: "Local library",
    });
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        description: "Team-owned local commands.",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate: "pnpm deploy",
            description: "Deploy service.",
            workspace: { workspaceId: workspace.id, label: "API service" },
            tags: [tag],
            environment,
            environmentSource,
            variables: [variable],
            sensitivity: {
              sensitiveVariableNames: [variable.name],
              notes: "Sensitive target marker.",
            },
            safety: defineSafetyMetadata({ notes: "Review before running." }),
          }),
          defineCommand({
            id: "command:test",
            title: "Run tests",
            commandTemplate: "pnpm test",
          }),
        ],
        workspaces: [workspace],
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
    await saveCliCommandLibrary({ storagePath, snapshot });
    const beforeEdit = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy production",
      "pnpm deploy production",
    ]);
    const afterEdit = await readStoredSnapshot(storagePath);

    expect(result).toMatchObject({
      success: true,
      commandName: "edit",
      issueCode: "cli.edit.ok",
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
        workspaces: beforeEdit.library.workspaces,
        tags: beforeEdit.library.tags,
        environments: beforeEdit.library.environments,
        environmentSources: beforeEdit.library.environmentSources,
        localStorage: beforeEdit.library.localStorage,
      },
    });
    expect(afterEdit.library.commands[0]).toEqual({
      ...beforeEdit.library.commands[0],
      title: "Deploy production",
      commandTemplate: "pnpm deploy production",
      variables: [],
      sensitivity: {
        sensitiveVariableNames: [],
      },
    });
    expect(afterEdit.library.commands[0]).not.toHaveProperty("options");
    expect(afterEdit.library.commands[0]?.id).toBe("command:deploy");
    expect(afterEdit.library.commands[1]).toEqual(beforeEdit.library.commands[1]);
  });

  it("prints command id and title only on success without sensitive command details", async () => {
    const storagePath = nextStorageFilePath("safe-output");
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate: "SHOULD_NOT_PRINT_OLD_TEMPLATE",
            description: "SHOULD_NOT_PRINT_DESCRIPTION",
            workspace: { workspaceId: "workspace:api" },
            tags: [
              defineTag({
                id: "tag:deploy",
                label: "SHOULD_NOT_PRINT_TAG_LABEL",
              }),
            ],
            environment: defineBaselineEnvironment("production"),
            environmentSource: defineEnvironmentSource({
              id: "source:manual-production",
              kind: "user-provided",
              label: "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
            }),
            variables: [
              defineVariable({
                name: "SECRET_TOKEN",
                defaultValue: literalVariableDefault(
                  "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
                ),
                sensitivity: sensitiveVariableMarker({
                  label: "SHOULD_NOT_PRINT_SECRET_LABEL",
                }),
                prompt: variablePromptNeeded({
                  label: "SHOULD_NOT_PRINT_PROMPT_LABEL",
                }),
              }),
            ],
            sensitivity: {
              sensitiveVariableNames: ["SECRET_TOKEN"],
              notes: "SHOULD_NOT_PRINT_SECRET_REFERENCE",
            },
          }),
          defineCommand({
            id: "command:test",
            title: "SHOULD_NOT_PRINT_UNRELATED_TITLE",
            commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
          }),
        ],
        workspaces: [
          defineWorkspace({
            id: "workspace:api",
            name: "API",
            context: "SHOULD_NOT_PRINT_WORKSPACE_PATH",
          }),
        ],
      }),
    });
    await saveCliCommandLibrary({ storagePath, snapshot });

    const result = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy safely",
      "SHOULD_NOT_PRINT_UPDATED_TEMPLATE",
    ]);
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "edit",
      issueCode: "cli.edit.ok",
      stdout: [
        "Updated command.",
        "Command ID: command:deploy",
        "Title: Deploy safely",
        "Detected placeholders: 0",
        "Variables: 0",
        "Variable defaults: 0",
        "Empty variable defaults: 0",
        "Sensitive variables: 0",
        "Options: 0",
        "Boolean options: 0",
        "Choice options: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
    [
      "SHOULD_NOT_PRINT_OLD_TEMPLATE",
      "SHOULD_NOT_PRINT_UPDATED_TEMPLATE",
      "SHOULD_NOT_PRINT_DESCRIPTION",
      "SHOULD_NOT_PRINT_TAG_LABEL",
      "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
      "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
      "SHOULD_NOT_PRINT_SECRET_LABEL",
      "SHOULD_NOT_PRINT_PROMPT_LABEL",
      "SHOULD_NOT_PRINT_SECRET_REFERENCE",
      "SHOULD_NOT_PRINT_UNRELATED_TITLE",
      "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
      "SHOULD_NOT_PRINT_WORKSPACE_PATH",
      "SECRET_TOKEN",
      "commandTemplate",
      "storageVersion",
      "sensitiveDataPolicy",
      "{",
      "}",
    ].forEach((sensitiveOutput) => {
      expect(outputText).not.toContain(sensitiveOutput);
    });
  });

  it("fails when required edit inputs are missing without mutating storage", async () => {
    const storagePath = nextStorageFilePath("missing-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["edit"],
        issueCode: "cli.edit.storage-path.required",
        stderr: [
          "Edit requires explicit storage path, command id, title, and command template.",
          EDIT_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["edit", storagePath],
        issueCode: "cli.edit.command-id.required",
        stderr: ["Edit requires an explicit command id.", EDIT_USAGE_OUTPUT],
      },
      {
        argv: ["edit", storagePath, "command:deploy"],
        issueCode: "cli.edit.title.required",
        stderr: ["Edit requires an explicit command title.", EDIT_USAGE_OUTPUT],
      },
      {
        argv: ["edit", storagePath, "command:deploy", "Deploy"],
        issueCode: "cli.edit.command-template.required",
        stderr: [
          "Edit requires an explicit command template.",
          EDIT_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "edit",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("fails when storage path, command id, title, or command template is blank", async () => {
    const storagePath = nextStorageFilePath("blank-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: [
          "edit",
          "   ",
          "command:deploy",
          "Deploy",
          "pnpm deploy",
        ],
        issueCode: "cli.edit.storage-path.blank",
        stderr: ["Edit storage path must not be blank.", EDIT_USAGE_OUTPUT],
      },
      {
        argv: ["edit", storagePath, "", "Deploy", "pnpm deploy"],
        issueCode: "cli.edit.command-id.blank",
        stderr: ["Edit command id must not be blank.", EDIT_USAGE_OUTPUT],
      },
      {
        argv: ["edit", storagePath, "   ", "Deploy", "pnpm deploy"],
        issueCode: "cli.edit.command-id.blank",
        stderr: ["Edit command id must not be blank.", EDIT_USAGE_OUTPUT],
      },
      {
        argv: ["edit", storagePath, "command:deploy", "   ", "pnpm deploy"],
        issueCode: "cli.edit.title.blank",
        stderr: ["Edit command title must not be blank.", EDIT_USAGE_OUTPUT],
      },
      {
        argv: ["edit", storagePath, "command:deploy", "Deploy", "   "],
        issueCode: "cli.edit.command-template.blank",
        stderr: ["Edit command template must not be blank.", EDIT_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "edit",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("rejects flag-like edit storage path arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-value");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_VALUE_PATH");

    const result = await runCli([
      "edit",
      "--storage-path",
      storagePath,
      "command:deploy",
      "Deploy",
      "SHOULD_NOT_PRINT_TEMPLATE",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "edit",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for edit: --storage-path. Use `cmdry edit <storage-path> <command-id> <title> <command-template>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--storage-path"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_VALUE_PATH",
    );
    expect(result.stderr.join("\n")).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");
  });

  it("rejects flag-like edit command id arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-command-id");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_COMMAND_ID_PATH");

    const result = await runCli([
      "edit",
      storagePath,
      "--command-id",
      "Deploy",
      "SHOULD_NOT_PRINT_TEMPLATE",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "edit",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for edit command id: --command-id. Use `cmdry edit <storage-path> <command-id> <title> <command-template>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--command-id"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_COMMAND_ID_PATH",
    );
    expect(result.stderr.join("\n")).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");
  });

  it("rejects extra edit arguments without printing extra content", async () => {
    const storagePath = nextStorageFilePath("extra-argument");
    await initializeCliCommandLibrary({ storagePath });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
      "SHOULD_NOT_PRINT_EXTRA_ARGUMENT",
    ]);
    const afterFailure = await readFile(storagePath, "utf8");

    expect(result).toEqual({
      success: false,
      commandName: "edit",
      issueCode: "cli.argument.unexpected",
      stdout: [],
      stderr: [
        "Unexpected extra argument for edit.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_PRINT_EXTRA_ARGUMENT",
    );
    expect(afterFailure).toBe(beforeFailure);
  });

  it("fails when the storage file is missing and suggests init first", async () => {
    const storagePath = nextStorageFilePath("missing-file");
    const result = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "edit",
      issueCode: "cli.edit.storage.not-initialized",
      stdout: [],
      stderr: [
        "Storage has not been initialized at the provided path.",
        "Run `cmdry init <storage-path>` first.",
        "Storage error: storage.not-initialized",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await fileExists(storagePath)).toBe(false);
  });

  it("fails when the storage file has invalid JSON without printing file contents", async () => {
    const storagePath = nextStorageFilePath("invalid-json");
    await writeText(storagePath, "{SHOULD_NOT_PRINT_FILE_CONTENTS");

    const result = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "edit",
      issueCode: "cli.edit.storage.invalid",
      stdout: [],
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        "Storage error: storage.snapshot.invalid",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_PRINT_FILE_CONTENTS",
    );
  });

  it("fails when the storage file has an unsupported storage version", async () => {
    const storagePath = nextStorageFilePath("future-version");
    await writeJson(storagePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION + 1,
    });

    const result = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "edit",
      issueCode: "cli.edit.storage.migration-required",
      stdout: [],
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        "Storage error: storage.migration.required",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("fails when command id does not exist without mutating storage or printing unrelated details", async () => {
    const storagePath = nextStorageFilePath("unknown-command");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:test",
              title: "SHOULD_NOT_PRINT_UNRELATED_TITLE",
              commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
            }),
          ],
        }),
      }),
    });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy",
      "SHOULD_NOT_PRINT_TEMPLATE",
    ]);
    const afterFailure = await readFile(storagePath, "utf8");
    const outputText = [...result.stdout, ...result.stderr].join("\n");

    expect(result).toEqual({
      success: false,
      commandName: "edit",
      issueCode: "cli.edit.command.not-found",
      stdout: [],
      stderr: [
        "Command ID was not found in the command library.",
        "Edit requires an explicit command id from the selected library.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TITLE");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TEMPLATE");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");
    expect(outputText).not.toContain("commandTemplate");
    expect(afterFailure).toBe(beforeFailure);
  });

  it("does not create default app data or read process.env for a storage path", async () => {
    const environmentStoragePath = nextStorageFilePath("environment");
    const defaultStoragePath = join(
      testRoot,
      "default-app-data",
      "commandary-library.json",
    );
    const previousStoragePath = process.env["COMMANDARY_STORAGE_PATH"];
    const previousDataHome = process.env["XDG_DATA_HOME"];
    await initializeCliCommandLibrary({ storagePath: environmentStoragePath });

    process.env["COMMANDARY_STORAGE_PATH"] = environmentStoragePath;
    process.env["XDG_DATA_HOME"] = dirname(defaultStoragePath);
    try {
      const result = await runCli(["edit"]);
      const environmentSnapshot = await readStoredSnapshot(
        environmentStoragePath,
      );

      expect(result).toMatchObject({
        success: false,
        commandName: "edit",
        issueCode: "cli.edit.storage-path.required",
        exitCode: 1,
      });
      expect(environmentSnapshot.library.commands).toEqual([]);
      expect(await fileExists(defaultStoragePath)).toBe(false);
    } finally {
      if (previousStoragePath === undefined) {
        delete process.env["COMMANDARY_STORAGE_PATH"];
      } else {
        process.env["COMMANDARY_STORAGE_PATH"] = previousStoragePath;
      }

      if (previousDataHome === undefined) {
        delete process.env["XDG_DATA_HOME"];
      } else {
        process.env["XDG_DATA_HOME"] = previousDataHome;
      }
    }
  });

  it("keeps deferred product commands unknown after edit is added", async () => {
    const deferredCommands = [
      "copy",
      "run",
      "import",
      "export",
      "secret",
    ];

    for (const command of deferredCommands) {
      expect(await runCli([command])).toMatchObject({
        success: false,
        commandName: "unknown",
        issueCode: "cli.command.unknown",
        exitCode: 1,
      });
    }
  });

  it("documents edit in help without advertising deferred product commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain(
      "  cmdry edit <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain(
      "  commandary edit <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain(
      "  edit       Replace one command's title and command template.",
    );

    [
      "copy",
      "run",
      "import",
      "export",
      "secret",
    ].forEach((command) => {
      expect(helpText).not.toMatch(new RegExp(`^\\s+${command}\\s`, "m"));
    });
  });

  it("preserves existing help, version, init, inspect, add, list, show, and search behavior", async () => {
    const storagePath = nextStorageFilePath("existing-commands");
    const initResult = await runCli(["init", storagePath]);
    const addResult = await runCli([
      "add",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);
    const inspectResult = await runCli(["inspect", storagePath]);
    const listResult = await runCli(["list", storagePath]);
    const showResult = await runCli(["show", storagePath, "command:deploy"]);
    const searchResult = await runCli(["search", storagePath, "deploy"]);

    expect(await runCli(["help"])).toMatchObject({
      success: true,
      commandName: "help",
      issueCode: "cli.help.ok",
      exitCode: 0,
    });
    expect(await runCli(["version"])).toMatchObject({
      success: true,
      commandName: "version",
      issueCode: "cli.version.ok",
      stdout: [VERSION_OUTPUT],
      exitCode: 0,
    });
    expect(initResult).toMatchObject({
      success: true,
      commandName: "init",
      issueCode: "cli.init.ok",
      exitCode: 0,
    });
    expect(addResult).toMatchObject({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
      exitCode: 0,
    });
    expect(inspectResult).toMatchObject({
      success: true,
      commandName: "inspect",
      issueCode: "cli.inspect.ok",
      exitCode: 0,
    });
    expect(listResult).toMatchObject({
      success: true,
      commandName: "list",
      issueCode: "cli.list.ok",
      exitCode: 0,
    });
    expect(showResult).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(searchResult).toMatchObject({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      exitCode: 0,
    });
  });
});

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
