import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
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
  LIST_WORKSPACE_USAGE_OUTPUT,
  SEARCH_WORKSPACE_USAGE_OUTPUT,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-list-search-workspace-filter");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli list/search workspace filters", () => {
  it("parses explicit list/search workspace filter argument shapes", () => {
    const listArgv = [
      "list",
      "workspace",
      "./library.json",
      "workspace:api",
    ];
    const searchArgv = [
      "search",
      "workspace",
      "./library.json",
      "workspace:api",
      "deploy",
    ];

    expect(parseCliArguments(listArgv)).toEqual({
      ok: true,
      commandName: "list",
      source: "command",
      rawArguments: listArgv,
      listFilterSubcommand: "workspace",
      storagePath: "./library.json",
      workspaceId: "workspace:api",
    });
    expect(parseCliArguments(searchArgv)).toEqual({
      ok: true,
      commandName: "search",
      source: "command",
      rawArguments: searchArgv,
      searchFilterSubcommand: "workspace",
      storagePath: "./library.json",
      workspaceId: "workspace:api",
      query: "deploy",
    });
  });

  it("list workspace returns only selected workspace commands in stored order with returned-command metadata only", async () => {
    const storagePath = nextStorageFilePath("list-workspace");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });
    const beforeList = await readFile(storagePath, "utf8");

    const result = await runCli([
      "list",
      "workspace",
      storagePath,
      "workspace:api",
    ]);
    const afterList = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "list",
      issueCode: "cli.list.ok",
      stdout: [
        "Command count: 2",
        "- command:deploy-api - Deploy API",
        "  Workspace: workspace:api (API)",
        "  Tags: tag:deploy (Deploy)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
        "  Environment source: source:manual (user-provided, Manual source)",
        "- command:test-api - Test API",
        "  Workspace: workspace:api (API)",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterList).toBe(beforeList);
    [
      "command:deploy-web",
      "Deploy Web",
      "command:unassigned",
      "SHOULD_NOT_PRINT_API_TEMPLATE",
      "SHOULD_NOT_PRINT_TEST_TEMPLATE",
      "SHOULD_NOT_PRINT_WEB_TEMPLATE",
      "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
      "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
      "SHOULD_NOT_PRINT_SECRET_LABEL",
      "SECRET_TOKEN",
      "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
      "commandTemplate",
      "storageVersion",
      "{",
      "}",
    ].forEach((forbiddenText) => {
      expect(outputText).not.toContain(forbiddenText);
    });
  });

  it("uses the same runCli internals for commandary list workspace behavior", async () => {
    const storagePath = nextStorageFilePath("commandary-list");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });

    const result = await runCli([
      "list",
      "workspace",
      storagePath,
      "workspace:web",
    ]);

    expect(result).toMatchObject({
      success: true,
      commandName: "list",
      issueCode: "cli.list.ok",
      exitCode: 0,
    });
    expect(result.stdout).toEqual([
      "Command count: 1",
      "- command:deploy-web - Deploy Web",
      "  Workspace: workspace:web (Web)",
      "  Tags: tag:web (Web)",
    ]);
  });

  it("list workspace handles no matching commands deterministically", async () => {
    const storagePath = nextStorageFilePath("list-empty");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });

    const result = await runCli([
      "list",
      "workspace",
      storagePath,
      "workspace:empty",
    ]);

    expect(result).toEqual({
      success: true,
      commandName: "list",
      issueCode: "cli.list.ok",
      stdout: [
        "Command count: 0",
        "No matching commands found.",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("search workspace returns selected workspace commands matching id/title semantics only in stored order", async () => {
    const storagePath = nextStorageFilePath("search-workspace");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });
    const beforeSearch = await readFile(storagePath, "utf8");

    const result = await runCli([
      "search",
      "workspace",
      storagePath,
      "workspace:api",
      "deploy",
    ]);
    const afterSearch = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: [
        "Match count: 1",
        "- command:deploy-api - Deploy API",
        "  Workspace: workspace:api (API)",
        "  Tags: tag:deploy (Deploy)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
        "  Environment source: source:manual (user-provided, Manual source)",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterSearch).toBe(beforeSearch);
    [
      "command:deploy-web",
      "Deploy Web",
      "command:test-api",
      "SHOULD_NOT_PRINT_API_TEMPLATE",
      "SHOULD_NOT_PRINT_TEST_TEMPLATE",
      "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
      "SECRET_TOKEN",
      "commandTemplate",
      "{",
      "}",
    ].forEach((forbiddenText) => {
      expect(outputText).not.toContain(forbiddenText);
    });
  });

  it("search workspace preserves existing query ordering and does not search templates or metadata fields", async () => {
    const storagePath = nextStorageFilePath("search-semantics");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });

    expect(
      (await runCli([
        "search",
        "workspace",
        storagePath,
        "workspace:api",
        "api",
      ])).stdout,
    ).toEqual([
      "Match count: 2",
      "- command:deploy-api - Deploy API",
      "  Workspace: workspace:api (API)",
      "  Tags: tag:deploy (Deploy)",
      "  Environment: environment:production (production, baseline, production-like advisory)",
      "  Environment source: source:manual (user-provided, Manual source)",
      "- command:test-api - Test API",
      "  Workspace: workspace:api (API)",
    ]);
    expect(
      (await runCli([
        "search",
        "workspace",
        storagePath,
        "workspace:api",
        "SHOULD_NOT_PRINT_API_TEMPLATE",
      ])).stdout,
    ).toEqual(["Match count: 0", "No matching commands found."]);
    expect(
      (await runCli([
        "search",
        "workspace",
        storagePath,
        "workspace:api",
        "Deploy",
      ])).stdout,
    ).not.toContain("- command:test-api - Test API");
    expect(
      (await runCli([
        "search",
        "workspace",
        storagePath,
        "workspace:api",
        "Production",
      ])).stdout,
    ).toEqual(["Match count: 0", "No matching commands found."]);
    expect(
      (await runCli([
        "search",
        "workspace",
        storagePath,
        "workspace:api",
        "Manual",
      ])).stdout,
    ).toEqual(["Match count: 0", "No matching commands found."]);
  });

  it("uses the same runCli internals for commandary search workspace behavior", async () => {
    const storagePath = nextStorageFilePath("commandary-search");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });

    const result = await runCli([
      "search",
      "workspace",
      storagePath,
      "workspace:web",
      "deploy",
    ]);

    expect(result).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: [
        "Match count: 1",
        "- command:deploy-web - Deploy Web",
        "  Workspace: workspace:web (Web)",
        "  Tags: tag:web (Web)",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("search workspace handles no matching commands deterministically", async () => {
    const storagePath = nextStorageFilePath("search-empty");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });

    const result = await runCli([
      "search",
      "workspace",
      storagePath,
      "workspace:api",
      "no-match",
    ]);

    expect(result).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: ["Match count: 0", "No matching commands found."],
      stderr: [],
      exitCode: 0,
    });
  });

  it("rejects missing and blank list/search workspace inputs safely", async () => {
    const storagePath = nextStorageFilePath("missing-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["list", "workspace"],
        issueCode: "cli.list.storage-path.required",
        stderr: [
          "List workspace requires explicit storage path and workspace id.",
          LIST_WORKSPACE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["list", "workspace", storagePath],
        issueCode: "cli.list.workspace-id.required",
        stderr: [
          "List workspace requires an explicit workspace id.",
          LIST_WORKSPACE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["list", "workspace", storagePath, "   "],
        issueCode: "cli.list.workspace-id.blank",
        stderr: [
          "List workspace id must not be blank.",
          LIST_WORKSPACE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "workspace"],
        issueCode: "cli.search.storage-path.required",
        stderr: [
          "Search workspace requires explicit storage path, workspace id, and query.",
          SEARCH_WORKSPACE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "workspace", storagePath],
        issueCode: "cli.search.workspace-id.required",
        stderr: [
          "Search workspace requires an explicit workspace id.",
          SEARCH_WORKSPACE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "workspace", storagePath, "   ", "deploy"],
        issueCode: "cli.search.workspace-id.blank",
        stderr: [
          "Search workspace id must not be blank.",
          SEARCH_WORKSPACE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "workspace", storagePath, "workspace:api"],
        issueCode: "cli.search.query.required",
        stderr: [
          "Search workspace requires an explicit query.",
          SEARCH_WORKSPACE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "workspace", storagePath, "workspace:api", "  "],
        issueCode: "cli.search.query.blank",
        stderr: [
          "Search workspace query must not be blank.",
          SEARCH_WORKSPACE_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: argv[0],
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("fails safely for invalid or missing workspace metadata", async () => {
    const storagePath = nextStorageFilePath("invalid-missing");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });

    expect(
      await runCli(["list", "workspace", storagePath, "{bad}"]),
    ).toEqual({
      success: false,
      commandName: "list",
      issueCode: "cli.list.workspace-id.invalid",
      stdout: [],
      stderr: [
        "List workspace id is invalid.",
        "Validation issue: command_metadata_filter.workspace_id.invalid",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(
      await runCli([
        "search",
        "workspace",
        storagePath,
        "{bad}",
        "deploy",
      ]),
    ).toMatchObject({
      success: false,
      commandName: "search",
      issueCode: "cli.search.workspace-id.invalid",
      exitCode: 1,
    });
    expect(
      await runCli(["list", "workspace", storagePath, "workspace:missing"]),
    ).toEqual({
      success: false,
      commandName: "list",
      issueCode: "cli.list.workspace.missing",
      stdout: [],
      stderr: [
        "Workspace metadata was not found in the command library.",
        "Validation issue: command_metadata_filter.workspace.missing",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(
      await runCli([
        "search",
        "workspace",
        storagePath,
        "workspace:missing",
        "deploy",
      ]),
    ).toMatchObject({
      success: false,
      commandName: "search",
      issueCode: "cli.search.workspace.missing",
      exitCode: 1,
    });
  });

  it("fails safely for unsupported stored workspace association shapes", async () => {
    const storagePath = nextStorageFilePath("unsupported-shape");
    const snapshot = workspaceFilterSnapshot();
    await writeJson(storagePath, {
      ...snapshot,
      library: {
        ...snapshot.library,
        commands: [
          {
            ...snapshot.library.commands[0],
            workspace: "SHOULD_NOT_PRINT_UNSUPPORTED_SHAPE",
          },
        ],
      },
    });

    for (const argv of [
      ["list", "workspace", storagePath, "workspace:api"],
      ["search", "workspace", storagePath, "workspace:api", "deploy"],
    ]) {
      const result = await runCli(argv);
      const outputText = [...result.stdout, ...result.stderr].join("\n");

      expect(result).toMatchObject({
        success: false,
        commandName: argv[0],
        issueCode:
          argv[0] === "list"
            ? "cli.list.storage.invalid"
            : "cli.search.storage.invalid",
        exitCode: 1,
      });
      expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNSUPPORTED_SHAPE");
    }
  });

  it("keeps tag, environment, multi-filter, add/edit metadata, copy, and run out of scope", async () => {
    const unsupportedCases = [
      ["list", "tag"],
      ["list", "environment"],
      ["search", "tag"],
      ["search", "environment"],
    ];

    for (const argv of unsupportedCases) {
      const result = await runCli(argv);

      expect(result).toMatchObject({
        success: false,
        commandName: argv[0],
        issueCode:
          argv[0] === "list"
            ? "cli.list.subcommand.unsupported"
            : "cli.search.subcommand.unsupported",
        exitCode: 1,
      });
    }

    for (const argv of [
      ["list", "workspace", "storage.json", "workspace:api", "tag:deploy"],
      [
        "search",
        "workspace",
        "storage.json",
        "workspace:api",
        "deploy",
        "tag:deploy",
      ],
    ]) {
      expect(await runCli(argv)).toMatchObject({
        success: false,
        commandName: argv[0],
        issueCode: "cli.argument.unexpected",
        exitCode: 1,
      });
    }

    for (const command of ["copy", "run", "import", "export"]) {
      expect(await runCli([command])).toMatchObject({
        success: false,
        commandName: "unknown",
        issueCode: "cli.command.unknown",
        exitCode: 1,
      });
    }
  });

  it("preserves existing list/search without filters and show safe metadata detail", async () => {
    const storagePath = nextStorageFilePath("existing-behavior");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: workspaceFilterSnapshot(),
    });

    expect((await runCli(["list", storagePath])).stdout[0]).toBe(
      "Command count: 4",
    );
    expect((await runCli(["search", storagePath, "deploy"])).stdout[0]).toBe(
      "Match count: 2",
    );
    expect(
      (await runCli(["show", storagePath, "command:deploy-api"])).stdout,
    ).toContain("Command template:");
  });

  it("does not add forbidden runtime integrations to list/search filters", async () => {
    const listSource = await readFile(
      new URL("../src/commands/list.ts", import.meta.url),
      "utf8",
    );
    const searchSource = await readFile(
      new URL("../src/commands/search.ts", import.meta.url),
      "utf8",
    );
    const runtimeSource = `${listSource}\n${searchSource}`;

    [
      "child_process",
      "clipboard",
      "dotenv",
      "keychain",
      "vault",
      "fetch(",
      "process.env",
      "readFile(",
    ].forEach((forbiddenRuntimeText) => {
      expect(runtimeSource).not.toContain(forbiddenRuntimeText);
    });
  });
});

function workspaceFilterSnapshot(): CommandLibraryStorageSnapshot {
  return defineCommandLibraryStorageSnapshot({
    library: defineCommandLibrary({
      id: "library:team",
      name: "Team command library",
      commands: [
        defineCommand({
          id: "command:deploy-api",
          title: "Deploy API",
          commandTemplate: "SHOULD_NOT_PRINT_API_TEMPLATE",
          workspace: { workspaceId: "workspace:api" },
          tags: [defineTag({ id: "tag:deploy", label: "Deploy" })],
          environment: defineBaselineEnvironment("production"),
          environmentSource: {
            ...defineEnvironmentSource({
              id: "source:manual",
              kind: "user-provided",
              label: "Manual source",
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
        }),
        defineCommand({
          id: "command:deploy-web",
          title: "Deploy Web",
          commandTemplate: "SHOULD_NOT_PRINT_WEB_TEMPLATE",
          workspace: { workspaceId: "workspace:web" },
          tags: [defineTag({ id: "tag:web", label: "Web" })],
        }),
        defineCommand({
          id: "command:test-api",
          title: "Test API",
          commandTemplate: "SHOULD_NOT_PRINT_TEST_TEMPLATE",
          workspace: { workspaceId: "workspace:api" },
        }),
        defineCommand({
          id: "command:unassigned",
          title: "Unassigned",
          commandTemplate: "SHOULD_NOT_PRINT_UNASSIGNED_TEMPLATE",
        }),
      ],
      workspaces: [
        defineWorkspace({
          id: "workspace:api",
          name: "API",
          context: "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
        }),
        defineWorkspace({ id: "workspace:web", name: "Web" }),
        defineWorkspace({ id: "workspace:empty", name: "Empty" }),
      ],
      tags: [
        defineTag({ id: "tag:deploy", label: "Deploy" }),
        defineTag({ id: "tag:web", label: "Web" }),
      ],
      environments: [defineBaselineEnvironment("production")],
      environmentSources: [
        {
          ...defineEnvironmentSource({
            id: "source:manual",
            kind: "user-provided",
            label: "Manual source",
          }),
          rawValue: "SHOULD_NOT_PRINT_LIBRARY_RAW_SOURCE_VALUE",
        } as ReturnType<typeof defineEnvironmentSource>,
      ],
    }),
  });
}

function nextStorageFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "library.json");
}

async function writeText(filePath: string, value: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, value, "utf8");
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeText(filePath, `${JSON.stringify(value, null, 2)}\n`);
}
