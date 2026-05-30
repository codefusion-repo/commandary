import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineEnvironmentSource,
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
  SHOW_USAGE_OUTPUT,
  VERSION_OUTPUT,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-show");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli show command", () => {
  it("routes cmdry show with explicit storage path and command id through runCli", async () => {
    const storagePath = nextStorageFilePath("cmdry");
    const commandTemplate = "pnpm deploy";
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
              commandTemplate,
            }),
          ],
        }),
      }),
    });
    const beforeShow = await readFile(storagePath, "utf8");

    const argv = ["show", storagePath, "command:deploy"];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const afterShow = await readFile(storagePath, "utf8");

    expect(parsed).toEqual({
      ok: true,
      commandName: "show",
      source: "command",
      rawArguments: argv,
      storagePath,
      commandId: "command:deploy",
    });
    expect(result).toEqual({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      stdout: [
        "Command ID: command:deploy",
        "Title: Deploy",
        "Command template:",
        commandTemplate,
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterShow).toBe(beforeShow);
  });

  it("uses the same runCli internals for commandary show behavior", async () => {
    const storagePath = nextStorageFilePath("commandary");
    await initializeCliCommandLibrary({ storagePath });
    await runCli([
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
    ]);

    const result = await runCli(["show", storagePath, "command:test"]);

    expect(result).toEqual({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      stdout: [
        "Command ID: command:test",
        "Title: Run tests",
        "Command template:",
        "pnpm test",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("prints only the selected command id, title, and command template", async () => {
    const storagePath = nextStorageFilePath("safe-detail");
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate: "pnpm deploy",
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

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      stdout: [
        "Command ID: command:deploy",
        "Title: Deploy",
        "Command template:",
        "pnpm deploy",
      ],
      stderr: [],
      exitCode: 0,
    });
    [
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
      "storageVersion",
      "sensitiveDataPolicy",
      "{",
      "}",
    ].forEach((sensitiveOutput) => {
      expect(outputText).not.toContain(sensitiveOutput);
    });
  });

  it("fails when required show inputs are missing without mutating storage", async () => {
    const storagePath = nextStorageFilePath("missing-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["show"],
        issueCode: "cli.show.storage-path.required",
        stderr: [
          "Show requires explicit storage path and command id.",
          SHOW_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["show", storagePath],
        issueCode: "cli.show.command-id.required",
        stderr: ["Show requires an explicit command id.", SHOW_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "show",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("fails when show receives blank or whitespace storage path or command id", async () => {
    const storagePath = nextStorageFilePath("blank-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["show", "   ", "command:deploy"],
        issueCode: "cli.show.storage-path.blank",
        stderr: ["Show storage path must not be blank.", SHOW_USAGE_OUTPUT],
      },
      {
        argv: ["show", storagePath, ""],
        issueCode: "cli.show.command-id.blank",
        stderr: ["Show command id must not be blank.", SHOW_USAGE_OUTPUT],
      },
      {
        argv: ["show", storagePath, "   "],
        issueCode: "cli.show.command-id.blank",
        stderr: ["Show command id must not be blank.", SHOW_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "show",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("rejects flag-like show storage path arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-value");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_VALUE_PATH");

    const result = await runCli([
      "show",
      "--storage-path",
      storagePath,
      "command:deploy",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for show: --storage-path. Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--storage-path", storagePath, "command:deploy"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_VALUE_PATH",
    );
  });

  it("rejects flag-like show command id arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-command-id");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_COMMAND_ID_PATH");

    const result = await runCli(["show", storagePath, "--command-id"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for show command id: --command-id. Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--command-id"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_COMMAND_ID_PATH",
    );
  });

  it("rejects extra show arguments without printing the extra content", async () => {
    const storagePath = nextStorageFilePath("extra-argument");
    await initializeCliCommandLibrary({ storagePath });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli([
      "show",
      storagePath,
      "command:deploy",
      "SHOULD_NOT_PRINT_EXTRA_ARGUMENT",
    ]);
    const afterFailure = await readFile(storagePath, "utf8");

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.argument.unexpected",
      stdout: [],
      stderr: [
        "Unexpected extra argument for show.",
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
    const result = await runCli(["show", storagePath, "command:deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.storage.not-initialized",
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

    const result = await runCli(["show", storagePath, "command:deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.storage.invalid",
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

    const result = await runCli(["show", storagePath, "command:deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.storage.migration-required",
      stdout: [],
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        "Storage error: storage.migration.required",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("fails when command id does not exist without printing unrelated command details", async () => {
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

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const afterFailure = await readFile(storagePath, "utf8");
    const outputText = [...result.stdout, ...result.stderr].join("\n");

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.command.not-found",
      stdout: [],
      stderr: [
        "Command ID was not found in the command library.",
        "Show requires an explicit command id from the selected library.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TITLE");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TEMPLATE");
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
      const result = await runCli(["show"]);
      const environmentSnapshot = await readStoredSnapshot(
        environmentStoragePath,
      );

      expect(result).toMatchObject({
        success: false,
        commandName: "show",
        issueCode: "cli.show.storage-path.required",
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

  it("keeps deferred product commands unknown after show is added", async () => {
    const deferredCommands = [
      "edit",
      "delete",
      "copy",
      "run",
      "import",
      "export",
      "pack",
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

  it("documents show in help without advertising deferred product commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain("  cmdry show <storage-path> <command-id>");
    expect(helpText).toContain(
      "  commandary show <storage-path> <command-id>",
    );
    expect(helpText).toContain(
      "  show       Show one command's id, title, and command template.",
    );
    expect(helpText).toContain("  search     Search command id and title");

    [
      "edit",
      "delete",
      "copy",
      "run",
      "import",
      "export",
      "pack",
      "secret",
    ].forEach((command) => {
      expect(helpText).not.toMatch(new RegExp(`^\\s+${command}\\s`, "m"));
    });
  });

  it("preserves existing help, version, init, inspect, add, and list behavior", async () => {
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
