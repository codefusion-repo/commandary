import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  associateWorkspace,
  defaultStorageSensitiveDataPolicy,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineCommandSensitivityMetadata,
  defineTag,
  defineVariable,
  defineWorkspace,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandLibraryStorageAdapter,
  CommandLibraryStorageSnapshot,
} from "@commandary/core";
import * as storageNode from "../src/index.js";
import { createJsonFileCommandLibraryStorageAdapter } from "../src/index.js";

const testRoot = join("test", ".tmp", "json-file-storage-adapter");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("json file command library storage adapter", () => {
  it("satisfies the CommandLibraryStorageAdapter contract", () => {
    const adapter = createJsonFileCommandLibraryStorageAdapter({
      filePath: nextStorageFilePath("contract"),
      adapterId: "test.storage-node.json",
    }) satisfies CommandLibraryStorageAdapter;

    expect(adapter.kind).toBe("command-library-storage-adapter");
    expect(adapter.adapterId).toBe("test.storage-node.json");
    expect(adapter.checkAvailability).toEqual(expect.any(Function));
    expect(adapter.loadSnapshot).toEqual(expect.any(Function));
    expect(adapter.saveSnapshot).toEqual(expect.any(Function));
  });

  it("round trips a command library storage snapshot through a caller-provided file path", async () => {
    const filePath = nextStorageFilePath("round-trip");
    const adapter = createJsonFileCommandLibraryStorageAdapter({ filePath });
    const snapshot = buildSnapshot();

    const saveResult = await adapter.saveSnapshot(snapshot);
    const loadResult = await adapter.loadSnapshot();

    expect(saveResult).toMatchObject({ ok: true, value: snapshot });
    expect(loadResult).toMatchObject({ ok: true, value: snapshot });
  });

  it("reports availability before and after save", async () => {
    const filePath = nextStorageFilePath("availability");
    const adapter = createJsonFileCommandLibraryStorageAdapter({ filePath });
    const beforeSave = await adapter.checkAvailability();

    await adapter.saveSnapshot(buildSnapshot());
    const afterSave = await adapter.checkAvailability();

    expect(beforeSave).toMatchObject({
      ok: true,
      value: { state: "not-initialized", initialized: false },
    });
    expect(afterSave).toMatchObject({
      ok: true,
      value: {
        state: "available",
        initialized: true,
        currentStorageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      },
    });
  });

  it("returns storage.not-initialized when loading a missing file", async () => {
    const adapter = createJsonFileCommandLibraryStorageAdapter({
      filePath: nextStorageFilePath("missing"),
    });

    const result = await adapter.loadSnapshot();

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "storage.not-initialized",
        operation: "load",
        recoverable: true,
      },
    });
  });

  it("returns storage.snapshot.invalid for invalid JSON", async () => {
    const filePath = nextStorageFilePath("invalid-json");
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, "{not-json", "utf8");
    const adapter = createJsonFileCommandLibraryStorageAdapter({ filePath });

    const result = await adapter.loadSnapshot();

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

  it("returns storage.snapshot.invalid for an invalid snapshot shape", async () => {
    const filePath = nextStorageFilePath("invalid-shape");
    await writeJson(filePath, {
      kind: "command-library-storage-snapshot",
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      library: { id: "", name: "", commands: [] },
      metadata: { migration: { appliedMigrations: [] } },
      sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
    });
    const adapter = createJsonFileCommandLibraryStorageAdapter({ filePath });

    const result = await adapter.loadSnapshot();

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "storage.snapshot.invalid",
        operation: "load",
        recoverable: true,
      },
    });
  });

  it("returns storage.migration.required for an unsupported future snapshot version", async () => {
    const filePath = nextStorageFilePath("future-version");
    const futureVersionSnapshot = {
      ...buildSnapshot(),
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION + 1,
    };
    await writeJson(filePath, futureVersionSnapshot);
    const adapter = createJsonFileCommandLibraryStorageAdapter({ filePath });

    const result = await adapter.loadSnapshot();

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "storage.migration.required",
        operation: "load",
        recoverable: true,
      },
    });
  });

  it("creates parent directories and writes pretty JSON atomically through a temporary file", async () => {
    const filePath = join(
      testRoot,
      "created-parent",
      "nested",
      "library.json",
    );
    const adapter = createJsonFileCommandLibraryStorageAdapter({ filePath });

    const result = await adapter.saveSnapshot(buildSnapshot());
    const storedJson = await readFile(filePath, "utf8");

    expect(result).toMatchObject({ ok: true });
    expect(storedJson).toContain('\n  "kind": "command-library-storage-snapshot"');
    expect(storedJson.endsWith("\n")).toBe(true);
  });

  it("preserves sensitive markers without storing prompted runtime values", async () => {
    const filePath = nextStorageFilePath("sensitive-markers");
    const promptedRuntimeValueSentinel = "prompted-runtime-value-sentinel";
    const adapter = createJsonFileCommandLibraryStorageAdapter({ filePath });

    await adapter.saveSnapshot(buildSnapshot());
    const storedJson = await readFile(filePath, "utf8");
    const loaded = await adapter.loadSnapshot();

    expect(storedJson).toContain('"kind": "sensitive"');
    expect(storedJson).toContain('"rawPromptedSensitiveRuntimeValues": "not-stored-by-default"');
    expect(storedJson).not.toContain(promptedRuntimeValueSentinel);
    expect(loaded).toMatchObject({
      ok: true,
      value: {
        sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
        library: {
          commands: [
            {
              sensitivity: {
                sensitiveVariableNames: ["runtime_value"],
              },
            },
          ],
        },
      },
    });
  });

  it("does not expose import/export or CLI command behavior", () => {
    const adapter = createJsonFileCommandLibraryStorageAdapter({
      filePath: nextStorageFilePath("no-extra-behavior"),
    });

    expect(Object.keys(storageNode).sort()).toEqual([
      "createJsonFileCommandLibraryStorageAdapter",
      "loadCommandPackJsonFile",
    ]);
    expect("importSnapshot" in adapter).toBe(false);
    expect("exportSnapshot" in adapter).toBe(false);
    expect("copy" in adapter).toBe(false);
    expect("run" in adapter).toBe(false);
  });
});

function nextStorageFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "library.json");
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function buildSnapshot(): CommandLibraryStorageSnapshot {
  return defineCommandLibraryStorageSnapshot({
    library: buildLibrary(),
    metadata: {
      createdAt: "2026-05-27T00:00:00.000Z",
      updatedAt: "2026-05-27T00:00:00.000Z",
    },
  });
}

function buildLibrary(): CommandLibrary {
  const workspace = defineWorkspace({
    id: "workspace:web-app",
    name: "Web App",
  });
  const tag = defineTag({ id: "tag:deploy", label: "deploy" });
  const runtimeValue = defineVariable({
    name: "runtime_value",
    sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
    prompt: variablePromptNeeded({ label: "Runtime value" }),
  });
  const command = defineCommand({
    id: "command:deploy",
    title: "Deploy service",
    commandTemplate: "deploy --value {{runtime_value}}",
    workspace: associateWorkspace({ workspaceId: workspace.id }),
    tags: [tag],
    variables: [runtimeValue],
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: [runtimeValue.name],
    }),
  });

  return defineCommandLibrary({
    id: "library:local",
    name: "Local command library",
    commands: [command],
    workspaces: [workspace],
    tags: [tag],
  });
}
