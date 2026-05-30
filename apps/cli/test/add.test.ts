import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  defaultStorageSensitiveDataPolicy,
  defineBaselineEnvironment,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineEnvironmentSource,
  defineLocalStorageReference,
  defineTag,
  defineWorkspace,
} from "@commandary/core";
import type { CommandLibraryStorageSnapshot } from "@commandary/core";
import {
  ADD_USAGE_OUTPUT,
  HELP_LINES,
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
