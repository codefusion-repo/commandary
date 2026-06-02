import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  defaultStorageSensitiveDataPolicy,
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineCustomEnvironment,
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
  ENVIRONMENT_CREATE_USAGE_OUTPUT,
  ENVIRONMENT_DELETE_USAGE_OUTPUT,
  ENVIRONMENT_EDIT_USAGE_OUTPUT,
  ENVIRONMENT_LIST_USAGE_OUTPUT,
  ENVIRONMENT_SHOW_USAGE_OUTPUT,
  ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
  ENVIRONMENT_SOURCE_LIST_OUTPUT,
  ENVIRONMENT_SOURCE_SHOW_OUTPUT,
  ENVIRONMENT_SOURCE_USAGE_OUTPUT,
  HELP_LINES,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  loadCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-environment");
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const pnpmExecutable = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli environment command", () => {
  it("routes cmdry environment create with explicit storage path and creates normalized environment metadata", async () => {
    const storagePath = nextStorageFilePath("cmdry-create");
    await initializeCliCommandLibrary({ storagePath });

    const argv = [
      "environment",
      "create",
      storagePath,
      " Environment:QA-Review ",
      " QA Review ",
    ];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const storedSnapshot = await readStoredSnapshot(storagePath);
    const loadResult = await loadCliCommandLibrary({ storagePath });

    expect(parsed).toEqual({
      ok: true,
      commandName: "environment",
      source: "command",
      rawArguments: argv,
      environmentSubcommand: "create",
      storagePath,
      environmentId: " Environment:QA-Review ",
      environmentName: " QA Review ",
    });
    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.create.ok",
      stdout: [
        "Created environment.",
        "Environment ID: environment:qa-review",
        "Name: QA Review",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(storedSnapshot).toMatchObject({
      kind: "command-library-storage-snapshot",
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      library: {
        environments: [
          {
            kind: "custom",
            id: "environment:qa-review",
            name: "QA Review",
          },
        ],
      },
      sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
    });
    expect(loadResult).toMatchObject({
      ok: true,
      value: storedSnapshot,
    });
    expectSafeEnvironmentOutput(result.stdout.join("\n"));
  });

  it("uses runCli internals for commandary environment create behavior", async () => {
    const storagePath = nextStorageFilePath("commandary-create");
    await initializeCliCommandLibrary({ storagePath });

    const result = await runCli([
      "environment",
      "create",
      storagePath,
      "staging",
      "Staging",
    ]);

    expect(result).toMatchObject({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.create.ok",
      exitCode: 0,
    });
    expect((await readStoredSnapshot(storagePath)).library.environments).toEqual([
      {
        kind: "baseline",
        id: "environment:staging",
        name: "staging",
      },
    ]);
  });

  it("invokes the commandary script for environment create and show behavior", async () => {
    const storagePath = absoluteStorageFilePath("commandary-process-create");
    await initializeCliCommandLibrary({ storagePath });

    const create = await runCommandaryScript([
      "environment",
      "create",
      storagePath,
      " Environment:OPS ",
      " Ops ",
    ]);
    const show = await runCommandaryScript([
      "environment",
      "show",
      storagePath,
      " environment:ops ",
    ]);

    expect(create).toEqual({
      exitCode: 0,
      stdout: [
        "Created environment.",
        "Environment ID: environment:ops",
        "Name: Ops",
      ],
      stderr: [],
    });
    expect(show).toEqual({
      exitCode: 0,
      stdout: [
        "Environment ID: environment:ops",
        "Name: Ops",
        "Kind: custom",
      ],
      stderr: [],
    });
    expect((await readStoredSnapshot(storagePath)).library.environments).toEqual([
      {
        kind: "custom",
        id: "environment:ops",
        name: "Ops",
      },
    ]);
    expectSafeEnvironmentOutput(create.stdout.join("\n"));
    expectSafeEnvironmentOutput(show.stdout.join("\n"));
  });

  it("creates, lists, and shows environment source metadata with explicit storage paths", async () => {
    const storagePath = nextStorageFilePath("source-crud");
    await initializeCliCommandLibrary({ storagePath });

    const create = await runCli([
      "environment",
      "source",
      "create",
      storagePath,
      " Source:Ops ",
      " user-provided ",
      " Ops Source ",
    ]);
    const list = await runCli([
      "environment",
      "source",
      "list",
      storagePath,
    ]);
    const show = await runCli([
      "environment",
      "source",
      "show",
      storagePath,
      " source:ops ",
    ]);

    expect(create).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.source.create.ok",
      stdout: [
        "Created environment source.",
        "Source ID: source:ops",
        "Kind: user-provided",
        "Label: Ops Source",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(list).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.source.list.ok",
      stdout: [
        "Environment source count: 1",
        "- source:ops - user-provided - Ops Source",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(show).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.source.show.ok",
      stdout: [
        "Source ID: source:ops",
        "Kind: user-provided",
        "Label: Ops Source",
      ],
      stderr: [],
      exitCode: 0,
    });

    const snapshot = await readStoredSnapshot(storagePath);
    expect(snapshot.library.environmentSources).toEqual([
      {
        kind: "user-provided",
        id: "source:ops",
        label: "Ops Source",
      },
    ]);
    expectSafeEnvironmentOutput(create.stdout.join("\n"));
    expectSafeEnvironmentOutput(list.stdout.join("\n"));
    expectSafeEnvironmentOutput(show.stdout.join("\n"));
  });

  it("invokes commandary script for environment source create and show behavior", async () => {
    const storagePath = absoluteStorageFilePath("commandary-source-process");
    await initializeCliCommandLibrary({ storagePath });

    const create = await runCommandaryScript([
      "environment",
      "source",
      "create",
      storagePath,
      " Source:CLIAPI ",
      " custom ",
      " API Source ",
    ]);
    const show = await runCommandaryScript([
      "environment",
      "source",
      "show",
      storagePath,
      "source:cliapi",
    ]);

    expect(create).toEqual({
      exitCode: 0,
      stdout: [
        "Created environment source.",
        "Source ID: source:cliapi",
        "Kind: custom",
        "Label: API Source",
      ],
      stderr: [],
    });
    expect(show).toEqual({
      exitCode: 0,
      stdout: [
        "Source ID: source:cliapi",
        "Kind: custom",
        "Label: API Source",
      ],
      stderr: [],
    });
    expectSafeEnvironmentOutput(create.stdout.join("\n"));
    expectSafeEnvironmentOutput(show.stdout.join("\n"));
  });

  it("environment source create preserves unrelated metadata collections and policy", async () => {
    const storagePath = nextStorageFilePath("preserve-source-unrelated");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeSource = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "environment",
      "source",
      "create",
      storagePath,
      "source:docs-api",
      "user-provided",
      "Docs API Source",
    ]);
    const afterSource = await readStoredSnapshot(storagePath);

    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.source.create.ok",
      stdout: [
        "Created environment source.",
        "Source ID: source:docs-api",
        "Kind: user-provided",
        "Label: Docs API Source",
      ],
      stderr: [],
      exitCode: 0,
    });

    expect(afterSource.library.commands).toEqual(beforeSource.library.commands);
    expect(afterSource.library.workspaces).toEqual(beforeSource.library.workspaces);
    expect(afterSource.library.tags).toEqual(beforeSource.library.tags);
    expect(afterSource.library.environments).toEqual(beforeSource.library.environments);
    expect(afterSource.sensitiveDataPolicy).toEqual(
      beforeSource.sensitiveDataPolicy,
    );
    expect(afterSource.library.localStorage).toEqual(
      beforeSource.library.localStorage,
    );
    expect(afterSource.library.environmentSources).toHaveLength(
      beforeSource.library.environmentSources.length + 1,
    );
    expectSafeEnvironmentOutput(result.stdout.join("\n"));
  });

  it("create rejects missing, blank, invalid, and duplicate environment source input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("create-source-validation");
    await initializeCliCommandLibrary({ storagePath });

    const missingCases = [
      {
        argv: ["environment", "source", "create"],
        issueCode: "cli.environment.source.storage-path.required",
        stderr: [
          "Environment source create requires an explicit storage path.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "source", "create", storagePath],
        issueCode: "cli.environment.source.source-id.required",
        stderr: [
          "Environment source create requires an explicit source id.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: [
          "environment",
          "source",
          "create",
          storagePath,
          "source:api",
        ],
        issueCode: "cli.environment.source.kind.required",
        stderr: [
          "Environment source create requires an explicit source kind.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: [
          "environment",
          "source",
          "create",
          storagePath,
          "source:api",
          "custom",
        ],
        issueCode: "cli.environment.source.label.required",
        stderr: [
          "Environment source create requires an explicit source label.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "source", "create", "   ", "source:api", "custom", "API"],
        issueCode: "cli.environment.source.storage-path.blank",
        stderr: [
          "Environment source create storage path must not be blank.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "source", "create", storagePath, "   ", "custom", "API"],
        issueCode: "cli.environment.source.source-id.blank",
        stderr: [
          "Environment source create id must not be blank.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "source", "create", storagePath, "source:api", "   ", "API"],
        issueCode: "cli.environment.source.kind.blank",
        stderr: [
          "Environment source create kind must not be blank.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "source", "create", storagePath, "source:api", "custom", "   "],
        issueCode: "cli.environment.source.label.blank",
        stderr: [
          "Environment source create label must not be blank.",
          ENVIRONMENT_SOURCE_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: [
          "environment",
          "source",
          "create",
          storagePath,
          "source api",
          "custom",
          "API",
        ],
        issueCode: "cli.environment.source.source-id.invalid",
        stderr: [
          "Environment source id is not valid.",
          "Validation issue: environment_source.id.invalid",
        ],
      },
      {
        argv: [
          "environment",
          "source",
          "create",
          storagePath,
          "source:api",
          "invalid-kind",
          "API",
        ],
        issueCode: "cli.environment.source.kind.invalid",
        stderr: [
          "Environment source kind is not valid.",
          "Validation issue: environment_source.kind.unsupported",
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of missingCases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "environment",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
      expect(result.stderr).toEqual(stderr);
    }

    await runCli([
      "environment",
      "source",
      "create",
      storagePath,
      "source:duplicate",
      "local-environment",
      "Duplicate",
    ]);

    const beforeDuplicate = await readFile(storagePath, "utf8");
    const duplicate = await runCli([
      "environment",
      "source",
      "create",
      storagePath,
      " Source:Duplicate ",
      "local-environment",
      "Duplicate",
    ]);
    const afterDuplicate = await readFile(storagePath, "utf8");

    expect(duplicate).toEqual({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.source.source.duplicate",
      stdout: [],
      stderr: [
        "Environment source ID already exists in the command library.",
        "Environment source create will not save duplicate environment source ids.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(afterDuplicate).toBe(beforeDuplicate);
  });

  it("list is read-only, preserves order, handles empty environment source collections, and prints safe summaries only", async () => {
    const emptyStoragePath = nextStorageFilePath("list-empty-source");
    await initializeCliCommandLibrary({ storagePath: emptyStoragePath });
    const beforeEmptyList = await readFile(emptyStoragePath, "utf8");

    const emptyList = await runCli([
      "environment",
      "source",
      "list",
      emptyStoragePath,
    ]);

    expect(emptyList).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.source.list.ok",
      stdout: [
        "Environment source count: 0",
        "No environment sources saved yet.",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(await readFile(emptyStoragePath, "utf8")).toBe(beforeEmptyList);

    const storagePath = nextStorageFilePath("list-order-source");
    const snapshot = createEmptyCliCommandLibrarySnapshot();
    await saveCliCommandLibrary({
      storagePath,
      snapshot: {
        ...snapshot,
        library: {
          ...snapshot.library,
          environmentSources: [
            defineEnvironmentSource({
              id: "source:beta",
              kind: "custom",
              label: "Beta",
            }),
            defineEnvironmentSource({
              id: "source:alpha",
              kind: "environment-file",
              label: "Alpha",
              description: "Alpha env source",
            }),
            defineEnvironmentSource({
              id: "source:gamma",
              kind: "user-provided",
              label: "Gamma",
            }),
          ],
        },
      },
    });
    const beforeList = await readFile(storagePath, "utf8");
    const result = await runCli([
      "environment",
      "source",
      "list",
      storagePath,
    ]);
    const afterList = await readFile(storagePath, "utf8");

    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.source.list.ok",
      stdout: [
        "Environment source count: 3",
        "- source:beta - custom - Beta",
        "- source:alpha - environment-file - Alpha",
        "  Description: Alpha env source",
        "- source:gamma - user-provided - Gamma",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterList).toBe(beforeList);
    expectSafeEnvironmentOutput(result.stdout.join("\n"));
  });

  it("show is read-only, normalizes source id, fails for missing source, and stays safe", async () => {
    const storagePath = nextStorageFilePath("source-show");
    const snapshot = createEmptyCliCommandLibrarySnapshot();
    await saveCliCommandLibrary({
      storagePath,
      snapshot: {
        ...snapshot,
        library: {
          ...snapshot.library,
          environmentSources: [
            defineEnvironmentSource({
              id: "source:beta",
              kind: "custom",
              label: "Safe source label",
            }),
          ],
        },
      },
    });
    const beforeShow = await readFile(storagePath, "utf8");

    const result = await runCli([
      "environment",
      "source",
      "show",
      storagePath,
      " SOURCE:BETA ",
    ]);
    const missing = await runCli([
      "environment",
      "source",
      "show",
      storagePath,
      "source:missing",
    ]);
    const afterShow = await readFile(storagePath, "utf8");

    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.source.show.ok",
      stdout: [
        "Source ID: source:beta",
        "Kind: custom",
        "Label: Safe source label",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(missing).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.source.source.not-found",
      exitCode: 1,
    });
    expect(afterShow).toBe(beforeShow);
    expectSafeEnvironmentOutput(result.stdout.join("\n"));
  });

  it("fails safely when environment command or subcommand input is unsupported", async () => {
    expect(await runCli(["environment"])).toEqual({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.subcommand.required",
      stdout: [],
      stderr: [
        "Environment requires a subcommand.",
        "Usage: cmdry environment <create|list|show|edit|delete> ...",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["environment", "unknown"])).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.subcommand.unsupported",
      exitCode: 1,
    });
  });

  it("create rejects missing, blank, invalid, and duplicate input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("create-validation");
    await initializeCliCommandLibrary({ storagePath });

    const missingCases = [
      {
        argv: ["environment", "create"],
        issueCode: "cli.environment.storage-path.required",
        stderr: [
          "Environment create requires an explicit storage path.",
          ENVIRONMENT_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "create", storagePath],
        issueCode: "cli.environment.environment-id.required",
        stderr: [
          "Environment create requires an explicit environment id.",
          ENVIRONMENT_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "create", storagePath, "environment:qa"],
        issueCode: "cli.environment.name.required",
        stderr: [
          "Environment create requires an explicit environment name.",
          ENVIRONMENT_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "create", "   ", "environment:qa", "QA"],
        issueCode: "cli.environment.storage-path.blank",
        stderr: [
          "Environment create storage path must not be blank.",
          ENVIRONMENT_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "create", storagePath, "   ", "QA"],
        issueCode: "cli.environment.environment-id.blank",
        stderr: [
          "Environment create id must not be blank.",
          ENVIRONMENT_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "create", storagePath, "environment:qa", "   "],
        issueCode: "cli.environment.name.blank",
        stderr: [
          "Environment create name must not be blank.",
          ENVIRONMENT_CREATE_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of missingCases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "environment",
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
      "environment",
      "create",
      storagePath,
      "environment/qa",
      "QA",
    ]);
    expect(invalidId).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.environment-id.invalid",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeInvalid);

    await runCli([
      "environment",
      "create",
      storagePath,
      "environment:qa",
      "QA",
    ]);
    const beforeDuplicate = await readFile(storagePath, "utf8");
    const duplicate = await runCli([
      "environment",
      "create",
      storagePath,
      " Environment:QA ",
      "QA Duplicate",
    ]);
    const afterDuplicate = await readFile(storagePath, "utf8");

    expect(duplicate).toEqual({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.environment.duplicate",
      stdout: [],
      stderr: [
        "Environment ID already exists in the command library.",
        "Environment create will not save duplicate environment ids.",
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

    const emptyList = await runCli(["environment", "list", emptyStoragePath]);

    expect(emptyList).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.list.ok",
      stdout: [
        "Environment count: 0",
        "No environments saved yet.",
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
    const result = await runCli(["environment", "list", storagePath]);
    const afterList = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.list.ok",
      stdout: [
        "Environment count: 2",
        "- environment:production - baseline - production",
        "  Description: Production deployment context.",
        "  Production-like: yes (advisory only)",
        "- environment:qa - custom - QA",
        "  Description: Quality assurance environment.",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterList).toBe(beforeList);
    expectSafeEnvironmentOutput(outputText);
  });

  it("show is read-only, canonicalizes environment id, fails for missing environment, and stays safe", async () => {
    const storagePath = nextStorageFilePath("show");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeShow = await readFile(storagePath, "utf8");

    const result = await runCli([
      "environment",
      "show",
      storagePath,
      " Production ",
    ]);
    const missing = await runCli([
      "environment",
      "show",
      storagePath,
      "environment:missing",
    ]);
    const afterShow = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.show.ok",
      stdout: [
        "Environment ID: environment:production",
        "Name: production",
        "Kind: baseline",
        "Description: Production deployment context.",
        "Production-like: yes (advisory only)",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(missing).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.environment.not-found",
      exitCode: 1,
    });
    expect(afterShow).toBe(beforeShow);
    expectSafeEnvironmentOutput(outputText);
  });

  it("show and list reject missing explicit storage path and missing environment id", async () => {
    expect(await runCli(["environment", "list"])).toEqual({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.storage-path.required",
      stdout: [],
      stderr: [
        "Environment list requires an explicit storage path.",
        ENVIRONMENT_LIST_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["environment", "show"])).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.storage-path.required",
      exitCode: 1,
    });
    expect(await runCli(["environment", "show", "library.json"])).toEqual({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.environment-id.required",
      stdout: [],
      stderr: [
        "Environment show requires an explicit environment id.",
        ENVIRONMENT_SHOW_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("edit updates the selected environment name only and preserves id, kind, description, advisory fields, and unrelated data", async () => {
    const storagePath = nextStorageFilePath("edit");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeEdit = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "environment",
      "edit",
      storagePath,
      " Environment:QA ",
      " QA Review ",
    ]);
    const afterEdit = await readStoredSnapshot(storagePath);

    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.edit.ok",
      stdout: [
        "Updated environment.",
        "Environment ID: environment:qa",
        "Name: QA Review",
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
        workspaces: beforeEdit.library.workspaces,
        tags: beforeEdit.library.tags,
        environmentSources: beforeEdit.library.environmentSources,
        localStorage: beforeEdit.library.localStorage,
      },
    });
    expect(afterEdit.library.environments).toEqual([
      beforeEdit.library.environments[0],
      {
        ...beforeEdit.library.environments[1],
        name: "QA Review",
      },
    ]);
    expectSafeEnvironmentOutput(result.stdout.join("\n"));
  });

  it("edit rejects missing, blank, invalid, and missing-environment input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("edit-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["environment", "edit"],
        issueCode: "cli.environment.storage-path.required",
      },
      {
        argv: ["environment", "edit", storagePath],
        issueCode: "cli.environment.environment-id.required",
      },
      {
        argv: ["environment", "edit", storagePath, "environment:qa"],
        issueCode: "cli.environment.name.required",
      },
      {
        argv: ["environment", "edit", storagePath, " ", "QA"],
        issueCode: "cli.environment.environment-id.blank",
      },
      {
        argv: ["environment", "edit", storagePath, "environment:qa", " "],
        issueCode: "cli.environment.name.blank",
      },
      {
        argv: ["environment", "edit", storagePath, "environment/qa", "QA"],
        issueCode: "cli.environment.environment-id.invalid",
      },
      {
        argv: [
          "environment",
          "edit",
          storagePath,
          "environment:missing",
          "Missing",
        ],
        issueCode: "cli.environment.environment.not-found",
      },
    ] as const;

    for (const { argv, issueCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "environment",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("delete removes only the selected unreferenced environment and preserves unrelated data", async () => {
    const storagePath = nextStorageFilePath("delete");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeDelete = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "environment",
      "delete",
      storagePath,
      " Environment:QA ",
    ]);
    const afterDelete = await readStoredSnapshot(storagePath);

    expect(result).toEqual({
      success: true,
      commandName: "environment",
      issueCode: "cli.environment.delete.ok",
      stdout: [
        "Deleted environment.",
        "Environment ID: environment:qa",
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
        workspaces: beforeDelete.library.workspaces,
        tags: beforeDelete.library.tags,
        environmentSources: beforeDelete.library.environmentSources,
        localStorage: beforeDelete.library.localStorage,
      },
    });
    expect(afterDelete.library.environments).toEqual([
      beforeDelete.library.environments[0],
    ]);
    expectSafeEnvironmentOutput(result.stdout.join("\n"));
  });

  it("delete fails safely for missing environment and blocks referenced environment deletion without mutation", async () => {
    const storagePath = nextStorageFilePath("delete-blocked");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const beforeMissing = await readFile(storagePath, "utf8");
    const missing = await runCli([
      "environment",
      "delete",
      storagePath,
      "environment:missing",
    ]);
    expect(missing).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.environment.not-found",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeMissing);

    const beforeBlocked = await readFile(storagePath, "utf8");
    const blocked = await runCli([
      "environment",
      "delete",
      storagePath,
      "environment:production",
    ]);
    const afterBlocked = await readFile(storagePath, "utf8");
    const outputText = blocked.stderr.join("\n");

    expect(blocked).toEqual({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.environment.referenced",
      stdout: [],
      stderr: [
        "Environment is referenced by saved commands.",
        "Delete will not remove a referenced environment.",
        "Referenced command IDs: command:deploy",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(afterBlocked).toBe(beforeBlocked);
    expect(outputText).toContain("command:deploy");
    expectSafeEnvironmentOutput(outputText);
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");

    const snapshot = await readStoredSnapshot(storagePath);
    expect(snapshot.library.commands[0]?.environment).toEqual(
      defineBaselineEnvironment("production"),
    );
  });

  it("delete rejects missing or invalid input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("delete-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["environment", "delete"],
        issueCode: "cli.environment.storage-path.required",
        stderr: [
          "Environment delete requires an explicit storage path.",
          ENVIRONMENT_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "delete", storagePath],
        issueCode: "cli.environment.environment-id.required",
        stderr: [
          "Environment delete requires an explicit environment id.",
          ENVIRONMENT_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "delete", storagePath, " "],
        issueCode: "cli.environment.environment-id.blank",
        stderr: [
          "Environment delete id must not be blank.",
          ENVIRONMENT_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["environment", "delete", storagePath, "environment/qa"],
        issueCode: "cli.environment.environment-id.invalid",
        stderr: [
          "Environment delete id is not valid.",
          ENVIRONMENT_DELETE_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "environment",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("all environment mutation commands preserve unrelated commands and metadata collections", async () => {
    const storagePath = nextStorageFilePath("preserve-all");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    await runCli([
      "environment",
      "create",
      storagePath,
      "environment:docs",
      "Docs",
    ]);
    await runCli([
      "environment",
      "edit",
      storagePath,
      "environment:docs",
      "Documentation",
    ]);
    const beforeDelete = await readStoredSnapshot(storagePath);
    await runCli([
      "environment",
      "delete",
      storagePath,
      "environment:docs",
    ]);
    const afterDelete = await readStoredSnapshot(storagePath);

    expect(afterDelete.library.commands).toEqual(beforeDelete.library.commands);
    expect(afterDelete.library.workspaces).toEqual(
      beforeDelete.library.workspaces,
    );
    expect(afterDelete.library.tags).toEqual(beforeDelete.library.tags);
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

  it("fails safely for unsupported stored environment shapes", async () => {
    const storagePath = nextStorageFilePath("unsupported-shape");
    const snapshot = createEmptyCliCommandLibrarySnapshot();
    await writeJson(storagePath, {
      ...snapshot,
      library: {
        ...snapshot.library,
        environments: [
          {
            kind: "custom",
            id: "environment:broken",
            name: "\u0000",
          },
        ],
      },
    });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli(["environment", "list", storagePath]);

    expect(result).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.storage.invalid",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeFailure);
    expectSafeEnvironmentOutput(result.stderr.join("\n"));
  });

  it("keeps out-of-scope metadata association, filter, environment-source, and execution commands unavailable", async () => {
    expect(await runCli(["environment", "source"])).toEqual({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.source.subcommand.required",
      stdout: [],
      stderr: [
        "Environment source requires a subcommand.",
        ENVIRONMENT_SOURCE_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["environment", "source", "edit", "./library.json"])).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.source.subcommand.unsupported",
      exitCode: 1,
    });
    expect(await runCli(["environment", "source", "delete", "./library.json"])).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.source.subcommand.unsupported",
      exitCode: 1,
    });
    expect(await runCli(["environment", "source", "unknown", "./library.json"]))
      .toMatchObject({
        success: false,
        commandName: "environment",
        issueCode: "cli.environment.source.subcommand.unsupported",
        exitCode: 1,
      });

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

    for (const argv of [
      ["command", "environment-source"],
    ]) {
      expect(await runCli(argv)).toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
    }

    expect(await runCli(["list", "environment", "storage.json"]))
      .toMatchObject({
        success: false,
        commandName: "list",
        issueCode: "cli.argument.unexpected",
        exitCode: 1,
      });
    expect(await runCli(["search", "environment", "storage.json", "prod"]))
      .toMatchObject({
        success: false,
        commandName: "search",
        issueCode: "cli.argument.unexpected",
        exitCode: 1,
      });
  });

  it("documents environment commands in help without advertising deferred environment-source or execution commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain(
      "  cmdry environment create <storage-path> <environment-id> <name>",
    );
    expect(helpText).toContain(
      "  commandary environment create <storage-path> <environment-id> <name>",
    );
    expect(helpText).toContain("  cmdry environment list <storage-path>");
    expect(helpText).toContain(
      "  cmdry environment source create <storage-path> <source-id> <kind> <label>",
    );
    expect(helpText).toContain(
      "  commandary environment source create <storage-path> <source-id> <kind> <label>",
    );
    expect(helpText).toContain("  cmdry environment source list <storage-path>");
    expect(helpText).toContain(
      "  commandary environment source list <storage-path>",
    );
    expect(helpText).toContain(
      "  cmdry environment source show <storage-path> <source-id>",
    );
    expect(helpText).toContain(
      "  commandary environment source show <storage-path> <source-id>",
    );
    expect(helpText).toContain(
      "  commandary environment delete <storage-path> <environment-id>",
    );
    expect(helpText).toContain(
      "  environment Manage environment metadata with explicit storage paths.",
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
    expect(helpText).not.toContain("cmdry environment source edit");
    expect(helpText).not.toContain("cmdry environment source delete");
    expect(helpText).toContain("cmdry command environment set");
    expect(helpText).toContain("cmdry command environment clear");
  });
});

function metadataRichSnapshot(): CommandLibraryStorageSnapshot {
  const apiWorkspace = defineWorkspace({
    id: "workspace:api",
    name: "API",
    context: "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
  });
  const apiTag = defineTag({
    id: "tag:api",
    label: "API",
    description: "Public API tag",
  });
  const commandTag = defineTag({
    id: "tag:api",
    label: "SHOULD_NOT_PRINT_COMMAND_TAG_LABEL",
  });
  const productionEnvironment = defineBaselineEnvironment("production", {
    description: "Production deployment context.",
  });
  const qaEnvironment = {
    ...defineCustomEnvironment("QA", {
      id: "environment:qa",
      description: "Quality assurance environment.",
    }),
    productionLike: false,
    unsafeValue: "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
  };
  const commandEnvironment = defineBaselineEnvironment("production");
  const environmentSource = defineEnvironmentSource({
    id: "source:manual-production",
    kind: "user-provided",
    label: "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_LABEL",
    description: "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_VALUE",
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
          tags: [commandTag],
          environment: commandEnvironment,
          environmentSource,
          variables: [variable],
          sensitivity: {
            sensitiveVariableNames: [variable.name],
            notes: "SHOULD_NOT_PRINT_SECRET_REFERENCE",
          },
        }),
      ],
      tags: [apiTag],
      workspaces: [apiWorkspace],
      environments: [productionEnvironment, qaEnvironment],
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

function expectSafeEnvironmentOutput(outputText: string): void {
  [
    "SHOULD_NOT_PRINT_TEMPLATE",
    "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
    "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    "SHOULD_NOT_PRINT_COMMAND_TAG_LABEL",
    "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
    "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_LABEL",
    "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_VALUE",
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

function absoluteStorageFilePath(label: string): string {
  return join(process.cwd(), nextStorageFilePath(label));
}

interface CommandaryScriptResult {
  readonly exitCode: number | null;
  readonly stdout: readonly string[];
  readonly stderr: readonly string[];
}

function runCommandaryScript(
  args: readonly string[],
): Promise<CommandaryScriptResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      pnpmExecutable,
      [
        "--silent",
        "--filter",
        "@commandary/cli",
        "commandary",
        ...args,
      ],
      {
        cwd: repoRoot,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let stderr = "";

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (exitCode) => {
      resolve({
        exitCode,
        stdout: outputLines(stdout),
        stderr: outputLines(stderr),
      });
    });
  });
}

function outputLines(output: string): readonly string[] {
  const trimmed = output.trimEnd();
  return trimmed.length === 0 ? [] : Object.freeze(trimmed.split(/\r?\n/u));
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
