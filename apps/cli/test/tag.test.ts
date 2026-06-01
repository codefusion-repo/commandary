import { spawn } from "node:child_process";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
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
  TAG_CREATE_USAGE_OUTPUT,
  TAG_DELETE_USAGE_OUTPUT,
  TAG_EDIT_USAGE_OUTPUT,
  TAG_LIST_USAGE_OUTPUT,
  TAG_SHOW_USAGE_OUTPUT,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  loadCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-tag");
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

describe("cli tag command", () => {
  it("routes cmdry tag create with explicit storage path and creates a normalized tag", async () => {
    const storagePath = nextStorageFilePath("cmdry-create");
    await initializeCliCommandLibrary({ storagePath });

    const argv = [
      "tag",
      "create",
      storagePath,
      " Tag:API ",
      " API Service ",
    ];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const storedSnapshot = await readStoredSnapshot(storagePath);
    const loadResult = await loadCliCommandLibrary({ storagePath });

    expect(parsed).toEqual({
      ok: true,
      commandName: "tag",
      source: "command",
      rawArguments: argv,
      tagSubcommand: "create",
      storagePath,
      tagId: " Tag:API ",
      tagLabel: " API Service ",
    });
    expect(result).toEqual({
      success: true,
      commandName: "tag",
      issueCode: "cli.tag.create.ok",
      stdout: [
        "Created tag.",
        "Tag ID: tag:api",
        "Label: API Service",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(storedSnapshot).toMatchObject({
      kind: "command-library-storage-snapshot",
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      library: {
        tags: [
          {
            id: "tag:api",
            label: "API Service",
          },
        ],
      },
      sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
    });
    expect(loadResult).toMatchObject({
      ok: true,
      value: storedSnapshot,
    });
    expectSafeTagOutput(result.stdout.join("\n"));
  });

  it("uses runCli internals for tag create behavior", async () => {
    const storagePath = nextStorageFilePath("commandary-create");
    await initializeCliCommandLibrary({ storagePath });

    const result = await runCli([
      "tag",
      "create",
      storagePath,
      "tag:web",
      "Web",
    ]);

    expect(result).toMatchObject({
      success: true,
      commandName: "tag",
      issueCode: "cli.tag.create.ok",
      exitCode: 0,
    });
    expect((await readStoredSnapshot(storagePath)).library.tags).toEqual([
      {
        id: "tag:web",
        label: "Web",
      },
    ]);
  });

  it("invokes the commandary script for tag create and show behavior", async () => {
    const storagePath = absoluteStorageFilePath("commandary-process-create");
    await initializeCliCommandLibrary({ storagePath });

    const create = await runCommandaryScript([
      "tag",
      "create",
      storagePath,
      " Tag:OPS ",
      " Ops ",
    ]);
    const show = await runCommandaryScript([
      "tag",
      "show",
      storagePath,
      " tag:ops ",
    ]);

    expect(create).toEqual({
      exitCode: 0,
      stdout: [
        "Created tag.",
        "Tag ID: tag:ops",
        "Label: Ops",
      ],
      stderr: [],
    });
    expect(show).toEqual({
      exitCode: 0,
      stdout: [
        "Tag ID: tag:ops",
        "Label: Ops",
      ],
      stderr: [],
    });
    expect((await readStoredSnapshot(storagePath)).library.tags).toEqual([
      {
        id: "tag:ops",
        label: "Ops",
      },
    ]);
    expectSafeTagOutput(create.stdout.join("\n"));
    expectSafeTagOutput(show.stdout.join("\n"));
  });

  it("commandary tag create exits non-zero for missing args without mutating storage", async () => {
    const storagePath = absoluteStorageFilePath("commandary-process-failure");
    await initializeCliCommandLibrary({ storagePath });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCommandaryScript([
      "tag",
      "create",
      storagePath,
    ]);

    expect(result).toEqual({
      exitCode: 1,
      stdout: [],
      stderr: [
        "Tag create requires an explicit tag id.",
        TAG_CREATE_USAGE_OUTPUT,
      ],
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeFailure);
    expectSafeTagOutput(result.stderr.join("\n"));
  });

  it("fails safely when tag command or subcommand input is unsupported", async () => {
    expect(await runCli(["tag"])).toEqual({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.subcommand.required",
      stdout: [],
      stderr: [
        "Tag requires a subcommand.",
        "Usage: cmdry tag <create|list|show|edit|delete> ...",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["tag", "unknown"])).toMatchObject({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.subcommand.unsupported",
      exitCode: 1,
    });
  });

  it("create rejects missing, blank, invalid, and duplicate input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("create-validation");
    await initializeCliCommandLibrary({ storagePath });

    const missingCases = [
      {
        argv: ["tag", "create"],
        issueCode: "cli.tag.storage-path.required",
        stderr: [
          "Tag create requires an explicit storage path.",
          TAG_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "create", storagePath],
        issueCode: "cli.tag.tag-id.required",
        stderr: [
          "Tag create requires an explicit tag id.",
          TAG_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "create", storagePath, "tag:api"],
        issueCode: "cli.tag.label.required",
        stderr: [
          "Tag create requires an explicit tag label.",
          TAG_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "create", "   ", "tag:api", "API"],
        issueCode: "cli.tag.storage-path.blank",
        stderr: [
          "Tag create storage path must not be blank.",
          TAG_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "create", storagePath, "   ", "API"],
        issueCode: "cli.tag.tag-id.blank",
        stderr: [
          "Tag create id must not be blank.",
          TAG_CREATE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "create", storagePath, "tag:api", "   "],
        issueCode: "cli.tag.label.blank",
        stderr: [
          "Tag create label must not be blank.",
          TAG_CREATE_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of missingCases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "tag",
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
      "tag",
      "create",
      storagePath,
      "tag/api",
      "API",
    ]);
    expect(invalidId).toMatchObject({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.tag-id.invalid",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeInvalid);

    await runCli([
      "tag",
      "create",
      storagePath,
      "tag:api",
      "API",
    ]);
    const beforeDuplicate = await readFile(storagePath, "utf8");
    const duplicate = await runCli([
      "tag",
      "create",
      storagePath,
      " Tag:API ",
      "API Duplicate",
    ]);
    const afterDuplicate = await readFile(storagePath, "utf8");

    expect(duplicate).toEqual({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.tag.duplicate",
      stdout: [],
      stderr: [
        "Tag ID already exists in the command library.",
        "Tag create will not save duplicate tag ids.",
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

    const emptyList = await runCli(["tag", "list", emptyStoragePath]);

    expect(emptyList).toEqual({
      success: true,
      commandName: "tag",
      issueCode: "cli.tag.list.ok",
      stdout: [
        "Tag count: 0",
        "No tags saved yet.",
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
    const result = await runCli(["tag", "list", storagePath]);
    const afterList = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "tag",
      issueCode: "cli.tag.list.ok",
      stdout: [
        "Tag count: 2",
        "- tag:api - API",
        "  Description: Public API tag",
        "- tag:web - Web",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterList).toBe(beforeList);
    expectSafeTagOutput(outputText);
  });

  it("show is read-only, normalizes tag id, fails for missing tag, and does not print tag context", async () => {
    const storagePath = nextStorageFilePath("show");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeShow = await readFile(storagePath, "utf8");

    const result = await runCli([
      "tag",
      "show",
      storagePath,
      " Tag:API ",
    ]);
    const missing = await runCli([
      "tag",
      "show",
      storagePath,
      "tag:missing",
    ]);
    const afterShow = await readFile(storagePath, "utf8");
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "tag",
      issueCode: "cli.tag.show.ok",
      stdout: [
        "Tag ID: tag:api",
        "Label: API",
        "Description: Public API tag",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(missing).toMatchObject({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.tag.not-found",
      exitCode: 1,
    });
    expect(afterShow).toBe(beforeShow);
    expectSafeTagOutput(outputText);
  });

  it("show and list reject missing explicit storage path and missing tag id", async () => {
    expect(await runCli(["tag", "list"])).toEqual({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.storage-path.required",
      stdout: [],
      stderr: [
        "Tag list requires an explicit storage path.",
        TAG_LIST_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["tag", "show"])).toMatchObject({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.storage-path.required",
      exitCode: 1,
    });
    expect(await runCli(["tag", "show", "library.json"])).toEqual({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.tag-id.required",
      stdout: [],
      stderr: [
        "Tag show requires an explicit tag id.",
        TAG_SHOW_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("edit updates the selected tag label only and preserves id, description, and unrelated data", async () => {
    const storagePath = nextStorageFilePath("edit");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeEdit = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "tag",
      "edit",
      storagePath,
      " Tag:API ",
      " API Platform ",
    ]);
    const afterEdit = await readStoredSnapshot(storagePath);

    expect(result).toEqual({
      success: true,
      commandName: "tag",
      issueCode: "cli.tag.edit.ok",
      stdout: [
        "Updated tag.",
        "Tag ID: tag:api",
        "Label: API Platform",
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
        environments: beforeEdit.library.environments,
        environmentSources: beforeEdit.library.environmentSources,
        localStorage: beforeEdit.library.localStorage,
      },
    });
    expect(afterEdit.library.tags).toEqual([
      {
        ...beforeEdit.library.tags[0],
        label: "API Platform",
      },
      beforeEdit.library.tags[1],
    ]);
    expectSafeTagOutput(result.stdout.join("\n"));
  });

  it("edit rejects missing, blank, invalid, and missing-tag input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("edit-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["tag", "edit"],
        issueCode: "cli.tag.storage-path.required",
      },
      {
        argv: ["tag", "edit", storagePath],
        issueCode: "cli.tag.tag-id.required",
      },
      {
        argv: ["tag", "edit", storagePath, "tag:api"],
        issueCode: "cli.tag.label.required",
      },
      {
        argv: ["tag", "edit", storagePath, " ", "API"],
        issueCode: "cli.tag.tag-id.blank",
      },
      {
        argv: ["tag", "edit", storagePath, "tag:api", " "],
        issueCode: "cli.tag.label.blank",
      },
      {
        argv: ["tag", "edit", storagePath, "tag/api", "API"],
        issueCode: "cli.tag.tag-id.invalid",
      },
      {
        argv: ["tag", "edit", storagePath, "tag:missing", "Missing"],
        issueCode: "cli.tag.tag.not-found",
      },
    ] as const;

    for (const { argv, issueCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "tag",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("delete removes only the selected unreferenced tag and preserves unrelated data", async () => {
    const storagePath = nextStorageFilePath("delete");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });
    const beforeDelete = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "tag",
      "delete",
      storagePath,
      " Tag:WEB ",
    ]);
    const afterDelete = await readStoredSnapshot(storagePath);

    expect(result).toEqual({
      success: true,
      commandName: "tag",
      issueCode: "cli.tag.delete.ok",
      stdout: [
        "Deleted tag.",
        "Tag ID: tag:web",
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
        environments: beforeDelete.library.environments,
        environmentSources: beforeDelete.library.environmentSources,
        localStorage: beforeDelete.library.localStorage,
      },
    });
    expect(afterDelete.library.tags).toEqual([
      beforeDelete.library.tags[0],
    ]);
    expectSafeTagOutput(result.stdout.join("\n"));
  });

  it("delete fails safely for missing tag and blocks referenced tag deletion without mutation", async () => {
    const storagePath = nextStorageFilePath("delete-blocked");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const beforeMissing = await readFile(storagePath, "utf8");
    const missing = await runCli([
      "tag",
      "delete",
      storagePath,
      "tag:missing",
    ]);
    expect(missing).toMatchObject({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.tag.not-found",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeMissing);

    const beforeBlocked = await readFile(storagePath, "utf8");
    const blocked = await runCli([
      "tag",
      "delete",
      storagePath,
      "tag:api",
    ]);
    const afterBlocked = await readFile(storagePath, "utf8");
    const outputText = blocked.stderr.join("\n");

    expect(blocked).toEqual({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.tag.referenced",
      stdout: [],
      stderr: [
        "Tag is referenced by saved commands.",
        "Delete will not remove a referenced tag.",
        "Referenced command IDs: command:deploy",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(afterBlocked).toBe(beforeBlocked);
    expect(outputText).toContain("command:deploy");
    expectSafeTagOutput(outputText);
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");

    const snapshot = await readStoredSnapshot(storagePath);
    expect(snapshot.library.commands[0]?.tags).toEqual([
      {
        id: "tag:api",
        label: "SHOULD_NOT_PRINT_COMMAND_TAG_LABEL",
      },
    ]);
  });

  it("delete rejects missing or invalid input without mutating storage", async () => {
    const storagePath = nextStorageFilePath("delete-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["tag", "delete"],
        issueCode: "cli.tag.storage-path.required",
        stderr: [
          "Tag delete requires an explicit storage path.",
          TAG_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "delete", storagePath],
        issueCode: "cli.tag.tag-id.required",
        stderr: [
          "Tag delete requires an explicit tag id.",
          TAG_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "delete", storagePath, " "],
        issueCode: "cli.tag.tag-id.blank",
        stderr: [
          "Tag delete id must not be blank.",
          TAG_DELETE_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["tag", "delete", storagePath, "tag/api"],
        issueCode: "cli.tag.tag-id.invalid",
        stderr: [
          "Tag delete id is not valid.",
          TAG_DELETE_USAGE_OUTPUT,
        ],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "tag",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("all tag mutation commands preserve unrelated commands and metadata collections", async () => {
    const storagePath = nextStorageFilePath("preserve-all");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: metadataRichSnapshot(),
    });

    await runCli([
      "tag",
      "create",
      storagePath,
      "tag:docs",
      "Docs",
    ]);
    await runCli([
      "tag",
      "edit",
      storagePath,
      "tag:docs",
      "Documentation",
    ]);
    const beforeDelete = await readStoredSnapshot(storagePath);
    await runCli([
      "tag",
      "delete",
      storagePath,
      "tag:docs",
    ]);
    const afterDelete = await readStoredSnapshot(storagePath);

    expect(afterDelete.library.commands).toEqual(beforeDelete.library.commands);
    expect(afterDelete.library.workspaces).toEqual(
      beforeDelete.library.workspaces,
    );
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

  it("fails safely for unsupported stored tag shapes", async () => {
    const storagePath = nextStorageFilePath("unsupported-shape");
    const snapshot = createEmptyCliCommandLibrarySnapshot();
    await writeJson(storagePath, {
      ...snapshot,
      library: {
        ...snapshot.library,
        tags: [
          {
            id: "tag:broken",
            label: "\u0000",
          },
        ],
      },
    });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli(["tag", "list", storagePath]);

    expect(result).toMatchObject({
      success: false,
      commandName: "tag",
      issueCode: "cli.tag.storage.invalid",
      exitCode: 1,
    });
    expect(await readFile(storagePath, "utf8")).toBe(beforeFailure);
    expectSafeTagOutput(result.stderr.join("\n"));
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

    for (const argv of [
      ["command", "tag"],
      ["command", "tags"],
      ["command", "environment"],
    ]) {
      expect(await runCli(argv)).toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
    }

    expect(await runCli(["list", "tag", "storage.json"])).toMatchObject({
      success: false,
      commandName: "list",
      issueCode: "cli.argument.unexpected",
      exitCode: 1,
    });
    expect(await runCli(["search", "tag", "storage.json", "api"]))
      .toMatchObject({
        success: false,
        commandName: "search",
        issueCode: "cli.argument.unexpected",
        exitCode: 1,
      });
    expect(await runCli(["environment", "source"])).toMatchObject({
      success: false,
      commandName: "environment",
      issueCode: "cli.environment.source.subcommand.required",
      exitCode: 1,
    });
  });

  it("documents tag commands in help without advertising deferred metadata or execution commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain(
      "  cmdry tag create <storage-path> <tag-id> <label>",
    );
    expect(helpText).toContain(
      "  commandary tag create <storage-path> <tag-id> <label>",
    );
    expect(helpText).toContain("  cmdry tag list <storage-path>");
    expect(helpText).toContain(
      "  commandary tag delete <storage-path> <tag-id>",
    );
    expect(helpText).toContain(
      "  tag        Manage tag metadata with explicit storage paths.",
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
    context: "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
  });
  const webWorkspace = defineWorkspace({
    id: "workspace:web",
    name: "Web",
    context: "SHOULD_NOT_PRINT_WEB_CONTEXT",
  });
  const apiTag = defineTag({
    id: "tag:api",
    label: "API",
    description: "Public API tag",
  });
  const webTag = defineTag({
    id: "tag:web",
    label: "Web",
  });
  const commandTag = defineTag({
    id: "tag:api",
    label: "SHOULD_NOT_PRINT_COMMAND_TAG_LABEL",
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
          tags: [commandTag],
          environment,
          environmentSource,
          variables: [variable],
          sensitivity: {
            sensitiveVariableNames: [variable.name],
            notes: "SHOULD_NOT_PRINT_SECRET_REFERENCE",
          },
        }),
      ],
      tags: [apiTag, webTag],
      workspaces: [apiWorkspace, webWorkspace],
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

function expectSafeTagOutput(outputText: string): void {
  [
    "SHOULD_NOT_PRINT_TEMPLATE",
    "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
    "SHOULD_NOT_PRINT_WEB_CONTEXT",
    "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    "SHOULD_NOT_PRINT_COMMAND_TAG_LABEL",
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

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
