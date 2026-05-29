import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  defaultStorageSensitiveDataPolicy,
} from "@commandary/core";
import {
  HELP_LINES,
  INIT_SUCCESS_OUTPUT,
  loadCliCommandLibrary,
  parseCliArguments,
  runCli,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-init");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli init command", () => {
  it("routes cmdry init with one explicit storage path through runCli", async () => {
    const storagePath = nextStorageFilePath("cmdry");
    const parsed = parseCliArguments(["init", storagePath]);
    const result = await runCli(["init", storagePath]);
    const storedSnapshot = await readStoredSnapshot(storagePath);
    const loadResult = await loadCliCommandLibrary({ storagePath });

    expect(parsed).toEqual({
      ok: true,
      commandName: "init",
      source: "command",
      rawArguments: ["init", storagePath],
      storagePath,
    });
    expect(result).toEqual({
      success: true,
      commandName: "init",
      issueCode: "cli.init.ok",
      stdout: INIT_SUCCESS_OUTPUT,
      stderr: [],
      exitCode: 0,
    });
    expect(storedSnapshot).toMatchObject({
      kind: "command-library-storage-snapshot",
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      library: {
        id: "library:local",
        name: "Commandary command library",
        commands: [],
        workspaces: [],
        tags: [],
        environments: [],
        environmentSources: [],
      },
      sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
    });
    expect(loadResult).toMatchObject({
      ok: true,
      value: storedSnapshot,
    });
  });

  it("uses the same runCli internals for commandary init behavior", async () => {
    const storagePath = nextStorageFilePath("commandary");
    const result = await runCli(["init", storagePath]);

    expect(result).toMatchObject({
      success: true,
      commandName: "init",
      issueCode: "cli.init.ok",
      exitCode: 0,
    });
    expect(await fileExists(storagePath)).toBe(true);
  });

  it("fails when init is missing an explicit storage path without using an environment path", async () => {
    const environmentStoragePath = nextStorageFilePath("environment");
    const previousStoragePath = process.env["COMMANDARY_STORAGE_PATH"];

    process.env["COMMANDARY_STORAGE_PATH"] = environmentStoragePath;
    try {
      const result = await runCli(["init"]);

      expect(result).toEqual({
        success: false,
        commandName: "init",
        issueCode: "cli.init.storage-path.required",
        stdout: [],
        stderr: [
          "Init requires an explicit storage path.",
          "Usage: cmdry init <storage-path>",
        ],
        exitCode: 1,
        unknownArguments: [],
      });
      expect(await fileExists(environmentStoragePath)).toBe(false);
    } finally {
      if (previousStoragePath === undefined) {
        delete process.env["COMMANDARY_STORAGE_PATH"];
      } else {
        process.env["COMMANDARY_STORAGE_PATH"] = previousStoragePath;
      }
    }
  });

  it("fails when init receives a blank or whitespace storage path", async () => {
    const blankPaths = ["", "   "];

    for (const storagePath of blankPaths) {
      const result = await runCli(["init", storagePath]);

      expect(result).toEqual({
        success: false,
        commandName: "init",
        issueCode: "cli.init.storage-path.blank",
        stdout: [],
        stderr: [
          "Init storage path must not be blank.",
          "Usage: cmdry init <storage-path>",
        ],
        exitCode: 1,
        unknownArguments: [],
      });
    }
  });

  it("rejects flag-like init storage path arguments", async () => {
    const flagCases = [
      {
        argv: ["init", "--storage-path"],
        unknownArguments: ["--storage-path"],
      },
      {
        argv: ["init", "-x"],
        unknownArguments: ["-x"],
      },
    ] as const;

    for (const { argv, unknownArguments } of flagCases) {
      const result = await runCli(argv);

      expect(result).toEqual({
        success: false,
        commandName: "init",
        issueCode: "cli.argument.unknown",
        stdout: [],
        stderr: [
          `Flags are not supported for init: ${unknownArguments[0]}. Use \`cmdry init <storage-path>\`.`,
          "Run `cmdry --help` or `commandary --help` for available commands.",
        ],
        exitCode: 1,
        unknownArguments,
      });
    }
  });

  it("rejects init flag-like arguments without creating the following path", async () => {
    const storagePath = nextStorageFilePath("flag-value");
    const result = await runCli(["init", "--storage-path", storagePath]);

    expect(result).toEqual({
      success: false,
      commandName: "init",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for init: --storage-path. Use `cmdry init <storage-path>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--storage-path", storagePath],
    });
    expect(await fileExists(storagePath)).toBe(false);
  });

  it("does not silently overwrite an existing storage file", async () => {
    const storagePath = nextStorageFilePath("existing-file");
    const originalContents = "existing local data";
    await writeText(storagePath, originalContents);

    const result = await runCli(["init", storagePath]);
    const storedContents = await readFile(storagePath, "utf8");

    expect(result).toEqual({
      success: false,
      commandName: "init",
      issueCode: "cli.init.storage.exists",
      stdout: [],
      stderr: [
        "Storage path already contains data.",
        "Init will not overwrite an existing file.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(storedContents).toBe(originalContents);
  });

  it("keeps deferred product commands unknown after init is added", async () => {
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

  it("documents init in help without advertising deferred product commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain("  init       Initialize an empty command library");
    [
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
    ].forEach((command) => {
      expect(helpText).not.toMatch(new RegExp(`^\\s+${command}\\s`, "m"));
    });
  });
});

function nextStorageFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "library.json");
}

async function readStoredSnapshot(filePath: string): Promise<unknown> {
  return JSON.parse(await readFile(filePath, "utf8")) as unknown;
}

async function writeText(filePath: string, value: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, value, "utf8");
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
