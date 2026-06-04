import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineCustomEnvironment,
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
  LIST_ENVIRONMENT_USAGE_OUTPUT,
  SEARCH_ENVIRONMENT_USAGE_OUTPUT,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-list-search-environment-filter");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli list/search environment filters", () => {
  it("parses explicit list/search environment filter argument shapes", () => {
    const listArgv = [
      "list",
      "environment",
      "./library.json",
      "environment:production",
    ];
    const searchArgv = [
      "search",
      "environment",
      "./library.json",
      "environment:production",
      "deploy",
    ];

    expect(parseCliArguments(listArgv)).toEqual({
      ok: true,
      commandName: "list",
      source: "command",
      rawArguments: listArgv,
      listFilterSubcommand: "environment",
      storagePath: "./library.json",
      environmentId: "environment:production",
    });
    expect(parseCliArguments(searchArgv)).toEqual({
      ok: true,
      commandName: "search",
      source: "command",
      rawArguments: searchArgv,
      searchFilterSubcommand: "environment",
      storagePath: "./library.json",
      environmentId: "environment:production",
      query: "deploy",
    });
  });

  it("list environment returns only selected environment commands in stored order with returned-command metadata only", async () => {
    const storagePath = nextStorageFilePath("list-environment");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });
    const beforeList = await readFile(storagePath, "utf8");

    const result = await runCli([
      "list",
      "environment",
      storagePath,
      "environment:production",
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
        "  Tags: tag:test (Test)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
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
      "SHOULD_NOT_PRINT_LIBRARY_RAW_SOURCE_VALUE",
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

  it("uses the same runCli internals for commandary list environment behavior", async () => {
    const storagePath = nextStorageFilePath("commandary-list");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });

    const result = await runCli([
      "list",
      "environment",
      storagePath,
      "environment:preview",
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
      "  Environment: environment:preview (Preview, custom)",
    ]);
  });

  it("list environment handles no matching commands deterministically", async () => {
    const storagePath = nextStorageFilePath("list-empty");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });

    const result = await runCli([
      "list",
      "environment",
      storagePath,
      "environment:qa",
    ]);

    expect(result).toEqual({
      success: true,
      commandName: "list",
      issueCode: "cli.list.ok",
      stdout: ["Command count: 0", "No matching commands found."],
      stderr: [],
      exitCode: 0,
    });
  });

  it("search environment returns selected environment commands matching id/title semantics only in stored order", async () => {
    const storagePath = nextStorageFilePath("search-environment");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });
    const beforeSearch = await readFile(storagePath, "utf8");

    const result = await runCli([
      "search",
      "environment",
      storagePath,
      "environment:production",
      "api",
    ]);
    const afterSearch = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: [
        "Match count: 2",
        "- command:deploy-api - Deploy API",
        "  Workspace: workspace:api (API)",
        "  Tags: tag:deploy (Deploy)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
        "  Environment source: source:manual (user-provided, Manual source)",
        "- command:test-api - Test API",
        "  Tags: tag:test (Test)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterSearch).toBe(beforeSearch);
    [
      "command:deploy-web",
      "Deploy Web",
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

  it("search environment preserves existing query ordering and does not search templates or metadata fields", async () => {
    const storagePath = nextStorageFilePath("search-semantics");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });

    expect(
      (await runCli([
        "search",
        "environment",
        storagePath,
        "environment:production",
        "deploy",
      ])).stdout,
    ).toEqual([
      "Match count: 1",
      "- command:deploy-api - Deploy API",
      "  Workspace: workspace:api (API)",
      "  Tags: tag:deploy (Deploy)",
      "  Environment: environment:production (production, baseline, production-like advisory)",
      "  Environment source: source:manual (user-provided, Manual source)",
    ]);
    expect(
      (await runCli([
        "search",
        "environment",
        storagePath,
        "environment:production",
        "SHOULD_NOT_PRINT_API_TEMPLATE",
      ])).stdout,
    ).toEqual(["Match count: 0", "No matching commands found."]);
    expect(
      (await runCli([
        "search",
        "environment",
        storagePath,
        "environment:production",
        "Production",
      ])).stdout,
    ).toEqual(["Match count: 0", "No matching commands found."]);
    expect(
      (await runCli([
        "search",
        "environment",
        storagePath,
        "environment:production",
        "Manual",
      ])).stdout,
    ).toEqual(["Match count: 0", "No matching commands found."]);
  });

  it("uses the same runCli internals for commandary search environment behavior", async () => {
    const storagePath = nextStorageFilePath("commandary-search");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });

    const result = await runCli([
      "search",
      "environment",
      storagePath,
      "environment:preview",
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
        "  Environment: environment:preview (Preview, custom)",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("search environment handles no matching commands deterministically", async () => {
    const storagePath = nextStorageFilePath("search-empty");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });

    const result = await runCli([
      "search",
      "environment",
      storagePath,
      "environment:production",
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

  it("rejects missing and blank list/search environment inputs safely", async () => {
    const storagePath = nextStorageFilePath("missing-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["list", "environment"],
        issueCode: "cli.list.storage-path.required",
        stderr: [
          "List environment requires explicit storage path and environment id.",
          LIST_ENVIRONMENT_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["list", "environment", storagePath],
        issueCode: "cli.list.environment-id.required",
        stderr: [
          "List environment requires an explicit environment id.",
          LIST_ENVIRONMENT_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["list", "environment", storagePath, "   "],
        issueCode: "cli.list.environment-id.blank",
        stderr: [
          "List environment id must not be blank.",
          LIST_ENVIRONMENT_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "environment"],
        issueCode: "cli.search.storage-path.required",
        stderr: [
          "Search environment requires explicit storage path, environment id, and query.",
          SEARCH_ENVIRONMENT_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "environment", storagePath],
        issueCode: "cli.search.environment-id.required",
        stderr: [
          "Search environment requires an explicit environment id.",
          SEARCH_ENVIRONMENT_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "environment", storagePath, "   ", "deploy"],
        issueCode: "cli.search.environment-id.blank",
        stderr: [
          "Search environment id must not be blank.",
          SEARCH_ENVIRONMENT_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["search", "environment", storagePath, "environment:production"],
        issueCode: "cli.search.query.required",
        stderr: [
          "Search environment requires an explicit query.",
          SEARCH_ENVIRONMENT_USAGE_OUTPUT,
        ],
      },
      {
        argv: [
          "search",
          "environment",
          storagePath,
          "environment:production",
          "  ",
        ],
        issueCode: "cli.search.query.blank",
        stderr: [
          "Search environment query must not be blank.",
          SEARCH_ENVIRONMENT_USAGE_OUTPUT,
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

  it("fails safely for invalid or missing environment metadata", async () => {
    const storagePath = nextStorageFilePath("invalid-missing");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });

    expect(await runCli(["list", "environment", storagePath, "{bad}"])).toEqual({
      success: false,
      commandName: "list",
      issueCode: "cli.list.environment-id.invalid",
      stdout: [],
      stderr: [
        "List environment id is invalid.",
        "Validation issue: command_metadata_filter.environment_id.invalid",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(
      await runCli([
        "search",
        "environment",
        storagePath,
        "{bad}",
        "deploy",
      ]),
    ).toMatchObject({
      success: false,
      commandName: "search",
      issueCode: "cli.search.environment-id.invalid",
      exitCode: 1,
    });
    expect(
      await runCli([
        "list",
        "environment",
        storagePath,
        "environment:missing",
      ]),
    ).toEqual({
      success: false,
      commandName: "list",
      issueCode: "cli.list.environment.missing",
      stdout: [],
      stderr: [
        "Environment metadata was not found in the command library.",
        "Validation issue: command_metadata_filter.environment.missing",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(
      await runCli([
        "search",
        "environment",
        storagePath,
        "environment:missing",
        "deploy",
      ]),
    ).toMatchObject({
      success: false,
      commandName: "search",
      issueCode: "cli.search.environment.missing",
      exitCode: 1,
    });
  });

  it("fails safely for unsupported stored environment association shapes", async () => {
    const storagePath = nextStorageFilePath("unsupported-shape");
    const snapshot = environmentFilterSnapshot();
    await writeJson(storagePath, {
      ...snapshot,
      library: {
        ...snapshot.library,
        commands: [
          {
            ...snapshot.library.commands[0],
            environment: "SHOULD_NOT_PRINT_UNSUPPORTED_SHAPE",
          },
        ],
      },
    });

    for (const argv of [
      ["list", "environment", storagePath, "environment:production"],
      [
        "search",
        "environment",
        storagePath,
        "environment:production",
        "deploy",
      ],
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

  it("keeps environment-source filters, multi-filter, add/edit metadata, copy, and run out of scope", async () => {
    for (const argv of [
      [
        "list",
        "environment",
        "storage.json",
        "environment:production",
        "tag:deploy",
      ],
      [
        "search",
        "environment",
        "storage.json",
        "environment:production",
        "deploy",
        "tag:deploy",
      ],
      ["list", "environment-source", "storage.json", "source:manual"],
      [
        "search",
        "environment-source",
        "storage.json",
        "source:manual",
        "deploy",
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

  it("preserves existing list/search without filters, workspace filters, tag filters, and show safe metadata detail", async () => {
    const storagePath = nextStorageFilePath("existing-behavior");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: environmentFilterSnapshot(),
    });

    expect((await runCli(["list", storagePath])).stdout[0]).toBe(
      "Command count: 4",
    );
    expect((await runCli(["search", storagePath, "deploy"])).stdout[0]).toBe(
      "Match count: 2",
    );
    expect(
      (await runCli(["list", "workspace", storagePath, "workspace:api"]))
        .stdout[0],
    ).toBe("Command count: 1");
    expect(
      (await runCli([
        "search",
        "workspace",
        storagePath,
        "workspace:api",
        "deploy",
      ])).stdout[0],
    ).toBe("Match count: 1");
    expect((await runCli(["list", "tag", storagePath, "tag:deploy"])).stdout[0])
      .toBe("Command count: 1");
    expect(
      (await runCli([
        "search",
        "tag",
        storagePath,
        "tag:deploy",
        "deploy",
      ])).stdout[0],
    ).toBe("Match count: 1");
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

function environmentFilterSnapshot(): CommandLibraryStorageSnapshot {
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
          environment: defineCustomEnvironment("Preview", {
            id: "environment:preview",
          }),
        }),
        defineCommand({
          id: "command:test-api",
          title: "Test API",
          commandTemplate: "SHOULD_NOT_PRINT_TEST_TEMPLATE",
          tags: [defineTag({ id: "tag:test", label: "Test" })],
          environment: defineBaselineEnvironment("production"),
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
      ],
      tags: [
        defineTag({ id: "tag:deploy", label: "Deploy" }),
        defineTag({ id: "tag:test", label: "Test" }),
        defineTag({ id: "tag:web", label: "Web" }),
      ],
      environments: [
        defineBaselineEnvironment("production"),
        defineCustomEnvironment("Preview", { id: "environment:preview" }),
        defineCustomEnvironment("No commands", { id: "environment:qa" }),
      ],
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
