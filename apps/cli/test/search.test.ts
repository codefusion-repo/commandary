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
  SEARCH_USAGE_OUTPUT,
  VERSION_OUTPUT,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-search");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli search command", () => {
  it("routes cmdry search with explicit storage path and query through runCli", async () => {
    const storagePath = nextStorageFilePath("cmdry");
    await initializeCliCommandLibrary({ storagePath });
    const beforeSearch = await readFile(storagePath, "utf8");

    const argv = ["search", storagePath, "deploy"];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const afterSearch = await readFile(storagePath, "utf8");

    expect(parsed).toEqual({
      ok: true,
      commandName: "search",
      source: "command",
      rawArguments: argv,
      storagePath,
      query: "deploy",
    });
    expect(result).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: [
        "Match count: 0",
        "No matching commands found.",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterSearch).toBe(beforeSearch);
  });

  it("uses the same runCli internals for commandary search behavior", async () => {
    const storagePath = nextStorageFilePath("commandary");
    await initializeCliCommandLibrary({ storagePath });
    await runCli([
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
    ]);

    const result = await runCli(["search", storagePath, "run"]);

    expect(result).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: [
        "Match count: 1",
        "- command:test - Run tests",
        "  Metadata: none",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("matches command id only and does not search command templates", async () => {
    const storagePath = nextStorageFilePath("match-id");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Release",
              commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE",
            }),
          ],
        }),
      }),
    });

    expect((await runCli(["search", storagePath, "deploy"])).stdout).toEqual([
      "Match count: 1",
      "- command:deploy - Release",
      "  Metadata: none",
    ]);
    expect(
      (await runCli(["search", storagePath, "SHOULD_NOT_MATCH_TEMPLATE"]))
        .stdout,
    ).toEqual([
      "Match count: 0",
      "No matching commands found.",
    ]);
  });

  it("matches command title case-insensitively and trims query for matching", async () => {
    const storagePath = nextStorageFilePath("match-title");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:release",
              title: "Deploy Production",
              commandTemplate: "pnpm deploy production",
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["search", storagePath, "  dEpLoY  "]);

    expect(result).toMatchObject({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      exitCode: 0,
    });
    expect(result.stdout).toEqual([
      "Match count: 1",
      "- command:release - Deploy Production",
      "  Metadata: none",
    ]);
  });

  it("returns multiple matches in stored order", async () => {
    const storagePath = nextStorageFilePath("stored-order");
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
              commandTemplate: "pnpm test",
            }),
            defineCommand({
              id: "command:deploy-staging",
              title: "Deploy staging",
              commandTemplate: "pnpm deploy staging",
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["search", storagePath, "deploy"]);

    expect(result.stdout).toEqual([
      "Match count: 2",
      "- command:deploy - Deploy",
      "  Metadata: none",
      "- command:deploy-staging - Deploy staging",
      "  Metadata: none",
    ]);
  });

  it("prints safe metadata summaries for returned commands only without sensitive or unrelated details", async () => {
    const storagePath = nextStorageFilePath("safe-summary");
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate:
              "SHOULD_NOT_PRINT_TEMPLATE --token SHOULD_NOT_PRINT_TOKEN",
            description: "SHOULD_NOT_PRINT_DESCRIPTION",
            workspace: { workspaceId: "workspace:api" },
            tags: [
              defineTag({
                id: "tag:deploy",
                label: "Deploy",
              }),
            ],
            environment: defineBaselineEnvironment("production"),
            environmentSource: {
              ...defineEnvironmentSource({
                id: "source:manual-production",
                kind: "user-provided",
                label: "Secret token source",
                description: "SHOULD_NOT_PRINT_ENV_FILE_CONTENTS",
              }),
              rawValue: "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
            } as ReturnType<typeof defineEnvironmentSource>,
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
        tags: [defineTag({ id: "tag:deploy", label: "Deploy" })],
        environments: [defineBaselineEnvironment("production")],
        environmentSources: [
          {
            ...defineEnvironmentSource({
              id: "source:manual-production",
              kind: "user-provided",
              label: "Secret token source",
              description: "SHOULD_NOT_PRINT_LIBRARY_ENV_FILE_CONTENTS",
            }),
            rawValue: "SHOULD_NOT_PRINT_LIBRARY_RAW_SOURCE_VALUE",
          } as ReturnType<typeof defineEnvironmentSource>,
        ],
      }),
    });
    await saveCliCommandLibrary({ storagePath, snapshot });

    const result = await runCli(["search", storagePath, "deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: [
        "Match count: 1",
        "- command:deploy - Deploy",
        "  Workspace: workspace:api (API)",
        "  Tags: tag:deploy (Deploy)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
        "  Environment source: source:manual-production (user-provided)",
      ],
      stderr: [],
      exitCode: 0,
    });
    [
      "SHOULD_NOT_PRINT_TEMPLATE",
      "SHOULD_NOT_PRINT_TOKEN",
      "SHOULD_NOT_PRINT_DESCRIPTION",
      "Secret token source",
      "SHOULD_NOT_PRINT_ENV_FILE_CONTENTS",
      "SHOULD_NOT_PRINT_LIBRARY_ENV_FILE_CONTENTS",
      "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
      "SHOULD_NOT_PRINT_LIBRARY_RAW_SOURCE_VALUE",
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

  it("does not search metadata fields while printing metadata for returned commands", async () => {
    const storagePath = nextStorageFilePath("metadata-not-searchable");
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
              commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE",
              workspace: { workspaceId: "workspace:api" },
              tags: [defineTag({ id: "tag:release", label: "Release" })],
            }),
          ],
          workspaces: [defineWorkspace({ id: "workspace:api", name: "API" })],
          tags: [defineTag({ id: "tag:release", label: "Release" })],
        }),
      }),
    });

    expect((await runCli(["search", storagePath, "api"])).stdout).toEqual([
      "Match count: 0",
      "No matching commands found.",
    ]);
    expect((await runCli(["search", storagePath, "release"])).stdout).toEqual([
      "Match count: 0",
      "No matching commands found.",
    ]);
    expect(
      (await runCli(["search", storagePath, "SHOULD_NOT_MATCH_TEMPLATE"]))
        .stdout,
    ).toEqual([
      "Match count: 0",
      "No matching commands found.",
    ]);
    expect((await runCli(["search", storagePath, "deploy"])).stdout).toEqual([
      "Match count: 1",
      "- command:deploy - Deploy",
      "  Workspace: workspace:api (API)",
      "  Tags: tag:release (Release)",
    ]);
  });

  it("fails safely when returned search match metadata references cannot be resolved", async () => {
    const storagePath = nextStorageFilePath("missing-reference");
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
              commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE",
              workspace: { workspaceId: "workspace:missing" },
            }),
            defineCommand({
              id: "command:test",
              title: "Test",
              commandTemplate: "pnpm test",
            }),
          ],
        }),
      }),
    });
    const beforeSearch = await readFile(storagePath, "utf8");

    const result = await runCli(["search", storagePath, "deploy"]);
    const afterSearch = await readFile(storagePath, "utf8");
    const outputText = [...result.stdout, ...result.stderr].join("\n");

    expect(result).toEqual({
      success: false,
      commandName: "search",
      issueCode: "cli.search.metadata.invalid",
      stdout: [],
      stderr: [
        "Command metadata could not be rendered safely.",
        "Validation issue: metadata_reference.workspace.missing",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(outputText).not.toContain("workspace:missing");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");
    expect(afterSearch).toBe(beforeSearch);
    expect((await runCli(["search", storagePath, "test"])).stdout).toEqual([
      "Match count: 1",
      "- command:test - Test",
      "  Metadata: none",
    ]);
  });

  it("fails when required search inputs are missing without mutating storage", async () => {
    const storagePath = nextStorageFilePath("missing-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["search"],
        issueCode: "cli.search.storage-path.required",
        stderr: [
          "Search requires explicit storage path and query.",
          SEARCH_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", storagePath],
        issueCode: "cli.search.query.required",
        stderr: ["Search requires an explicit query.", SEARCH_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "search",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("fails when search receives blank or whitespace storage path or query", async () => {
    const storagePath = nextStorageFilePath("blank-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["search", "   ", "deploy"],
        issueCode: "cli.search.storage-path.blank",
        stderr: ["Search storage path must not be blank.", SEARCH_USAGE_OUTPUT],
      },
      {
        argv: ["search", storagePath, ""],
        issueCode: "cli.search.query.blank",
        stderr: ["Search query must not be blank.", SEARCH_USAGE_OUTPUT],
      },
      {
        argv: ["search", storagePath, "   "],
        issueCode: "cli.search.query.blank",
        stderr: ["Search query must not be blank.", SEARCH_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "search",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("rejects flag-like search storage path arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-value");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_VALUE_PATH");

    const result = await runCli([
      "search",
      "--storage-path",
      storagePath,
      "deploy",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "search",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for search: --storage-path. Use `cmdry search <storage-path> <query>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--storage-path", storagePath, "deploy"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_VALUE_PATH",
    );
  });

  it("rejects flag-like search query arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-query");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_QUERY_PATH");

    const result = await runCli(["search", storagePath, "--query"]);

    expect(result).toEqual({
      success: false,
      commandName: "search",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for search query: --query. Use `cmdry search <storage-path> <query>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--query"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_QUERY_PATH",
    );
  });

  it("rejects extra search arguments without printing the extra content", async () => {
    const storagePath = nextStorageFilePath("extra-argument");
    await initializeCliCommandLibrary({ storagePath });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli([
      "search",
      storagePath,
      "deploy",
      "SHOULD_NOT_PRINT_EXTRA_ARGUMENT",
    ]);
    const afterFailure = await readFile(storagePath, "utf8");

    expect(result).toEqual({
      success: false,
      commandName: "search",
      issueCode: "cli.argument.unexpected",
      stdout: [],
      stderr: [
        "Unexpected extra argument for search.",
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
    const result = await runCli(["search", storagePath, "deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "search",
      issueCode: "cli.search.storage.not-initialized",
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

    const result = await runCli(["search", storagePath, "deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "search",
      issueCode: "cli.search.storage.invalid",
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

    const result = await runCli(["search", storagePath, "deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "search",
      issueCode: "cli.search.storage.migration-required",
      stdout: [],
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        "Storage error: storage.migration.required",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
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
      const result = await runCli(["search"]);
      const environmentSnapshot = await readStoredSnapshot(
        environmentStoragePath,
      );

      expect(result).toMatchObject({
        success: false,
        commandName: "search",
        issueCode: "cli.search.storage-path.required",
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

  it("keeps deferred product commands unknown after search is added", async () => {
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

  it("documents search in help without advertising deferred product commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain("  cmdry search <storage-path> <query>");
    expect(helpText).toContain(
      "  commandary search <storage-path> <query>",
    );
    expect(helpText).toContain(
      "  search     Search command id and title summaries from an initialized library.",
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

  it("preserves existing help, version, init, inspect, add, list, and show behavior", async () => {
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
