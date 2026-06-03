import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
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
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-command");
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

describe("cli command metadata association", () => {
  it("parses command workspace, command tags, command environment, and command environment-source argument shapes", () => {
    const parsedSet = parseCliArguments([
      "command",
      "workspace",
      "set",
      "./library.json",
      "command:deploy",
      "workspace:web",
    ]);
    const parsedClear = parseCliArguments([
      "command",
      "workspace",
      "clear",
      "./library.json",
      "command:deploy",
    ]);
    const parsedTagsSet = parseCliArguments([
      "command",
      "tags",
      "set",
      "./library.json",
      "command:deploy",
      "tag:deploy",
      "tag:api",
    ]);
    const parsedTagsAdd = parseCliArguments([
      "command",
      "tags",
      "add",
      "./library.json",
      "command:deploy",
      "tag:api",
    ]);
    const parsedTagsClear = parseCliArguments([
      "command",
      "tags",
      "clear",
      "./library.json",
      "command:deploy",
    ]);
    const parsedEnvironmentSet = parseCliArguments([
      "command",
      "environment",
      "set",
      "./library.json",
      "command:deploy",
      "environment:staging",
    ]);
    const parsedEnvironmentClear = parseCliArguments([
      "command",
      "environment",
      "clear",
      "./library.json",
      "command:deploy",
    ]);
    const parsedEnvironmentSourceSet = parseCliArguments([
      "command",
      "environment-source",
      "set",
      "./library.json",
      "command:deploy",
      "source:manual",
    ]);
    const parsedEnvironmentSourceClear = parseCliArguments([
      "command",
      "environment-source",
      "clear",
      "./library.json",
      "command:deploy",
    ]);
    const parsedCommandRoot = parseCliArguments(["command"]);

    expect(parsedSet).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandWorkspaceSubcommand: "set",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
      commandWorkspaceId: "workspace:web",
    });

    expect(parsedClear).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandWorkspaceSubcommand: "clear",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
    });

    expect(parsedTagsSet).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandTagsSubcommand: "set",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
      commandTagIds: ["tag:deploy", "tag:api"],
    });

    expect(parsedTagsAdd).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandTagsSubcommand: "add",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
      commandTagIds: ["tag:api"],
    });

    expect(parsedTagsClear).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandTagsSubcommand: "clear",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
    });

    expect(parsedEnvironmentSet).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandEnvironmentSubcommand: "set",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
      commandEnvironmentId: "environment:staging",
    });

    expect(parsedEnvironmentClear).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandEnvironmentSubcommand: "clear",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
    });

    expect(parsedEnvironmentSourceSet).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandEnvironmentSourceSubcommand: "set",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
      commandEnvironmentSourceId: "source:manual",
    });

    expect(parsedEnvironmentSourceClear).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      commandEnvironmentSourceSubcommand: "clear",
      storagePath: "./library.json",
      commandCommandId: "command:deploy",
    });

    expect(parsedCommandRoot).toMatchObject({
      ok: true,
      commandName: "command",
      source: "command",
      rawArguments: ["command"],
    });
  });

  it("fails safely for command/workspace subcommand coverage", async () => {
    expect(await runCli(["command"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.required",
        exitCode: 1,
      });
    expect(await runCli(["command", "workspace"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.required",
        exitCode: 1,
      });
    expect(await runCli(["command", "tags"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.required",
        exitCode: 1,
      });
    expect(await runCli(["command", "environment"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.required",
        exitCode: 1,
      });
    expect(await runCli(["command", "environment-source"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.required",
        exitCode: 1,
      });
    expect(await runCli(["command", "unknown"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
    expect(await runCli(["command", "workspace", "unknown"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
    expect(await runCli(["command", "tags", "unknown"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
    expect(await runCli(["command", "environment", "unknown"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
    expect(await runCli(["command", "environment-source", "unknown"]))
      .toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
  });

  it("associates an existing command with an existing workspace by explicit storage path", async () => {
    const storagePath = nextStorageFilePath("set");
    await initializeCliCommandLibrary({ storagePath });
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "workspace",
      "set",
      storagePath,
      "command:deploy",
      "workspace:web",
    ]);
    const after = await readStoredSnapshot(storagePath);

    const beforeTarget = before.library.commands[0];
    const afterTarget = after.library.commands[0];
    if (beforeTarget === undefined || afterTarget === undefined) {
      throw new Error("Expected command workspace set fixture commands.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.workspace.set.ok",
      stdout: [
        "Updated command workspace.",
        "Command ID: command:deploy",
        "Workspace ID: workspace:web",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterTarget).toMatchObject({
      ...withoutWorkspace(beforeTarget),
      workspace: {
        workspaceId: "workspace:web",
        label: "Web",
      },
    });
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.tags).toEqual(before.library.tags);
    expect(after.library.environments).toEqual(before.library.environments);
    expect(after.library.environmentSources).toEqual(before.library.environmentSources);
    expect(after.library.localStorage).toEqual(before.library.localStorage);
    expect(after.sensitiveDataPolicy).toEqual(before.sensitiveDataPolicy);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
  });

  it("invokes the commandary script for command workspace set and clear behavior", async () => {
    const storagePath = absoluteStorageFilePath("commandary-process");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const set = await runCommandaryScript([
      "command",
      "workspace",
      "set",
      storagePath,
      "command:deploy",
      "workspace:web",
    ]);
    const clear = await runCommandaryScript([
      "command",
      "workspace",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const stored = await readStoredSnapshot(storagePath);

    expect(set).toEqual({
      exitCode: 0,
      stdout: [
        "Updated command workspace.",
        "Command ID: command:deploy",
        "Workspace ID: workspace:web",
      ],
      stderr: [],
    });
    expect(clear).toEqual({
      exitCode: 0,
      stdout: [
        "Cleared command workspace.",
        "Command ID: command:deploy",
      ],
      stderr: [],
    });
    expect(stored.library.commands[0]?.workspace).toBeUndefined();
    expectSafeCommandWorkspaceOutput(set.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(clear.stdout.join("\n"));
  });

  it("set fails safely for missing, blank, invalid, and unsafe references without saving", async () => {
    const storagePath = nextStorageFilePath("set-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const cases = [
      { argv: ["command", "workspace", "set"], issueCode: "cli.command.storage-path.required" },
      { argv: ["command", "workspace", "set", storagePath], issueCode: "cli.command.command-id.required" },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "command:deploy",
        ],
        issueCode: "cli.command.workspace-id.required",
      },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "   ",
          "workspace:web",
        ],
        issueCode: "cli.command.command-id.blank",
      },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "command:deploy",
          "   ",
        ],
        issueCode: "cli.command.workspace-id.blank",
      },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "command/deploy",
          "workspace:web",
        ],
        issueCode: "cli.command.command-id.invalid",
      },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "command:deploy",
          "workspace/api",
        ],
        issueCode: "cli.command.workspace-id.invalid",
      },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "command:missing",
          "workspace:web",
        ],
        issueCode: "cli.command.command.not-found",
      },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "command:deploy",
          "workspace:missing",
        ],
        issueCode: "cli.command.workspace.missing",
      },
      {
        argv: [
          "command",
          "workspace",
          "set",
          storagePath,
          "command:deploy",
          "workspace:web",
          "extra",
        ],
        issueCode: "cli.argument.unexpected",
      },
    ] as const;

    for (const { argv, issueCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
    }

    const brokenStoragePath = nextStorageFilePath("set-bad-shape");
    const base = commandMetadataRichSnapshot();
    await writeJson(brokenStoragePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      library: {
        ...(createEmptyCliCommandLibrarySnapshot().library),
        ...base.library,
        commands: [
          {
            ...base.library.commands[0],
            workspace: {
              workspaceId: 123,
            },
          },
          base.library.commands[1],
        ],
      },
    });

    const beforeBad = await readFile(brokenStoragePath, "utf8");
    const badResult = await runCli([
      "command",
      "workspace",
      "set",
      brokenStoragePath,
      "command:deploy",
      "workspace:web",
    ]);
    const afterBad = await readFile(brokenStoragePath, "utf8");

    expect(badResult).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      exitCode: 1,
    });
    expect(afterBad).toBe(beforeBad);
    expectSafeCommandWorkspaceOutput(badResult.stderr.join("\n"));
  });

  it("clears workspace association and preserves command/collection details", async () => {
    const storagePath = nextStorageFilePath("clear");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "workspace",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const afterTarget = after.library.commands[0];
    if (beforeTarget === undefined || afterTarget === undefined) {
      throw new Error("Expected command workspace clear fixture commands.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.workspace.clear.ok",
      stdout: [
        "Cleared command workspace.",
        "Command ID: command:deploy",
      ],
      stderr: [],
      exitCode: 0,
    });

    expect(afterTarget).toMatchObject(withoutWorkspace(beforeTarget));
    expect(afterTarget?.workspace).toBeUndefined();
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.tags).toEqual(before.library.tags);
    expect(after.library.environments).toEqual(before.library.environments);
    expect(after.library.environmentSources).toEqual(before.library.environmentSources);
    expect(after.library.localStorage).toEqual(before.library.localStorage);
    expect(after.sensitiveDataPolicy).toEqual(before.sensitiveDataPolicy);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
  });

  it("clear fails safely for missing, blank, and unknown command without mutation", async () => {
    const storagePath = nextStorageFilePath("clear-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const cases = [
      { argv: ["command", "workspace", "clear"], issueCode: "cli.command.storage-path.required" },
      { argv: ["command", "workspace", "clear", storagePath], issueCode: "cli.command.command-id.required" },
      {
        argv: [
          "command",
          "workspace",
          "clear",
          storagePath,
          "   ",
        ],
        issueCode: "cli.command.command-id.blank",
      },
      {
        argv: [
          "command",
          "workspace",
          "clear",
          storagePath,
          "command:missing",
        ],
        issueCode: "cli.command.command.not-found",
      },
      {
        argv: [
          "command",
          "workspace",
          "clear",
          storagePath,
          "command:deploy",
          "extra",
        ],
        issueCode: "cli.argument.unexpected",
      },
    ] as const;

    for (const { argv, issueCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
    }

    const successfulClear = await runCli([
      "command",
      "workspace",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    expect(successfulClear).toMatchObject({
      success: true,
      commandName: "command",
      issueCode: "cli.command.workspace.clear.ok",
      exitCode: 0,
    });

    const beforeNoop = await readStoredSnapshot(storagePath);
    const noopResult = await runCli([
      "command",
      "workspace",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const afterNoop = await readStoredSnapshot(storagePath);

    expect(noopResult).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.workspace.noop",
      exitCode: 1,
    });
    expect(afterNoop).toEqual(beforeNoop);

    const brokenStoragePath = nextStorageFilePath("clear-bad-shape");
    const base = commandMetadataRichSnapshot();
    await writeJson(brokenStoragePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      library: {
        ...(createEmptyCliCommandLibrarySnapshot().library),
        ...base.library,
        commands: [
          {
            ...base.library.commands[0],
            commandTemplate: 123,
          },
          base.library.commands[1],
        ],
      },
    });

    const beforeBroken = await readFile(brokenStoragePath, "utf8");
    const brokenResult = await runCli([
      "command",
      "workspace",
      "clear",
      brokenStoragePath,
      "command:deploy",
    ]);
    const afterBroken = await readFile(brokenStoragePath, "utf8");

    expect(brokenResult).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      exitCode: 1,
    });
    expect(afterBroken).toBe(beforeBroken);
  });

  it("handles no-op workspace set deterministically without saving", async () => {
    const storagePath = nextStorageFilePath("set-noop");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });
    const before = await readStoredSnapshot(storagePath);

    const result = await runCli([
      "command",
      "workspace",
      "set",
      storagePath,
      "command:deploy",
      "workspace:api",
    ]);
    const after = await readStoredSnapshot(storagePath);

    expect(result).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.workspace.noop",
      exitCode: 1,
    });
    expect(after).toEqual(before);
    expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
  });

  it("sets command tags by replacing only the selected command tag associations", async () => {
    const storagePath = nextStorageFilePath("tags-set");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "tags",
      "set",
      storagePath,
      "command:deploy",
      "tag:test",
      "tag:database",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const afterTarget = after.library.commands[0];
    if (beforeTarget === undefined || afterTarget === undefined) {
      throw new Error("Expected command tags set fixture commands.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.tags.set.ok",
      stdout: [
        "Updated command tags.",
        "Command ID: command:deploy",
        "Tag IDs: tag:test, tag:database",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterTarget).toEqual({
      ...beforeTarget,
      tags: [
        before.library.tags[1],
        before.library.tags[2],
      ],
    });
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.tags).toEqual(before.library.tags);
    expect(after.library.workspaces).toEqual(before.library.workspaces);
    expect(after.library.environments).toEqual(before.library.environments);
    expect(after.library.environmentSources).toEqual(before.library.environmentSources);
    expect(after.library.localStorage).toEqual(before.library.localStorage);
    expect(after.sensitiveDataPolicy).toEqual(before.sensitiveDataPolicy);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("adds command tags by appending new tags and preserving existing order", async () => {
    const storagePath = nextStorageFilePath("tags-add");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "tags",
      "add",
      storagePath,
      "command:deploy",
      "tag:test",
      "tag:database",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const deployTag = before.library.tags[0];
    const testTag = before.library.tags[1];
    const databaseTag = before.library.tags[2];
    if (
      beforeTarget === undefined ||
      deployTag === undefined ||
      testTag === undefined ||
      databaseTag === undefined
    ) {
      throw new Error("Expected command tags add fixture records.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.tags.add.ok",
      stdout: [
        "Added command tags.",
        "Command ID: command:deploy",
        "Tag IDs: tag:test, tag:database",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(commandTagIds(after.library.commands[0])).toEqual([
      "tag:deploy",
      "tag:test",
      "tag:database",
    ]);
    expect(after.library.commands[0]).toEqual({
      ...beforeTarget,
      tags: [deployTag, testTag, databaseTag],
    });
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.tags).toEqual(before.library.tags);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("removes command tags and preserves remaining selected-command tag order", async () => {
    const storagePath = nextStorageFilePath("tags-remove");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot({
        deployTagIds: ["tag:deploy", "tag:test", "tag:database"],
      }),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "tags",
      "remove",
      storagePath,
      "command:deploy",
      "tag:test",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const deployTag = before.library.tags[0];
    const databaseTag = before.library.tags[2];
    if (
      beforeTarget === undefined ||
      deployTag === undefined ||
      databaseTag === undefined
    ) {
      throw new Error("Expected command tags remove fixture records.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.tags.remove.ok",
      stdout: [
        "Removed command tags.",
        "Command ID: command:deploy",
        "Tag IDs: tag:test",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(commandTagIds(after.library.commands[0])).toEqual([
      "tag:deploy",
      "tag:database",
    ]);
    expect(after.library.commands[0]).toEqual({
      ...beforeTarget,
      tags: [deployTag, databaseTag],
    });
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.tags).toEqual(before.library.tags);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("clears only selected command tag associations", async () => {
    const storagePath = nextStorageFilePath("tags-clear");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot({
        deployTagIds: ["tag:deploy", "tag:test"],
        lintTagIds: ["tag:database"],
      }),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "tags",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    if (beforeTarget === undefined) {
      throw new Error("Expected command tags clear fixture command.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.tags.clear.ok",
      stdout: [
        "Cleared command tags.",
        "Command ID: command:deploy",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(commandTagIds(after.library.commands[0])).toEqual([]);
    expect(after.library.commands[0]).toEqual({
      ...beforeTarget,
      tags: [],
    });
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(commandTagIds(after.library.commands[1])).toEqual(["tag:database"]);
    expect(after.library.tags).toEqual(before.library.tags);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("sets command environment by updating only the selected command environment association", async () => {
    const storagePath = nextStorageFilePath("environment-set");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "environment",
      "set",
      storagePath,
      "command:deploy",
      "staging",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const afterTarget = after.library.commands[0];
    if (beforeTarget === undefined || afterTarget === undefined) {
      throw new Error("Expected command environment set fixture commands.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.environment.set.ok",
      stdout: [
        "Updated command environment.",
        "Command ID: command:deploy",
        "Environment ID: environment:staging",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterTarget).toMatchObject({
      ...withoutEnvironment(beforeTarget),
      environment: {
        id: "environment:staging",
        kind: "baseline",
        name: "staging",
      },
    });
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.workspaces).toEqual(before.library.workspaces);
    expect(after.library.tags).toEqual(before.library.tags);
    expect(after.library.environments).toEqual(before.library.environments);
    expect(after.library.environmentSources).toEqual(before.library.environmentSources);
    expect(after.library.localStorage).toEqual(before.library.localStorage);
    expect(after.sensitiveDataPolicy).toEqual(before.sensitiveDataPolicy);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("clears only selected command environment association", async () => {
    const storagePath = nextStorageFilePath("environment-clear");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "environment",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const afterTarget = after.library.commands[0];
    if (beforeTarget === undefined || afterTarget === undefined) {
      throw new Error("Expected command environment clear fixture commands.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.environment.clear.ok",
      stdout: [
        "Cleared command environment.",
        "Command ID: command:deploy",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterTarget).toMatchObject(withoutEnvironment(beforeTarget));
    expect(afterTarget.environment).toBeUndefined();
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.workspaces).toEqual(before.library.workspaces);
    expect(after.library.tags).toEqual(before.library.tags);
    expect(after.library.environments).toEqual(before.library.environments);
    expect(after.library.environmentSources).toEqual(before.library.environmentSources);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("invokes the commandary script for command environment set and clear behavior", async () => {
    const storagePath = absoluteStorageFilePath("commandary-environment-process");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const set = await runCommandaryScript([
      "command",
      "environment",
      "set",
      storagePath,
      "command:deploy",
      "environment:staging",
    ]);
    const clear = await runCommandaryScript([
      "command",
      "environment",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const stored = await readStoredSnapshot(storagePath);

    expect(set).toEqual({
      exitCode: 0,
      stdout: [
        "Updated command environment.",
        "Command ID: command:deploy",
        "Environment ID: environment:staging",
      ],
      stderr: [],
    });
    expect(clear).toEqual({
      exitCode: 0,
      stdout: [
        "Cleared command environment.",
        "Command ID: command:deploy",
      ],
      stderr: [],
    });
    expect(stored.library.commands[0]?.environment).toBeUndefined();
    expect(stored.library.environments).toHaveLength(2);
    expectSafeCommandWorkspaceOutput(set.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(clear.stdout.join("\n"));
  });

  it("sets command environment source by updating only the selected command environment source association", async () => {
    const storagePath = nextStorageFilePath("environment-source-set");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "environment-source",
      "set",
      storagePath,
      "command:deploy",
      "source:manual-staging",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const afterTarget = after.library.commands[0];
    const stagingSource = before.library.environmentSources[1];
    if (
      beforeTarget === undefined ||
      afterTarget === undefined ||
      stagingSource === undefined
    ) {
      throw new Error("Expected command environment source set fixture records.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.environment-source.set.ok",
      stdout: [
        "Updated command environment source.",
        "Command ID: command:deploy",
        "Source ID: source:manual-staging",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterTarget).toEqual({
      ...withoutEnvironmentSource(beforeTarget),
      environmentSource: stagingSource,
    });
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.workspaces).toEqual(before.library.workspaces);
    expect(after.library.tags).toEqual(before.library.tags);
    expect(after.library.environments).toEqual(before.library.environments);
    expect(after.library.environmentSources).toEqual(
      before.library.environmentSources,
    );
    expect(after.library.localStorage).toEqual(before.library.localStorage);
    expect(after.sensitiveDataPolicy).toEqual(before.sensitiveDataPolicy);
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("clears only selected command environment source association", async () => {
    const storagePath = nextStorageFilePath("environment-source-clear");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const before = await readStoredSnapshot(storagePath);
    const result = await runCli([
      "command",
      "environment-source",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const after = await readStoredSnapshot(storagePath);
    const beforeTarget = before.library.commands[0];
    const afterTarget = after.library.commands[0];
    if (beforeTarget === undefined || afterTarget === undefined) {
      throw new Error("Expected command environment source clear fixture commands.");
    }

    expect(result).toEqual({
      success: true,
      commandName: "command",
      issueCode: "cli.command.environment-source.clear.ok",
      stdout: [
        "Cleared command environment source.",
        "Command ID: command:deploy",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterTarget).toMatchObject(withoutEnvironmentSource(beforeTarget));
    expect(afterTarget.environmentSource).toBeUndefined();
    expect(after.library.commands[1]).toEqual(before.library.commands[1]);
    expect(after.library.workspaces).toEqual(before.library.workspaces);
    expect(after.library.tags).toEqual(before.library.tags);
    expect(after.library.environments).toEqual(before.library.environments);
    expect(after.library.environmentSources).toEqual(
      before.library.environmentSources,
    );
    expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
  });

  it("invokes the commandary script for command environment-source set and clear behavior", async () => {
    const storagePath = absoluteStorageFilePath(
      "commandary-environment-source-process",
    );
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const set = await runCommandaryScript([
      "command",
      "environment-source",
      "set",
      storagePath,
      "command:deploy",
      "source:manual-staging",
    ]);
    const clear = await runCommandaryScript([
      "command",
      "environment-source",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const stored = await readStoredSnapshot(storagePath);

    expect(set).toEqual({
      exitCode: 0,
      stdout: [
        "Updated command environment source.",
        "Command ID: command:deploy",
        "Source ID: source:manual-staging",
      ],
      stderr: [],
    });
    expect(clear).toEqual({
      exitCode: 0,
      stdout: [
        "Cleared command environment source.",
        "Command ID: command:deploy",
      ],
      stderr: [],
    });
    expect(stored.library.commands[0]?.environmentSource).toBeUndefined();
    expect(stored.library.environmentSources).toHaveLength(2);
    expectSafeCommandWorkspaceOutput(set.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(clear.stdout.join("\n"));
  });

  it("fails command environment set safely for invalid input without saving", async () => {
    const storagePath = nextStorageFilePath("environment-set-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["command", "environment", "set"],
        issueCode: "cli.command.storage-path.required",
      },
      {
        argv: ["command", "environment", "set", storagePath],
        issueCode: "cli.command.command-id.required",
      },
      {
        argv: [
          "command",
          "environment",
          "set",
          storagePath,
          "command:deploy",
        ],
        issueCode: "cli.command.environment-id.required",
      },
      {
        argv: [
          "command",
          "environment",
          "set",
          storagePath,
          "   ",
          "environment:staging",
        ],
        issueCode: "cli.command.command-id.blank",
      },
      {
        argv: [
          "command",
          "environment",
          "set",
          storagePath,
          "command:deploy",
          "   ",
        ],
        issueCode: "cli.command.environment-id.blank",
      },
      {
        argv: [
          "command",
          "environment",
          "set",
          storagePath,
          "command:deploy",
          "environment/staging",
        ],
        issueCode: "cli.command.environment-id.invalid",
      },
      {
        argv: [
          "command",
          "environment",
          "set",
          storagePath,
          "command:missing",
          "environment:staging",
        ],
        issueCode: "cli.command.command.not-found",
      },
      {
        argv: [
          "command",
          "environment",
          "set",
          storagePath,
          "command:deploy",
          "environment:missing",
        ],
        issueCode: "cli.command.environment.missing",
      },
      {
        argv: [
          "command",
          "environment",
          "set",
          storagePath,
          "command:deploy",
          "environment:staging",
          "extra",
        ],
        issueCode: "cli.argument.unexpected",
      },
    ] as const;

    for (const { argv, issueCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
      expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
    }

    const brokenStoragePath = nextStorageFilePath("environment-bad-shape");
    const base = commandMetadataRichSnapshot();
    await writeJson(brokenStoragePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      library: {
        ...(createEmptyCliCommandLibrarySnapshot().library),
        ...base.library,
        environments: [
          {
            kind: "custom",
            id: 123,
            name: "Bad",
          },
        ],
      },
    });

    const beforeBad = await readFile(brokenStoragePath, "utf8");
    const badResult = await runCli([
      "command",
      "environment",
      "set",
      brokenStoragePath,
      "command:deploy",
      "environment:production",
    ]);
    const afterBad = await readFile(brokenStoragePath, "utf8");

    expect(badResult).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      exitCode: 1,
    });
    expect(afterBad).toBe(beforeBad);
    expectSafeCommandWorkspaceOutput(badResult.stderr.join("\n"));
  });

  it("fails command environment clear safely and handles no-op environment operations deterministically without saving", async () => {
    const storagePath = nextStorageFilePath("environment-clear-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const clearCases = [
      {
        argv: ["command", "environment", "clear"],
        issueCode: "cli.command.storage-path.required",
      },
      {
        argv: ["command", "environment", "clear", storagePath],
        issueCode: "cli.command.command-id.required",
      },
      {
        argv: ["command", "environment", "clear", storagePath, "   "],
        issueCode: "cli.command.command-id.blank",
      },
      {
        argv: [
          "command",
          "environment",
          "clear",
          storagePath,
          "command:missing",
        ],
        issueCode: "cli.command.command.not-found",
      },
      {
        argv: [
          "command",
          "environment",
          "clear",
          storagePath,
          "command:deploy",
          "environment:production",
        ],
        issueCode: "cli.argument.unexpected",
      },
    ] as const;

    for (const { argv, issueCode } of clearCases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
      expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
    }

    const beforeSetNoop = await readStoredSnapshot(storagePath);
    const setNoop = await runCli([
      "command",
      "environment",
      "set",
      storagePath,
      "command:deploy",
      "environment:production",
    ]);
    const afterSetNoop = await readStoredSnapshot(storagePath);

    expect(setNoop).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.environment.noop",
      exitCode: 1,
    });
    expect(afterSetNoop).toEqual(beforeSetNoop);

    const clear = await runCli([
      "command",
      "environment",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    expect(clear).toMatchObject({
      success: true,
      commandName: "command",
      issueCode: "cli.command.environment.clear.ok",
      exitCode: 0,
    });

    const beforeClearNoop = await readStoredSnapshot(storagePath);
    const clearNoop = await runCli([
      "command",
      "environment",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const afterClearNoop = await readStoredSnapshot(storagePath);

    expect(clearNoop).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.environment.noop",
      exitCode: 1,
    });
    expect(afterClearNoop).toEqual(beforeClearNoop);
    expectSafeCommandWorkspaceOutput(setNoop.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(clearNoop.stderr.join("\n"));
  });

  it("fails command environment-source set safely for invalid input without saving", async () => {
    const storagePath = nextStorageFilePath("environment-source-set-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const cases = [
      {
        argv: ["command", "environment-source", "set"],
        issueCode: "cli.command.storage-path.required",
      },
      {
        argv: ["command", "environment-source", "set", storagePath],
        issueCode: "cli.command.command-id.required",
      },
      {
        argv: [
          "command",
          "environment-source",
          "set",
          storagePath,
          "command:deploy",
        ],
        issueCode: "cli.command.environment-source-id.required",
      },
      {
        argv: [
          "command",
          "environment-source",
          "set",
          storagePath,
          "   ",
          "source:manual-staging",
        ],
        issueCode: "cli.command.command-id.blank",
      },
      {
        argv: [
          "command",
          "environment-source",
          "set",
          storagePath,
          "command:deploy",
          "   ",
        ],
        issueCode: "cli.command.environment-source-id.blank",
      },
      {
        argv: [
          "command",
          "environment-source",
          "set",
          storagePath,
          "command:deploy",
          "source/manual-staging",
        ],
        issueCode: "cli.command.environment-source-id.invalid",
      },
      {
        argv: [
          "command",
          "environment-source",
          "set",
          storagePath,
          "command:missing",
          "source:manual-staging",
        ],
        issueCode: "cli.command.command.not-found",
      },
      {
        argv: [
          "command",
          "environment-source",
          "set",
          storagePath,
          "command:deploy",
          "source:missing",
        ],
        issueCode: "cli.command.environment-source.missing",
      },
      {
        argv: [
          "command",
          "environment-source",
          "set",
          storagePath,
          "command:deploy",
          "source:manual-staging",
          "extra",
        ],
        issueCode: "cli.argument.unexpected",
      },
    ] as const;

    for (const { argv, issueCode } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
      expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
    }

    const brokenStoragePath = nextStorageFilePath("environment-source-bad-shape");
    const base = commandMetadataRichSnapshot();
    await writeJson(brokenStoragePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      library: {
        ...(createEmptyCliCommandLibrarySnapshot().library),
        ...base.library,
        environmentSources: [
          {
            id: 123,
            kind: "user-provided",
            label: "Bad",
          },
        ],
      },
    });

    const beforeBad = await readFile(brokenStoragePath, "utf8");
    const badResult = await runCli([
      "command",
      "environment-source",
      "set",
      brokenStoragePath,
      "command:deploy",
      "source:manual-production",
    ]);
    const afterBad = await readFile(brokenStoragePath, "utf8");

    expect(badResult).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      exitCode: 1,
    });
    expect(afterBad).toBe(beforeBad);
    expectSafeCommandWorkspaceOutput(badResult.stderr.join("\n"));
  });

  it("fails command environment-source clear safely and handles no-op source operations deterministically without saving", async () => {
    const storagePath = nextStorageFilePath("environment-source-clear-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const clearCases = [
      {
        argv: ["command", "environment-source", "clear"],
        issueCode: "cli.command.storage-path.required",
      },
      {
        argv: ["command", "environment-source", "clear", storagePath],
        issueCode: "cli.command.command-id.required",
      },
      {
        argv: ["command", "environment-source", "clear", storagePath, "   "],
        issueCode: "cli.command.command-id.blank",
      },
      {
        argv: [
          "command",
          "environment-source",
          "clear",
          storagePath,
          "command:missing",
        ],
        issueCode: "cli.command.command.not-found",
      },
      {
        argv: [
          "command",
          "environment-source",
          "clear",
          storagePath,
          "command:deploy",
          "source:manual-production",
        ],
        issueCode: "cli.argument.unexpected",
      },
    ] as const;

    for (const { argv, issueCode } of clearCases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
      expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
    }

    const beforeSetNoop = await readStoredSnapshot(storagePath);
    const setNoop = await runCli([
      "command",
      "environment-source",
      "set",
      storagePath,
      "command:deploy",
      "source:manual-production",
    ]);
    const afterSetNoop = await readStoredSnapshot(storagePath);

    expect(setNoop).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.environment-source.noop",
      exitCode: 1,
    });
    expect(afterSetNoop).toEqual(beforeSetNoop);

    const clear = await runCli([
      "command",
      "environment-source",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    expect(clear).toMatchObject({
      success: true,
      commandName: "command",
      issueCode: "cli.command.environment-source.clear.ok",
      exitCode: 0,
    });

    const beforeClearNoop = await readStoredSnapshot(storagePath);
    const clearNoop = await runCli([
      "command",
      "environment-source",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const afterClearNoop = await readStoredSnapshot(storagePath);

    expect(clearNoop).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.environment-source.noop",
      exitCode: 1,
    });
    expect(afterClearNoop).toEqual(beforeClearNoop);
    expectSafeCommandWorkspaceOutput(setNoop.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(clearNoop.stderr.join("\n"));

    const brokenStoragePath = nextStorageFilePath(
      "environment-source-clear-bad-shape",
    );
    const base = commandMetadataRichSnapshot();
    await writeJson(brokenStoragePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      library: {
        ...(createEmptyCliCommandLibrarySnapshot().library),
        ...base.library,
        commands: [
          {
            ...base.library.commands[0],
            environmentSource: {
              id: 123,
              kind: "user-provided",
            },
          },
          base.library.commands[1],
        ],
      },
    });

    const beforeBad = await readFile(brokenStoragePath, "utf8");
    const badResult = await runCli([
      "command",
      "environment-source",
      "clear",
      brokenStoragePath,
      "command:deploy",
    ]);
    const afterBad = await readFile(brokenStoragePath, "utf8");

    expect(badResult).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      exitCode: 1,
    });
    expect(afterBad).toBe(beforeBad);
    expectSafeCommandWorkspaceOutput(badResult.stderr.join("\n"));
  });

  it("invokes the commandary script for command tags set, add, remove, and clear behavior", async () => {
    const storagePath = absoluteStorageFilePath("commandary-tags-process");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const set = await runCommandaryScript([
      "command",
      "tags",
      "set",
      storagePath,
      "command:deploy",
      "tag:test",
    ]);
    const add = await runCommandaryScript([
      "command",
      "tags",
      "add",
      storagePath,
      "command:deploy",
      "tag:database",
    ]);
    const remove = await runCommandaryScript([
      "command",
      "tags",
      "remove",
      storagePath,
      "command:deploy",
      "tag:test",
    ]);
    const clear = await runCommandaryScript([
      "command",
      "tags",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const stored = await readStoredSnapshot(storagePath);

    expect(set).toMatchObject({
      exitCode: 0,
      stdout: [
        "Updated command tags.",
        "Command ID: command:deploy",
        "Tag IDs: tag:test",
      ],
      stderr: [],
    });
    expect(add).toMatchObject({
      exitCode: 0,
      stdout: [
        "Added command tags.",
        "Command ID: command:deploy",
        "Tag IDs: tag:database",
      ],
      stderr: [],
    });
    expect(remove).toMatchObject({
      exitCode: 0,
      stdout: [
        "Removed command tags.",
        "Command ID: command:deploy",
        "Tag IDs: tag:test",
      ],
      stderr: [],
    });
    expect(clear).toMatchObject({
      exitCode: 0,
      stdout: [
        "Cleared command tags.",
        "Command ID: command:deploy",
      ],
      stderr: [],
    });
    expect(commandTagIds(stored.library.commands[0])).toEqual([]);
    [set, add, remove, clear].forEach((result) => {
      expectSafeCommandWorkspaceOutput(result.stdout.join("\n"));
      expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
    });
  });

  it("fails command tags set/add/remove safely for invalid input without saving", async () => {
    const operations = ["set", "add", "remove"] as const;

    for (const operation of operations) {
      const storagePath = nextStorageFilePath(`tags-${operation}-validation`);
      await saveCliCommandLibrary({
        storagePath,
        snapshot: commandMetadataRichSnapshot(),
      });

      const cases = [
        {
          argv: ["command", "tags", operation],
          issueCode: "cli.command.storage-path.required",
        },
        {
          argv: ["command", "tags", operation, storagePath],
          issueCode: "cli.command.command-id.required",
        },
        {
          argv: [
            "command",
            "tags",
            operation,
            storagePath,
            "command:deploy",
          ],
          issueCode: "cli.command.tag-id.required",
        },
        {
          argv: [
            "command",
            "tags",
            operation,
            storagePath,
            "   ",
            "tag:deploy",
          ],
          issueCode: "cli.command.command-id.blank",
        },
        {
          argv: [
            "command",
            "tags",
            operation,
            storagePath,
            "command:deploy",
            "   ",
          ],
          issueCode: "cli.command.tag-id.blank",
        },
        {
          argv: [
            "command",
            "tags",
            operation,
            storagePath,
            "command:deploy",
            "tag/deploy",
          ],
          issueCode: "cli.command.tag-id.invalid",
        },
        {
          argv: [
            "command",
            "tags",
            operation,
            storagePath,
            "command:deploy",
            " Tag:Deploy ",
            "tag:deploy",
          ],
          issueCode: "cli.command.tag.duplicate",
        },
        {
          argv: [
            "command",
            "tags",
            operation,
            storagePath,
            "command:missing",
            "tag:deploy",
          ],
          issueCode: "cli.command.command.not-found",
        },
        {
          argv: [
            "command",
            "tags",
            operation,
            storagePath,
            "command:deploy",
            "tag:missing",
          ],
          issueCode: "cli.command.tag.missing",
        },
      ] as const;

      for (const { argv, issueCode } of cases) {
        const beforeFailure = await readFile(storagePath, "utf8");
        const result = await runCli(argv);
        const afterFailure = await readFile(storagePath, "utf8");

        expect(result).toMatchObject({
          success: false,
          commandName: "command",
          issueCode,
          exitCode: 1,
        });
        expect(afterFailure).toBe(beforeFailure);
        expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
      }
    }

    const brokenStoragePath = nextStorageFilePath("tags-bad-shape");
    const base = commandMetadataRichSnapshot();
    await writeJson(brokenStoragePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      library: {
        ...(createEmptyCliCommandLibrarySnapshot().library),
        ...base.library,
        commands: [
          {
            ...base.library.commands[0],
            tags: [
              {
                id: 123,
                label: "Bad",
              },
            ],
          },
          base.library.commands[1],
        ],
      },
    });

    const beforeBad = await readFile(brokenStoragePath, "utf8");
    const badResult = await runCli([
      "command",
      "tags",
      "set",
      brokenStoragePath,
      "command:deploy",
      "tag:deploy",
    ]);
    const afterBad = await readFile(brokenStoragePath, "utf8");

    expect(badResult).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.storage.invalid",
      exitCode: 1,
    });
    expect(afterBad).toBe(beforeBad);
    expectSafeCommandWorkspaceOutput(badResult.stderr.join("\n"));
  });

  it("fails command tags clear safely and handles no-op tag operations deterministically without saving", async () => {
    const storagePath = nextStorageFilePath("tags-clear-validation");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const clearCases = [
      {
        argv: ["command", "tags", "clear"],
        issueCode: "cli.command.storage-path.required",
      },
      {
        argv: ["command", "tags", "clear", storagePath],
        issueCode: "cli.command.command-id.required",
      },
      {
        argv: ["command", "tags", "clear", storagePath, "   "],
        issueCode: "cli.command.command-id.blank",
      },
      {
        argv: ["command", "tags", "clear", storagePath, "command:missing"],
        issueCode: "cli.command.command.not-found",
      },
      {
        argv: [
          "command",
          "tags",
          "clear",
          storagePath,
          "command:deploy",
          "tag:deploy",
        ],
        issueCode: "cli.argument.unexpected",
      },
    ] as const;

    for (const { argv, issueCode } of clearCases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode,
        exitCode: 1,
      });
      expect(afterFailure).toBe(beforeFailure);
    }

    const noopCases = [
      ["command", "tags", "set", storagePath, "command:deploy", "tag:deploy"],
      ["command", "tags", "add", storagePath, "command:deploy", "tag:deploy"],
      ["command", "tags", "remove", storagePath, "command:deploy", "tag:test"],
    ] as const;

    for (const argv of noopCases) {
      const beforeNoop = await readStoredSnapshot(storagePath);
      const result = await runCli(argv);
      const afterNoop = await readStoredSnapshot(storagePath);

      expect(result).toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.tags.noop",
        exitCode: 1,
      });
      expect(afterNoop).toEqual(beforeNoop);
      expectSafeCommandWorkspaceOutput(result.stderr.join("\n"));
    }

    const clear = await runCli([
      "command",
      "tags",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    expect(clear).toMatchObject({
      success: true,
      commandName: "command",
      issueCode: "cli.command.tags.clear.ok",
      exitCode: 0,
    });

    const beforeClearNoop = await readStoredSnapshot(storagePath);
    const clearNoop = await runCli([
      "command",
      "tags",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const afterClearNoop = await readStoredSnapshot(storagePath);

    expect(clearNoop).toMatchObject({
      success: false,
      commandName: "command",
      issueCode: "cli.command.tags.noop",
      exitCode: 1,
    });
    expect(afterClearNoop).toEqual(beforeClearNoop);
    expectSafeCommandWorkspaceOutput(clearNoop.stderr.join("\n"));
  });

  it("keeps unsupported products out of scope", async () => {
    const unknownCommands = [
      ["environment-source"],
      ["copy"],
      ["run"],
      ["import"],
      ["export"],
    ];

    for (const argv of unknownCommands) {
      expect(await runCli(argv)).toMatchObject({
        success: false,
        commandName: "unknown",
        issueCode: "cli.command.unknown",
        exitCode: 1,
      });
    }

    for (const argv of [
      ["command", "tag"],
    ]) {
      expect(await runCli(argv)).toMatchObject({
        success: false,
        commandName: "command",
        issueCode: "cli.command.subcommand.unsupported",
        exitCode: 1,
      });
    }

    expect(await runCli(["list", "workspace", "storage.json"]))
      .toMatchObject({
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
  });

  it("does not print command templates or unrelated raw storage details", async () => {
    const storagePath = nextStorageFilePath("safe-output");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const setResult = await runCli([
      "command",
      "workspace",
      "set",
      storagePath,
      "command:deploy",
      "workspace:web",
    ]);
    const clearResult = await runCli([
      "command",
      "workspace",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const tagsSetResult = await runCli([
      "command",
      "tags",
      "set",
      storagePath,
      "command:deploy",
      "tag:test",
    ]);
    const tagsClearResult = await runCli([
      "command",
      "tags",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const environmentSetResult = await runCli([
      "command",
      "environment",
      "set",
      storagePath,
      "command:deploy",
      "environment:staging",
    ]);
    const environmentClearResult = await runCli([
      "command",
      "environment",
      "clear",
      storagePath,
      "command:deploy",
    ]);
    const environmentSourceSetResult = await runCli([
      "command",
      "environment-source",
      "set",
      storagePath,
      "command:deploy",
      "source:manual-staging",
    ]);
    const environmentSourceClearResult = await runCli([
      "command",
      "environment-source",
      "clear",
      storagePath,
      "command:deploy",
    ]);

    expectSafeCommandWorkspaceOutput(setResult.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(setResult.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(clearResult.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(clearResult.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(tagsSetResult.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(tagsSetResult.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(tagsClearResult.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(tagsClearResult.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(environmentSetResult.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(environmentSetResult.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(environmentClearResult.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(environmentClearResult.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(environmentSourceSetResult.stdout.join("\n"));
    expectSafeCommandWorkspaceOutput(environmentSourceSetResult.stderr.join("\n"));
    expectSafeCommandWorkspaceOutput(
      environmentSourceClearResult.stdout.join("\n"),
    );
    expectSafeCommandWorkspaceOutput(
      environmentSourceClearResult.stderr.join("\n"),
    );
  });

  it("preserves existing search/list/show behavior", async () => {
    const storagePath = nextStorageFilePath("search-list");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: commandMetadataRichSnapshot(),
    });

    const searchResult = await runCli(["search", storagePath, "deploy"]);
    const listResult = await runCli(["list", storagePath]);
    const showResult = await runCli(["show", storagePath, "command:deploy"]);

    expect(searchResult).toMatchObject({
      success: true,
      commandName: "search",
      exitCode: 0,
    });
    expect(listResult).toMatchObject({
      success: true,
      commandName: "list",
      exitCode: 0,
    });
    expect(showResult).toMatchObject({
      success: true,
      commandName: "show",
      exitCode: 0,
    });
    const showText = showResult.stdout.join("\n");
    expect(showText).toContain("command:deploy");
    expect(showText).toContain("Deploy");
    expect(showText).toContain("SHOULD_NOT_PRINT_TEMPLATE");
  });

  it("does not add forbidden runtime integrations to command association code", async () => {
    const runtimeSource = await readFile(
      new URL("../src/commands/command.ts", import.meta.url),
      "utf8",
    );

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

function commandMetadataRichSnapshot(input: {
  readonly deployTagIds?: readonly string[];
  readonly lintTagIds?: readonly string[];
} = {}): CommandLibraryStorageSnapshot {
  const apiWorkspace = defineWorkspace({
    id: "workspace:api",
    name: "API",
    description: "Public API workspace",
  });
  const webWorkspace = defineWorkspace({
    id: "workspace:web",
    name: "Web",
  });
  const deployTag = defineTag({
    id: "tag:deploy",
    label: "SHOULD_NOT_PRINT_TAG_LABEL",
  });
  const testTag = defineTag({
    id: "tag:test",
    label: "SHOULD_NOT_PRINT_TEST_TAG_LABEL",
  });
  const databaseTag = defineTag({
    id: "tag:database",
    label: "SHOULD_NOT_PRINT_DATABASE_TAG_LABEL",
  });
  const tags = [deployTag, testTag, databaseTag];
  const tagById = new Map(tags.map((tag) => [tag.id, tag]));
  const environment = defineBaselineEnvironment("production");
  const stagingEnvironment = defineBaselineEnvironment("staging");
  const environmentSource = defineEnvironmentSource({
    id: "source:manual-production",
    kind: "user-provided",
    label: "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_LABEL",
  });
  const stagingEnvironmentSource = defineEnvironmentSource({
    id: "source:manual-staging",
    kind: "custom",
    label: "SHOULD_NOT_PRINT_STAGING_ENVIRONMENT_SOURCE_LABEL",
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

  return defineCommandLibraryStorageSnapshot({
    library: defineCommandLibrary({
      id: "library:team",
      name: "Team command library",
      description: "Team-owned local commands.",
      commands: [
        defineCommand({
          id: "command:deploy",
          title: "Deploy",
          description: "Deploy production service",
          commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE",
          workspace: {
            workspaceId: apiWorkspace.id,
            label: "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
          },
          tags: tagsForFixtureIds(input.deployTagIds ?? ["tag:deploy"], tagById),
          environment,
          environmentSource,
          variables: [variable],
          sensitivity: {
            sensitiveVariableNames: [variable.name],
            notes: "SHOULD_NOT_PRINT_SECRET_REFERENCE",
          },
        }),
        defineCommand({
          id: "command:lint",
          title: "Lint",
          commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE_UNUSED",
          tags: tagsForFixtureIds(input.lintTagIds ?? [], tagById),
        }),
      ],
      workspaces: [apiWorkspace, webWorkspace],
      tags,
      environments: [environment, stagingEnvironment],
      environmentSources: [environmentSource, stagingEnvironmentSource],
      localStorage: defineLocalStorageReference({
        label: "Local label",
      }),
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

function withoutWorkspace(
  command: CommandLibraryStorageSnapshot["library"]["commands"][number],
) {
  const { workspace: _workspace, ...withoutWorkspaceField } = command;
  return withoutWorkspaceField;
}

function withoutEnvironment(
  command: CommandLibraryStorageSnapshot["library"]["commands"][number],
) {
  const { environment: _environment, ...withoutEnvironmentField } = command;
  return withoutEnvironmentField;
}

function withoutEnvironmentSource(
  command: CommandLibraryStorageSnapshot["library"]["commands"][number],
) {
  const { environmentSource: _environmentSource, ...withoutEnvironmentSourceField } =
    command;
  return withoutEnvironmentSourceField;
}

function tagsForFixtureIds(
  tagIds: readonly string[],
  tagById: ReadonlyMap<
    string,
    CommandLibraryStorageSnapshot["library"]["tags"][number]
  >,
): readonly CommandLibraryStorageSnapshot["library"]["tags"][number][] {
  return tagIds.map((tagId) => {
    const tag = tagById.get(tagId);
    if (tag === undefined) {
      throw new Error(`Unknown fixture tag id ${tagId}.`);
    }

    return tag;
  });
}

function commandTagIds(
  command: CommandLibraryStorageSnapshot["library"]["commands"][number] | undefined,
): readonly string[] {
  return command?.tags.map((tag) => tag.id) ?? [];
}

function expectSafeCommandWorkspaceOutput(outputText: string): void {
  [
    "SHOULD_NOT_PRINT_TEMPLATE",
    "SHOULD_NOT_PRINT_TEMPLATE_UNUSED",
    "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
    "SHOULD_NOT_PRINT_WEB_CONTEXT",
    "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    "SHOULD_NOT_PRINT_TAG_LABEL",
    "SHOULD_NOT_PRINT_TEST_TAG_LABEL",
    "SHOULD_NOT_PRINT_DATABASE_TAG_LABEL",
    "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE_LABEL",
    "SHOULD_NOT_PRINT_STAGING_ENVIRONMENT_SOURCE_LABEL",
    "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
    "SHOULD_NOT_PRINT_SECRET_LABEL",
    "SHOULD_NOT_PRINT_PROMPT_LABEL",
    "SHOULD_NOT_PRINT_SECRET_REFERENCE",
    "SECRET_TOKEN",
    "storageVersion",
    "sensitiveDataPolicy",
    "commandTemplate",
    "localStorage",
    "{",
    "}",
    "\"environment\":",
    "environmentSource",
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

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}
