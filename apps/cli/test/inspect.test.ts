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
  defineWorkspace,
} from "@commandary/core";
import {
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-inspect");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli inspect command", () => {
  it("routes cmdry inspect with one explicit storage path through runCli", async () => {
    const storagePath = nextStorageFilePath("cmdry");
    const initResult = await initializeCliCommandLibrary({ storagePath });
    const parsed = parseCliArguments(["inspect", storagePath]);
    const result = await runCli(["inspect", storagePath]);

    expect(initResult).toMatchObject({ ok: true });
    expect(parsed).toEqual({
      ok: true,
      commandName: "inspect",
      source: "command",
      rawArguments: ["inspect", storagePath],
      storagePath,
    });
    expect(result).toEqual({
      success: true,
      commandName: "inspect",
      issueCode: "cli.inspect.ok",
      stdout: [
        "Commandary library",
        "Library ID: library:local",
        "Name: Commandary command library",
        `Storage version: ${CURRENT_COMMAND_LIBRARY_STORAGE_VERSION}`,
        "Commands: 0",
        "Workspaces: 0",
        "Tags: 0",
        "Environments: 0",
        "Environment sources: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("uses the same runCli internals for commandary inspect behavior", async () => {
    const storagePath = nextStorageFilePath("commandary");
    await initializeCliCommandLibrary({ storagePath });

    const result = await runCli(["inspect", storagePath]);

    expect(result).toMatchObject({
      success: true,
      commandName: "inspect",
      issueCode: "cli.inspect.ok",
      exitCode: 0,
    });
  });

  it("prints deterministic safe metadata and counts without command content", async () => {
    const storagePath = nextStorageFilePath("counts");
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE",
          }),
        ],
        workspaces: [
          defineWorkspace({
            id: "workspace:api",
            name: "API",
            context: "SHOULD_NOT_PRINT_WORKSPACE_PATH",
          }),
        ],
        tags: [
          defineTag({
            id: "tag:deploy",
            label: "deploy",
          }),
        ],
        environments: [defineBaselineEnvironment("production")],
        environmentSources: [
          defineEnvironmentSource({
            kind: "user-provided",
            label: "SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE",
          }),
        ],
      }),
    });
    await saveCliCommandLibrary({ storagePath, snapshot });

    const result = await runCli(["inspect", storagePath]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "inspect",
      issueCode: "cli.inspect.ok",
      exitCode: 0,
      stderr: [],
    });
    expect(result.stdout).toEqual([
      "Commandary library",
      "Library ID: library:team",
      "Name: Team command library",
      `Storage version: ${CURRENT_COMMAND_LIBRARY_STORAGE_VERSION}`,
      "Commands: 1",
      "Workspaces: 1",
      "Tags: 1",
      "Environments: 1",
      "Environment sources: 1",
    ]);
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_TEMPLATE");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_WORKSPACE_PATH");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_ENVIRONMENT_SOURCE");
  });

  it("fails when inspect is missing an explicit storage path without using an environment or default path", async () => {
    const environmentStoragePath = nextStorageFilePath("environment");
    const previousStoragePath = process.env["COMMANDARY_STORAGE_PATH"];
    await initializeCliCommandLibrary({ storagePath: environmentStoragePath });

    process.env["COMMANDARY_STORAGE_PATH"] = environmentStoragePath;
    try {
      const result = await runCli(["inspect"]);

      expect(result).toEqual({
        success: false,
        commandName: "inspect",
        issueCode: "cli.inspect.storage-path.required",
        stdout: [],
        stderr: [
          "Inspect requires an explicit storage path.",
          "Usage: cmdry inspect <storage-path>",
        ],
        exitCode: 1,
        unknownArguments: [],
      });
      expect(await fileExists(environmentStoragePath)).toBe(true);
    } finally {
      if (previousStoragePath === undefined) {
        delete process.env["COMMANDARY_STORAGE_PATH"];
      } else {
        process.env["COMMANDARY_STORAGE_PATH"] = previousStoragePath;
      }
    }
  });

  it("fails when inspect receives a blank or whitespace storage path", async () => {
    const blankPaths = ["", "   "];

    for (const storagePath of blankPaths) {
      const result = await runCli(["inspect", storagePath]);

      expect(result).toEqual({
        success: false,
        commandName: "inspect",
        issueCode: "cli.inspect.storage-path.blank",
        stdout: [],
        stderr: [
          "Inspect storage path must not be blank.",
          "Usage: cmdry inspect <storage-path>",
        ],
        exitCode: 1,
        unknownArguments: [],
      });
    }
  });

  it("rejects flag-like inspect storage path arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-value");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_VALUE_PATH");

    const result = await runCli(["inspect", "--storage-path", storagePath]);

    expect(result).toEqual({
      success: false,
      commandName: "inspect",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for inspect: --storage-path. Use `cmdry inspect <storage-path>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--storage-path", storagePath],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_VALUE_PATH",
    );
  });

  it("fails when the storage file is missing", async () => {
    const storagePath = nextStorageFilePath("missing");
    const result = await runCli(["inspect", storagePath]);

    expect(result).toEqual({
      success: false,
      commandName: "inspect",
      issueCode: "cli.inspect.storage.not-initialized",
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

    const result = await runCli(["inspect", storagePath]);

    expect(result).toEqual({
      success: false,
      commandName: "inspect",
      issueCode: "cli.inspect.storage.invalid",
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

    const result = await runCli(["inspect", storagePath]);

    expect(result).toEqual({
      success: false,
      commandName: "inspect",
      issueCode: "cli.inspect.storage.migration-required",
      stdout: [],
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        "Storage error: storage.migration.required",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("does not mutate the inspected storage file", async () => {
    const storagePath = nextStorageFilePath("read-only");
    await initializeCliCommandLibrary({ storagePath });
    const beforeInspect = await readFile(storagePath, "utf8");

    const result = await runCli(["inspect", storagePath]);
    const afterInspect = await readFile(storagePath, "utf8");

    expect(result).toMatchObject({
      success: true,
      commandName: "inspect",
      issueCode: "cli.inspect.ok",
      exitCode: 0,
    });
    expect(afterInspect).toBe(beforeInspect);
  });

  it("keeps deferred product commands unknown after inspect is added", async () => {
    const deferredCommands = [
      "add",
      "list",
      "show",
      "search",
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
});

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

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
