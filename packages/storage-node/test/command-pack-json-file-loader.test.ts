/// <reference types="node" />

import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  COMMANDARY_COMMAND_PACK_KIND,
  CURRENT_COMMAND_PACK_CONTRACT_VERSION,
} from "@commandary/core";
import type {
  CommandPackJsonParseResult,
  SuccessfulCommandPackJsonParseResult,
} from "@commandary/core";
import * as storageNode from "../src/index.js";
import { loadCommandPackJsonFile } from "../src/index.js";

const testRoot = join("test", ".tmp", "command-pack-json-file-loader");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("command pack JSON file loader", () => {
  it("loads a valid minimal command pack JSON file and preserves parse validation success", async () => {
    const filePath = await writeJsonFile("valid-minimal", buildCommandPack());

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result).toMatchObject({
      ok: true,
      filePath,
      parseResult: {
        ok: true,
        validation: { valid: true, issues: [] },
        issues: [],
      },
    });
  });

  it("keeps file read success separate from command pack validation warnings", async () => {
    const filePath = await writeJsonFile(
      "valid-with-warning",
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: "pnpm test",
            variables: [buildVariable({ name: "unused_filter" })],
          }),
        ],
      }),
    );

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected command pack JSON file load to succeed.");
    }

    expectParseOk(result.parseResult);
    expect(result.parseResult.validation.valid).toBe(true);
    expect(result.parseResult.validation.issues).toEqual([
      expect.objectContaining({
        code: "command_pack.command.variable.unused",
        path: "$.commands[0].variables[0].name",
        severity: "warning",
      }),
    ]);
  });

  it("loads valid JSON that is not a command pack and preserves validation failure", async () => {
    const filePath = await writeJsonFile("not-command-pack", {
      hello: "world",
    });

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected command pack JSON file load to succeed.");
    }

    expectParseOk(result.parseResult);
    expect(result.parseResult.validation.valid).toBe(false);
    expect(result.parseResult.validation.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "command_pack.kind.unsupported" }),
        expect.objectContaining({ code: "command_pack.pack.required" }),
      ]),
    );
  });

  it("loads malformed JSON at the file layer and returns delegated parse failure", async () => {
    const rawJsonSentinel = "RAW_JSON_SENTINEL_SHOULD_NOT_ECHO";
    const jsonText = `{"kind":"commandary.command-pack","note":"${rawJsonSentinel}",`;
    const filePath = await writeTextFile("malformed", jsonText);

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected command pack JSON file load to succeed.");
    }

    expect(result.parseResult).toMatchObject({
      ok: false,
      issues: [
        {
          code: "command_pack_json_parse.json.malformed",
          path: "$",
          message: "Command pack JSON text must be well-formed JSON.",
          severity: "error",
        },
      ],
    });
    expect(JSON.stringify(result.parseResult)).not.toContain(rawJsonSentinel);
    expect(JSON.stringify(result.parseResult)).not.toContain(jsonText);
  });

  it("loads blank JSON text at the file layer and returns delegated blank parse failure", async () => {
    const filePath = await writeTextFile("blank", " \n\t ");

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result).toMatchObject({
      ok: true,
      parseResult: {
        ok: false,
        issues: [
          {
            code: "command_pack_json_parse.input.blank",
            path: "$",
            message: "Command pack JSON text must be non-empty.",
            severity: "error",
          },
        ],
      },
    });
  });

  it("returns structured load failure for a missing file", async () => {
    const filePath = nextPackFilePath("missing");

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "command_pack_json_file_load.file.not_found",
        operation: "loadCommandPackJsonFile",
        filePath,
        recoverable: true,
        message: "Command pack JSON file was not found at the provided path.",
      },
    });
  });

  it("returns structured load failure for a directory path without echoing file contents", async () => {
    const rawFileContentSentinel = "RAW_FILE_CONTENT_SHOULD_NOT_ECHO";
    const directoryPath = nextDirectoryPath("directory-path");
    await mkdir(directoryPath, { recursive: true });
    await writeFile(
      join(directoryPath, "pack.json"),
      rawFileContentSentinel,
      "utf8",
    );

    const result = await loadCommandPackJsonFile({ filePath: directoryPath });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "command_pack_json_file_load.file.unreadable",
        operation: "loadCommandPackJsonFile",
        filePath: directoryPath,
        recoverable: true,
        message:
          "Command pack JSON file could not be read from the provided path.",
      },
    });
    expect(JSON.stringify(result)).not.toContain(rawFileContentSentinel);
  });

  it("returns structured input failure for blank path", async () => {
    const result = await loadCommandPackJsonFile({ filePath: " \n\t " });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "command_pack_json_file_load.input.blank",
        operation: "loadCommandPackJsonFile",
        filePath: " \n\t ",
        recoverable: true,
        message: "Command pack JSON file path must be non-empty.",
      },
    });
  });

  it("does not silently coerce non-string path values", async () => {
    const result = await loadCommandPackJsonFile({
      filePath: 42 as unknown as string,
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "command_pack_json_file_load.input.type",
        operation: "loadCommandPackJsonFile",
        recoverable: true,
        message: "Command pack JSON file path must be a string.",
      },
    });
  });

  it("rejects missing load input without selecting another path", async () => {
    const result = await loadCommandPackJsonFile(
      undefined as unknown as { readonly filePath: string },
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: "command_pack_json_file_load.input.missing",
        operation: "loadCommandPackJsonFile",
        recoverable: true,
        message:
          "Command pack JSON file load input must include a caller-provided file path.",
      },
    });
  });

  it("does not read process.env for a pack path", async () => {
    const environmentPackPath = await writeJsonFile(
      "environment-pack-path",
      buildCommandPack(),
    );
    const previousPackPath = process.env["COMMANDARY_COMMAND_PACK_PATH"];
    process.env["COMMANDARY_COMMAND_PACK_PATH"] = environmentPackPath;

    try {
      const result = await loadCommandPackJsonFile({ filePath: " " });

      expect(result).toMatchObject({
        ok: false,
        error: { code: "command_pack_json_file_load.input.blank" },
      });
    } finally {
      if (previousPackPath === undefined) {
        delete process.env["COMMANDARY_COMMAND_PACK_PATH"];
      } else {
        process.env["COMMANDARY_COMMAND_PACK_PATH"] = previousPackPath;
      }
    }
  });

  it("does not create a default app data directory", async () => {
    const defaultDataDirectory = join(testRoot, "xdg-data-home");
    const previousDataHome = process.env["XDG_DATA_HOME"];
    process.env["XDG_DATA_HOME"] = defaultDataDirectory;

    try {
      await loadCommandPackJsonFile({ filePath: nextPackFilePath("missing") });

      await expect(access(defaultDataDirectory)).rejects.toMatchObject({
        code: "ENOENT",
      });
    } finally {
      if (previousDataHome === undefined) {
        delete process.env["XDG_DATA_HOME"];
      } else {
        process.env["XDG_DATA_HOME"] = previousDataHome;
      }
    }
  });

  it("does not mutate loaded file content", async () => {
    const jsonText = `${JSON.stringify(buildCommandPack(), null, 2)}\n`;
    const filePath = await writeTextFile("not-mutated", jsonText);

    const result = await loadCommandPackJsonFile({ filePath });
    const storedJsonAfterLoad = await readFile(filePath, "utf8");

    expect(result.ok).toBe(true);
    expect(storedJsonAfterLoad).toBe(jsonText);
  });

  it("treats command template content as data and does not execute it", async () => {
    const executionSentinelPath = join(testRoot, "template-was-executed");
    const filePath = await writeJsonFile(
      "template-not-executed",
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: `node -e "require('node:fs').writeFileSync('${executionSentinelPath}', 'executed')"`,
            variables: [],
          }),
        ],
      }),
    );

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result.ok).toBe(true);
    await expect(access(executionSentinelPath)).rejects.toMatchObject({
      code: "ENOENT",
    });
  });

  it("loads storage snapshot-shaped JSON and preserves forbidden command pack validation", async () => {
    const filePath = await writeJsonFile("storage-snapshot-shaped", {
      kind: "command-library-storage-snapshot",
      storageVersion: 1,
      library: {},
      metadata: {},
      sensitiveDataPolicy: {},
    });

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected command pack JSON file load to succeed.");
    }

    expectParseOk(result.parseResult);
    expect(result.parseResult.validation.valid).toBe(false);
    expect(result.parseResult.validation.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command_pack.envelope.storage_snapshot.forbidden",
        }),
      ]),
    );
  });

  it("loads import/export bundle-shaped JSON and preserves forbidden command pack validation", async () => {
    const filePath = await writeJsonFile("import-export-bundle-shaped", {
      kind: "commandary-import-export-bundle",
      bundleVersion: 1,
      data: {},
      sensitivityPolicy: {},
      storageBoundary: {},
    });

    const result = await loadCommandPackJsonFile({ filePath });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected command pack JSON file load to succeed.");
    }

    expectParseOk(result.parseResult);
    expect(result.parseResult.validation.valid).toBe(false);
    expect(result.parseResult.validation.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command_pack.envelope.import_export_bundle.forbidden",
        }),
      ]),
    );
  });

  it("does not add CLI pack, import, export, copy, or run behavior", () => {
    expect(Object.keys(storageNode).sort()).toEqual([
      "createJsonFileCommandLibraryStorageAdapter",
      "loadCommandPackJsonFile",
    ]);
    expect("pack" in storageNode).toBe(false);
    expect("import" in storageNode).toBe(false);
    expect("export" in storageNode).toBe(false);
    expect("copy" in storageNode).toBe(false);
    expect("run" in storageNode).toBe(false);
  });

  it("does not import CLI, process execution, clipboard, network, or desktop APIs", () => {
    const loaderSourceText = readFileSync(
      new URL("../src/command-pack-json-file-loader.ts", import.meta.url),
      "utf8",
    );

    expect(loaderSourceText).not.toMatch(/from\s+["'][^"']*apps\/cli/u);
    expect(loaderSourceText).not.toMatch(/from\s+["'][^"']*@commandary\/cli/u);
    expect(loaderSourceText).not.toMatch(
      /from\s+["'](?:node:)?(?:child_process|http|https|net|tls|dns)/u,
    );
    expect(loaderSourceText).not.toMatch(
      /from\s+["'][^"']*(?:clipboard|desktop|network|fetch)/u,
    );
    expect(loaderSourceText).not.toMatch(/\bchild_process\b/u);
    expect(loaderSourceText).not.toMatch(/\bprocess\.env(?:\.|\[)/u);
    expect(loaderSourceText).not.toMatch(/\bfetch\s*\(/u);
    expect(loaderSourceText).not.toMatch(/\bwriteFile\s*\(/u);
    expect(loaderSourceText).not.toMatch(/\bmkdir\s*\(/u);
    expect(loaderSourceText).not.toMatch(/\brename\s*\(/u);
    expect(loaderSourceText).not.toMatch(/\brm\s*\(/u);
  });
});

function buildSafetyMetadata(): Record<string, unknown> {
  return {
    classification: {
      riskLevel: "unclassified",
      decision: "unclassified",
      warnings: [],
    },
    notes: "Review before use.",
  };
}

function buildVariable(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    name: "test_filter",
    description: "A non-sensitive test filter.",
    defaultValue: { kind: "literal", value: "unit" },
    sensitivity: { kind: "not-sensitive" },
    prompt: { kind: "not-needed" },
    ...overrides,
  };
}

function buildCommand(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: "run-tests",
    title: "Run tests",
    commandTemplate: "pnpm test -- --filter {{test_filter}}",
    description: "Runs a focused local test command.",
    variables: [buildVariable()],
    safety: buildSafetyMetadata(),
    ...overrides,
  };
}

function buildCommandPack(input: {
  readonly envelope?: Record<string, unknown>;
  readonly pack?: Record<string, unknown>;
  readonly commands?: unknown[];
} = {}): Record<string, unknown> {
  return {
    kind: COMMANDARY_COMMAND_PACK_KIND,
    contractVersion: CURRENT_COMMAND_PACK_CONTRACT_VERSION,
    pack: {
      id: "pack:test",
      name: "Test Commands",
      version: "1.0.0",
      family: "testing",
      description: "Reviewable synthetic test command templates.",
      source: {
        kind: "local-file",
        name: "Commandary test fixture file",
      },
      compatibility: {
        contractVersion: CURRENT_COMMAND_PACK_CONTRACT_VERSION,
        requiredCapabilities: [],
        optionalCapabilities: [],
      },
      ...input.pack,
    },
    commands: input.commands ?? [buildCommand()],
    ...input.envelope,
  };
}

async function writeJsonFile(
  label: string,
  value: unknown,
): Promise<string> {
  return writeTextFile(label, `${JSON.stringify(value, null, 2)}\n`);
}

async function writeTextFile(label: string, text: string): Promise<string> {
  const filePath = nextPackFilePath(label);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, text, "utf8");
  return filePath;
}

function nextPackFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "pack.json");
}

function nextDirectoryPath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`);
}

function expectParseOk(
  result: CommandPackJsonParseResult,
): asserts result is SuccessfulCommandPackJsonParseResult {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error("Expected command pack JSON parse to succeed.");
  }
}
