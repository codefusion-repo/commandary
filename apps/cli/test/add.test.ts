import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  booleanOptionDefault,
  choiceOptionDefault,
  defaultStorageSensitiveDataPolicy,
  defineBaselineEnvironment,
  defineBooleanOption,
  defineChoiceOption,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineOptionChoice,
  defineEnvironmentSource,
  defineLocalStorageReference,
  defineTag,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  optionPromptNotNeeded,
  sensitiveVariableMarker,
  variablePromptNeeded,
  variablePromptNotNeeded,
} from "@commandary/core";
import type {
  CommandLibraryStorageSnapshot,
  OptionDefinition,
} from "@commandary/core";
import {
  ADD_USAGE_OUTPUT,
  HELP_LINES,
  createAddResult,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  loadCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-add");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli add command", () => {
  it("routes cmdry add with explicit storage path and command data through runCli", async () => {
    const storagePath = nextStorageFilePath("cmdry");
    const commandTemplate = "pnpm test -- --filter smoke";
    await initializeCliCommandLibrary({ storagePath });

    const argv = [
      "add",
      storagePath,
      "command:test",
      "Run tests",
      commandTemplate,
    ];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const storedSnapshot = await readStoredSnapshot(storagePath);
    const loadResult = await loadCliCommandLibrary({ storagePath });

    expect(parsed).toEqual({
      ok: true,
      commandName: "add",
      source: "command",
      rawArguments: argv,
      storagePath,
      commandId: "command:test",
      title: "Run tests",
      commandTemplate,
    });
    expect(result).toEqual({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
      stdout: [
        "Added command.",
        "Command ID: command:test",
        "Title: Run tests",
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
    expect(storedSnapshot).toMatchObject({
      kind: "command-library-storage-snapshot",
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      library: {
        commands: [
          {
            id: "command:test",
            title: "Run tests",
            commandTemplate,
            tags: [],
            variables: [],
            sensitivity: { sensitiveVariableNames: [] },
            safety: {
              classification: {
                riskLevel: "unclassified",
                decision: "unclassified",
                warnings: [],
              },
            },
          },
        ],
      },
      sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
    });
    expect(loadResult).toMatchObject({
      ok: true,
      value: storedSnapshot,
    });
    expect(result.stdout.join("\n")).not.toContain(commandTemplate);
  });

  it("uses the same runCli internals for commandary add behavior", async () => {
    const storagePath = nextStorageFilePath("commandary");
    await initializeCliCommandLibrary({ storagePath });

    const result = await runCli([
      "add",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);

    expect(result).toMatchObject({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
      exitCode: 0,
    });
    expect(
      (await readStoredSnapshot(storagePath)).library.commands,
    ).toHaveLength(1);
  });

  it("adds guided variables, defaults, and boolean/choice options after shared validation", async () => {
    const storagePath = nextStorageFilePath("guided-success");
    await initializeCliCommandLibrary({ storagePath });

    const commandTemplate =
      "deploy --target {{ target }} --token {{API_TOKEN}} --again {{target}}";
    const result = await runCli(
      [
        "add",
        storagePath,
        "command:deploy",
        "Deploy",
        commandTemplate,
      ],
      {
        guidedDefinitions: {
          variables: [
            defineVariable({
              name: "target",
              label: "Deploy target",
              description: "Visible target value.",
              defaultValue: literalVariableDefault("staging"),
              prompt: variablePromptNeeded({ label: "Target" }),
            }),
            defineVariable({
              name: "API_TOKEN",
              sensitivity: sensitiveVariableMarker({ label: "Runtime token" }),
              prompt: variablePromptNeeded({ label: "Token" }),
            }),
          ],
          options: [
            defineBooleanOption({
              id: "dry_run",
              defaultValue: booleanOptionDefault(false),
              prompt: optionPromptNotNeeded,
            }),
            defineChoiceOption({
              id: "region",
              choices: [
                defineOptionChoice({ id: "us_east" }),
                defineOptionChoice({ id: "eu_west" }),
              ],
              defaultValue: choiceOptionDefault("us_east"),
              prompt: optionPromptNotNeeded,
            }),
          ],
        },
      },
    );
    const storedCommand = (await readStoredSnapshot(storagePath)).library
      .commands[0];
    const output = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
      stdout: [
        "Added command.",
        "Command ID: command:deploy",
        "Title: Deploy",
        "Detected placeholders: 2",
        "Variables: 2",
        "Variable defaults: 1",
        "Empty variable defaults: 0",
        "Sensitive variables: 1",
        "Options: 2",
        "Boolean options: 1",
        "Choice options: 1",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(storedCommand).toMatchObject({
      id: "command:deploy",
      title: "Deploy",
      variables: [
        expect.objectContaining({
          name: "target",
          defaultValue: { kind: "literal", value: "staging" },
        }),
        expect.objectContaining({
          name: "API_TOKEN",
          sensitivity: { kind: "sensitive", label: "Runtime token" },
        }),
      ],
      options: [
        expect.objectContaining({
          id: "dry_run",
          defaultValue: { kind: "boolean", value: false },
        }),
        expect.objectContaining({
          id: "region",
          defaultValue: { kind: "choice", choiceId: "us_east" },
        }),
      ],
      sensitivity: {
        sensitiveVariableNames: ["API_TOKEN"],
      },
    });
    expect(output).not.toContain("staging");
    expect(output).not.toContain("Runtime token");
    expect(output).not.toContain("API_TOKEN");
    expect(output).not.toContain("commandTemplate");
  });

  it("preserves an explicit empty string default as distinct guided metadata", async () => {
    const storagePath = nextStorageFilePath("guided-empty-default");
    await initializeCliCommandLibrary({ storagePath });

    const result = await createAddResult({
      storagePath,
      commandId: "command:message",
      title: "Message",
      commandTemplate: "echo {{message}}",
      guidedDefinitions: {
        variables: [
          defineVariable({
            name: "message",
            defaultValue: literalVariableDefault(""),
            prompt: variablePromptNotNeeded,
          }),
        ],
      },
    });
    const storedCommand = (await readStoredSnapshot(storagePath)).library
      .commands[0];

    expect(result).toMatchObject({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
      stdout: expect.arrayContaining(["Empty variable defaults: 1"]),
    });
    expect(storedCommand?.variables[0]?.defaultValue).toEqual({
      kind: "literal",
      value: "",
    });
  });

  it("fails guided add validation safely before saving invalid definitions", async () => {
    const storagePath = nextStorageFilePath("guided-failures");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        name: "undefined-placeholder",
        input: {
          commandTemplate: "echo {{target}}",
          guidedDefinitions: {},
        },
        validationCode: "command.template.variable.undefined",
      },
      {
        name: "sensitive-literal-default",
        input: {
          commandTemplate: "echo {{token}}",
          guidedDefinitions: {
            variables: [
              defineVariable({
                name: "token",
                defaultValue: literalVariableDefault(
                  "SHOULD_NOT_PRINT_SECRET_DEFAULT",
                ),
                sensitivity: sensitiveVariableMarker(),
                prompt: variablePromptNeeded(),
              }),
            ],
          },
        },
        validationCode: "variable_default.sensitive_literal.unsupported",
      },
      {
        name: "invalid-boolean-default",
        input: {
          commandTemplate: "echo ready",
          guidedDefinitions: {
            options: [
              {
                id: "watch",
                type: "boolean",
                sensitivity: { kind: "not-sensitive" },
                prompt: { kind: "prompt-needed" },
                defaultValue: {
                  kind: "boolean",
                  value: "false",
                },
              } as unknown as OptionDefinition,
            ],
          },
        },
        validationCode: "option_default.boolean.value.type",
      },
      {
        name: "empty-choice-list",
        input: {
          commandTemplate: "echo ready",
          guidedDefinitions: {
            options: [
              {
                id: "scope",
                type: "choice",
                sensitivity: { kind: "not-sensitive" },
                prompt: { kind: "prompt-needed" },
                defaultValue: { kind: "not-provided" },
                choices: [],
              } as unknown as OptionDefinition,
            ],
          },
        },
        validationCode: "option.choices.empty",
      },
      {
        name: "duplicate-choice-ids",
        input: {
          commandTemplate: "echo ready",
          guidedDefinitions: {
            options: [
              {
                id: "scope",
                type: "choice",
                sensitivity: { kind: "not-sensitive" },
                prompt: { kind: "prompt-needed" },
                defaultValue: { kind: "not-provided" },
                choices: [{ id: "unit" }, { id: "unit" }],
              } as unknown as OptionDefinition,
            ],
          },
        },
        validationCode: "option.choice.id.duplicate",
      },
      {
        name: "invalid-choice-default",
        input: {
          commandTemplate: "echo ready",
          guidedDefinitions: {
            options: [
              {
                id: "scope",
                type: "choice",
                sensitivity: { kind: "not-sensitive" },
                prompt: { kind: "prompt-needed" },
                defaultValue: { kind: "choice", choiceId: "missing" },
                choices: [{ id: "unit" }],
              } as unknown as OptionDefinition,
            ],
          },
        },
        validationCode: "option_default.choice_id.unknown",
      },
      {
        name: "not-needed-without-default",
        input: {
          commandTemplate: "echo {{target}}",
          guidedDefinitions: {
            variables: [
              defineVariable({
                name: "target",
                prompt: variablePromptNotNeeded,
              }),
            ],
          },
        },
        validationCode: "command.variable.prompt.not_needed.default_missing",
      },
      {
        name: "duplicate-option-ids",
        input: {
          commandTemplate: "echo ready",
          guidedDefinitions: {
            options: [
              defineBooleanOption({
                id: "watch",
                defaultValue: booleanOptionDefault(true),
                prompt: optionPromptNotNeeded,
              }),
              defineBooleanOption({
                id: "watch",
                defaultValue: booleanOptionDefault(false),
                prompt: optionPromptNotNeeded,
              }),
            ],
          },
        },
        validationCode: "command.option.id.duplicate",
      },
    ] as const;

    for (const { name, input, validationCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await createAddResult({
        storagePath,
        commandId: `command:${name}`,
        title: `Failure ${name}`,
        ...input,
      });
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "add",
        issueCode: "cli.add.command.invalid",
        stderr: expect.arrayContaining([
          `Validation issue: ${validationCode}`,
        ]),
      });
      expect(result.stderr.join("\n")).not.toContain(
        "SHOULD_NOT_PRINT_SECRET_DEFAULT",
      );
      expect(result.stderr.join("\n")).not.toContain(input.commandTemplate);
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("preserves existing library metadata and storage policy", async () => {
    const storagePath = nextStorageFilePath("metadata");
    const workspace = defineWorkspace({
      id: "workspace:api",
      name: "API",
      context: "project repository",
    });
    const tag = defineTag({ id: "tag:deploy", label: "deploy" });
    const environment = defineBaselineEnvironment("staging");
    const environmentSource = defineEnvironmentSource({
      id: "source:manual-staging",
      kind: "user-provided",
      label: "Manual staging values",
    });
    const localStorage = defineLocalStorageReference({
      label: "Local library",
    });
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        description: "Team-owned local commands.",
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
    const beforeAdd = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "add",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);
    const afterAdd = await readStoredSnapshot(storagePath);

    expect(result).toMatchObject({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
    });
    expect(afterAdd).toMatchObject({
      kind: beforeAdd.kind,
      storageVersion: beforeAdd.storageVersion,
      metadata: beforeAdd.metadata,
      sensitiveDataPolicy: beforeAdd.sensitiveDataPolicy,
      library: {
        id: beforeAdd.library.id,
        name: beforeAdd.library.name,
        description: beforeAdd.library.description,
        workspaces: beforeAdd.library.workspaces,
        tags: beforeAdd.library.tags,
        environments: beforeAdd.library.environments,
        environmentSources: beforeAdd.library.environmentSources,
        localStorage: beforeAdd.library.localStorage,
      },
    });
    expect(afterAdd.library.commands).toHaveLength(1);
  });

  it("fails when required positional input is missing without mutating storage", async () => {
    const storagePath = nextStorageFilePath("missing-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["add"],
        issueCode: "cli.add.storage-path.required",
        stderr: [
          "Add requires explicit storage path, command id, title, and command template.",
          ADD_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["add", storagePath],
        issueCode: "cli.add.command-id.required",
        stderr: ["Add requires an explicit command id.", ADD_USAGE_OUTPUT],
      },
      {
        argv: ["add", storagePath, "command:test"],
        issueCode: "cli.add.title.required",
        stderr: ["Add requires an explicit command title.", ADD_USAGE_OUTPUT],
      },
      {
        argv: ["add", storagePath, "command:test", "Run tests"],
        issueCode: "cli.add.command-template.required",
        stderr: [
          "Add requires an explicit command template.",
          ADD_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "add",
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
        argv: ["add", "   ", "command:test", "Run tests", "pnpm test"],
        issueCode: "cli.add.storage-path.blank",
        stderr: ["Add storage path must not be blank.", ADD_USAGE_OUTPUT],
      },
      {
        argv: ["add", storagePath, "", "Run tests", "pnpm test"],
        issueCode: "cli.add.command-id.blank",
        stderr: ["Add command id must not be blank.", ADD_USAGE_OUTPUT],
      },
      {
        argv: ["add", storagePath, "command:test", "   ", "pnpm test"],
        issueCode: "cli.add.title.blank",
        stderr: ["Add command title must not be blank.", ADD_USAGE_OUTPUT],
      },
      {
        argv: ["add", storagePath, "command:test", "Run tests", "   "],
        issueCode: "cli.add.command-template.blank",
        stderr: ["Add command template must not be blank.", ADD_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "add",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("rejects flag-like add storage paths before loading or saving storage", async () => {
    const storagePath = nextStorageFilePath("flag-value");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_VALUE_PATH");

    const result = await runCli([
      "add",
      "--storage-path",
      storagePath,
      "Deploy",
      "pnpm deploy",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "add",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for add: --storage-path. Use `cmdry add <storage-path> <command-id> <title> <command-template>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--storage-path"],
    });
    expect(await readFile(storagePath, "utf8")).toBe(
      "SHOULD_NOT_LOAD_FLAG_VALUE_PATH",
    );
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_VALUE_PATH",
    );
  });

  it("rejects extra add arguments without printing command template fragments", async () => {
    const storagePath = nextStorageFilePath("extra-argument");
    await initializeCliCommandLibrary({ storagePath });

    const result = await runCli([
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
      "SHOULD_NOT_PRINT_TEMPLATE_FRAGMENT",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "add",
      issueCode: "cli.argument.unexpected",
      stdout: [],
      stderr: [
        "Unexpected extra argument for add.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_PRINT_TEMPLATE_FRAGMENT",
    );
    expect((await readStoredSnapshot(storagePath)).library.commands).toEqual([]);
  });

  it("fails when the storage file is missing and suggests init first", async () => {
    const storagePath = nextStorageFilePath("missing-file");
    const result = await runCli([
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "add",
      issueCode: "cli.add.storage.not-initialized",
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
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "add",
      issueCode: "cli.add.storage.invalid",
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
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "add",
      issueCode: "cli.add.storage.migration-required",
      stdout: [],
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        "Storage error: storage.migration.required",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("fails duplicate command ids without mutating storage", async () => {
    const storagePath = nextStorageFilePath("duplicate");
    await initializeCliCommandLibrary({ storagePath });
    const firstAdd = await runCli([
      "add",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);
    const beforeDuplicate = await readFile(storagePath, "utf8");

    const duplicateAdd = await runCli([
      "add",
      storagePath,
      "command:deploy",
      "Deploy again",
      "pnpm deploy --again",
    ]);
    const afterDuplicate = await readFile(storagePath, "utf8");

    expect(firstAdd).toMatchObject({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
    });
    expect(duplicateAdd).toEqual({
      success: false,
      commandName: "add",
      issueCode: "cli.add.command-id.duplicate",
      stdout: [],
      stderr: [
        "Command ID already exists in the command library.",
        "Add will not save duplicate command ids.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(afterDuplicate).toBe(beforeDuplicate);
    expect(
      (await readStoredSnapshot(storagePath)).library.commands,
    ).toHaveLength(1);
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
      const result = await runCli(["add"]);
      const environmentSnapshot = await readStoredSnapshot(
        environmentStoragePath,
      );

      expect(result).toMatchObject({
        success: false,
        commandName: "add",
        issueCode: "cli.add.storage-path.required",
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

  it("keeps deferred product commands unknown after add is added", async () => {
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

  it("documents add in help without advertising deferred product commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain(
      "  cmdry add <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain(
      "  commandary add <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain(
      "  add        Add one minimal command to an initialized library.",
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
