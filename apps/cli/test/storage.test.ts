import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  defaultStorageSensitiveDataPolicy,
} from "@commandary/core";
import {
  createCliStorageContext,
  createEmptyCliCommandLibrarySnapshot,
  loadCliCommandLibrary,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

interface CliPackageJson {
  readonly dependencies?: Record<string, string>;
}

const testRoot = join("test", ".tmp", "cli-storage");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli storage foundation", () => {
  it("declares the Node storage adapter as a CLI workspace dependency", async () => {
    const packageJson = await readCliPackageJson();

    expect(packageJson.dependencies?.["@commandary/storage-node"]).toBe(
      "workspace:*",
    );
  });

  it("creates a storage context from an explicit caller-provided path", () => {
    const storagePath = "./relative-commandary-library.json";
    const context = createCliStorageContext({ storagePath });

    expect(context.storagePath).toBe(storagePath);
    expect(context.commandLibraryStorage.kind).toBe(
      "command-library-storage-adapter",
    );
    expect(context.commandLibraryStorage.adapterId).toBe(
      "commandary.storage-node.json-file",
    );
  });

  it("validates blank load paths at the CLI storage boundary", async () => {
    const blankPaths = ["", "   "];

    for (const storagePath of blankPaths) {
      const result = await loadCliCommandLibrary({ storagePath });

      expect(result).toMatchObject({
        ok: false,
        error: {
          code: "storage.operation.failed",
          message:
            "A non-empty CLI storage file path must be provided by the caller.",
          operation: "load",
          recoverable: true,
        },
      });
    }
  });

  it("validates blank save paths at the CLI storage boundary", async () => {
    const snapshot = createEmptyCliCommandLibrarySnapshot();
    const blankPaths = ["", "   "];

    for (const storagePath of blankPaths) {
      const result = await saveCliCommandLibrary({ storagePath, snapshot });

      expect(result).toMatchObject({
        ok: false,
        error: {
          code: "storage.operation.failed",
          message:
            "A non-empty CLI storage file path must be provided by the caller.",
          operation: "save",
          recoverable: true,
        },
      });
    }
  });

  it("returns structured not-initialized data for a missing storage file", async () => {
    const result = await loadCliCommandLibrary({
      storagePath: nextStorageFilePath("missing"),
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "storage.not-initialized",
        operation: "load",
        recoverable: true,
      },
    });
  });

  it("saves and loads a command library snapshot through the explicit path", async () => {
    const storagePath = nextStorageFilePath("round-trip");
    const snapshot = createEmptyCliCommandLibrarySnapshot();

    const saveResult = await saveCliCommandLibrary({
      storagePath,
      snapshot,
    });
    const loadResult = await loadCliCommandLibrary({ storagePath });

    expect(saveResult).toMatchObject({ ok: true, value: snapshot });
    expect(loadResult).toMatchObject({ ok: true, value: snapshot });
  });

  it("returns structured invalid snapshot data for invalid JSON without file contents", async () => {
    const storagePath = nextStorageFilePath("invalid-json");
    await writeText(storagePath, "{not-json");

    const result = await loadCliCommandLibrary({ storagePath });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "storage.snapshot.invalid",
        operation: "load",
        recoverable: true,
      },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).not.toContain("{not-json");
    }
  });

  it("returns structured migration-required data for unsupported storage versions", async () => {
    const storagePath = nextStorageFilePath("future-version");
    await writeJson(storagePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION + 1,
    });

    const result = await loadCliCommandLibrary({ storagePath });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "storage.migration.required",
        operation: "load",
        recoverable: true,
      },
    });
  });

  it("does not read an environment variable as the storage path", async () => {
    const storagePath = nextStorageFilePath("explicit");
    const environmentStoragePath = nextStorageFilePath("environment");
    const previousStoragePath = process.env["COMMANDARY_STORAGE_PATH"];

    process.env["COMMANDARY_STORAGE_PATH"] = environmentStoragePath;
    try {
      const result = await saveCliCommandLibrary({
        storagePath,
        snapshot: createEmptyCliCommandLibrarySnapshot(),
      });

      expect(result).toMatchObject({ ok: true });
      expect(await fileExists(storagePath)).toBe(true);
      expect(await fileExists(environmentStoragePath)).toBe(false);
    } finally {
      if (previousStoragePath === undefined) {
        delete process.env["COMMANDARY_STORAGE_PATH"];
      } else {
        process.env["COMMANDARY_STORAGE_PATH"] = previousStoragePath;
      }
    }
  });

  it("creates an empty snapshot without commands, secrets, or product examples", () => {
    const snapshot = createEmptyCliCommandLibrarySnapshot();

    expect(snapshot).toMatchObject({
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
  });

  it("keeps deferred product commands out of the storage foundation", async () => {
    const productCommands = [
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

    for (const command of productCommands) {
      expect(await runCli([command])).toMatchObject({
        success: false,
        commandName: "unknown",
        issueCode: "cli.command.unknown",
        exitCode: 1,
      });
    }
  });
});

async function readCliPackageJson(): Promise<CliPackageJson> {
  return JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  ) as CliPackageJson;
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

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
