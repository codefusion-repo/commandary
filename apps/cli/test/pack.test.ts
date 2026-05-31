import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  COMMANDARY_COMMAND_PACK_KIND,
  CURRENT_COMMAND_PACK_CONTRACT_VERSION,
} from "@commandary/core";
import {
  HELP_LINES,
  PACK_INSPECT_USAGE_OUTPUT,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-pack");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli pack inspect command", () => {
  it("routes cmdry pack inspect with one explicit pack JSON path through runCli", async () => {
    const packPath = await writeJsonFile("cmdry", buildCommandPack());
    const argv = ["pack", "inspect", packPath];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);

    expect(parsed).toEqual({
      ok: true,
      commandName: "pack",
      source: "command",
      rawArguments: argv,
      packSubcommand: "inspect",
      packPath,
    });
    expect(result).toEqual({
      success: true,
      commandName: "pack",
      issueCode: "cli.pack.inspect.ok",
      stdout: [
        "Command pack file loaded.",
        "Parse status: ok",
        "Validation status: valid",
        "Pack ID: pack:test",
        "Pack name: Test Commands",
        "Pack version: 1.0.0",
        "Pack family: testing",
        "Command count: 1",
        "Warning count: 0",
        "Error count: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("uses the same runCli internals for commandary pack inspect behavior", async () => {
    const packPath = await writeJsonFile("commandary", buildCommandPack());

    const result = await runCli(["pack", "inspect", packPath]);

    expect(result).toMatchObject({
      success: true,
      commandName: "pack",
      issueCode: "cli.pack.inspect.ok",
      exitCode: 0,
    });
  });

  it("succeeds for warning-only packs and prints safe warning summaries", async () => {
    const packPath = await writeJsonFile(
      "warning-only",
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: "pnpm test",
            variables: [buildVariable({ name: "unused_filter" })],
          }),
        ],
      }),
    );

    const result = await runCli(["pack", "inspect", packPath]);

    expect(result).toMatchObject({
      success: true,
      commandName: "pack",
      issueCode: "cli.pack.inspect.ok",
      exitCode: 0,
      stderr: [],
    });
    expect(result.stdout).toEqual([
      "Command pack file loaded.",
      "Parse status: ok",
      "Validation status: valid",
      "Pack ID: pack:test",
      "Pack name: Test Commands",
      "Pack version: 1.0.0",
      "Pack family: testing",
      "Command count: 1",
      "Warning count: 1",
      "Error count: 0",
      "Warnings:",
      "- command_pack.command.variable.unused at $.commands[0].variables[0].name: Command pack variable is defined but not referenced by the command template.",
    ]);
  });

  it("fails for invalid packs with validation status and safe issue summaries", async () => {
    const packPath = await writeJsonFile(
      "invalid",
      buildCommandPack({
        commands: [
          buildCommand({
            title: "",
            commandTemplate: "pnpm test -- --filter {{missing_filter}}",
            variables: [],
          }),
        ],
      }),
    );

    const result = await runCli(["pack", "inspect", packPath]);
    const outputText = result.stderr.join("\n");

    expect(result).toMatchObject({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.inspect.validation.invalid",
      stdout: [],
      exitCode: 1,
    });
    expect(outputText).toContain("Parse status: ok");
    expect(outputText).toContain("Validation status: invalid");
    expect(outputText).toContain("Error count: 2");
    expect(outputText).toContain("Warning count: 0");
    expect(outputText).toContain("command_pack.command.title.required");
    expect(outputText).toContain(
      "command_pack.command.template.variable.undefined",
    );
    expect(outputText).not.toContain("pnpm test");
    expect(outputText).not.toContain("missing_filter");
    expect(outputText).not.toContain("{");
    expect(outputText).not.toContain("}");
  });

  it("fails safely when valid JSON is not a command pack", async () => {
    const packPath = await writeJsonFile("not-command-pack", {
      hello: "SHOULD_NOT_PRINT_RAW_JSON",
    });

    const result = await runCli(["pack", "inspect", packPath]);
    const outputText = result.stderr.join("\n");

    expect(result).toMatchObject({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.inspect.validation.invalid",
      stdout: [],
      exitCode: 1,
    });
    expect(outputText).toContain("Parse status: ok");
    expect(outputText).toContain("Validation status: invalid");
    expect(outputText).toContain("command_pack.kind.unsupported");
    expect(outputText).toContain("command_pack.pack.required");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_RAW_JSON");
  });

  it("fails safely for malformed JSON without printing raw JSON", async () => {
    const rawJsonSentinel = "RAW_JSON_SENTINEL_SHOULD_NOT_PRINT";
    const malformedJson = `{"kind":"commandary.command-pack","note":"${rawJsonSentinel}",`;
    const packPath = await writeTextFile("malformed", malformedJson);

    const result = await runCli(["pack", "inspect", packPath]);
    const outputText = result.stderr.join("\n");

    expect(result).toEqual({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.inspect.parse.invalid",
      stdout: [],
      stderr: [
        "Command pack file loaded.",
        "Parse status: invalid",
        "Parse issue count: 1",
        "Parse issues:",
        "- command_pack_json_parse.json.malformed at $: Command pack JSON text must be well-formed JSON.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(outputText).not.toContain(rawJsonSentinel);
    expect(outputText).not.toContain(malformedJson);
  });

  it("fails safely for blank JSON through the parse summary", async () => {
    const packPath = await writeTextFile("blank", " \n\t ");

    const result = await runCli(["pack", "inspect", packPath]);

    expect(result).toEqual({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.inspect.parse.invalid",
      stdout: [],
      stderr: [
        "Command pack file loaded.",
        "Parse status: invalid",
        "Parse issue count: 1",
        "Parse issues:",
        "- command_pack_json_parse.input.blank at $: Command pack JSON text must be non-empty.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("fails safely for missing pack files and does not create files", async () => {
    const packPath = nextPackFilePath("missing");

    const result = await runCli(["pack", "inspect", packPath]);

    expect(result).toEqual({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.inspect.load.failed",
      stdout: [],
      stderr: [
        "Command pack file load failed.",
        "Load status: failed",
        "Load issue: command_pack_json_file_load.file.not_found",
        "Message: Command pack JSON file was not found at the provided path.",
        "Check the explicit pack JSON file path and try again.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await fileExists(packPath)).toBe(false);
  });

  it("fails safely for a directory path without printing nested file contents", async () => {
    const rawFileContentSentinel = "RAW_FILE_CONTENT_SHOULD_NOT_PRINT";
    const directoryPath = nextDirectoryPath("directory");
    await mkdir(directoryPath, { recursive: true });
    await writeFile(
      join(directoryPath, "pack.json"),
      rawFileContentSentinel,
      "utf8",
    );

    const result = await runCli(["pack", "inspect", directoryPath]);
    const outputText = result.stderr.join("\n");

    expect(result).toMatchObject({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.inspect.load.failed",
      exitCode: 1,
    });
    expect(outputText).toContain(
      "Load issue: command_pack_json_file_load.file.unreadable",
    );
    expect(outputText).toContain("Check the explicit pack JSON file path");
    expect(outputText).not.toContain(rawFileContentSentinel);
    expect(outputText).not.toContain(directoryPath);
  });

  it("fails safely when pack subcommand input is missing", async () => {
    const result = await runCli(["pack"]);

    expect(result).toEqual({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.subcommand.required",
      stdout: [],
      stderr: [
        "Pack requires a subcommand.",
        "Only implemented pack workflow: pack inspect <pack-json-path>.",
        PACK_INSPECT_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("fails unsupported pack subcommands before loading files", async () => {
    const packPath = await writeTextFile(
      "unsupported-subcommand",
      "SHOULD_NOT_LOAD_UNSUPPORTED_PACK_PATH",
    );

    const unsupportedSubcommands = [
      "add",
      "install",
      "browse",
      "list",
      "validate",
      "unknown",
    ];

    for (const subcommand of unsupportedSubcommands) {
      const result = await runCli(["pack", subcommand, packPath]);
      const outputText = [...result.stdout, ...result.stderr].join("\n");

      expect(result).toMatchObject({
        success: false,
        commandName: "pack",
        issueCode: "cli.pack.subcommand.unsupported",
        exitCode: 1,
      });
      expect(outputText).toContain(`Unsupported pack subcommand: ${subcommand}`);
      expect(outputText).toContain(
        "Only implemented pack workflow: pack inspect <pack-json-path>.",
      );
      expect(outputText).not.toContain("SHOULD_NOT_LOAD_UNSUPPORTED_PACK_PATH");
    }
  });

  it("fails when pack inspect is missing an explicit pack path", async () => {
    const result = await runCli(["pack", "inspect"]);

    expect(result).toEqual({
      success: false,
      commandName: "pack",
      issueCode: "cli.pack.inspect.path.required",
      stdout: [],
      stderr: [
        "Pack inspect requires an explicit pack JSON file path.",
        PACK_INSPECT_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("fails when pack inspect receives a blank pack path", async () => {
    const blankPaths = ["", "   "];

    for (const packPath of blankPaths) {
      const result = await runCli(["pack", "inspect", packPath]);

      expect(result).toEqual({
        success: false,
        commandName: "pack",
        issueCode: "cli.pack.inspect.path.blank",
        stdout: [],
        stderr: [
          "Pack inspect path must not be blank.",
          PACK_INSPECT_USAGE_OUTPUT,
        ],
        exitCode: 1,
        unknownArguments: [],
      });
    }
  });

  it("rejects flag-like pack paths before loading files", async () => {
    const packPath = await writeTextFile(
      "flag-path",
      "SHOULD_NOT_LOAD_FLAG_PACK_PATH",
    );

    const result = await runCli(["pack", "inspect", "--pack", packPath]);

    expect(result).toEqual({
      success: false,
      commandName: "pack",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for pack inspect: --pack. Use `cmdry pack inspect <pack-json-path>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--pack", packPath],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_PACK_PATH",
    );
  });

  it("rejects extra pack inspect arguments without printing extra content", async () => {
    const packPath = await writeJsonFile("extra", buildCommandPack());
    const beforeFailure = await readFile(packPath, "utf8");

    const result = await runCli([
      "pack",
      "inspect",
      packPath,
      "SHOULD_NOT_PRINT_EXTRA_ARGUMENT",
    ]);
    const afterFailure = await readFile(packPath, "utf8");

    expect(result).toEqual({
      success: false,
      commandName: "pack",
      issueCode: "cli.argument.unexpected",
      stdout: [],
      stderr: [
        "Unexpected extra argument for pack inspect.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_PRINT_EXTRA_ARGUMENT",
    );
    expect(afterFailure).toBe(beforeFailure);
  });

  it("prints only safe deterministic summary data", async () => {
    const packPath = await writeJsonFile(
      "safe-output",
      buildCommandPack({
        envelope: {
          storageMetadata: "SHOULD_NOT_PRINT_STORAGE_METADATA",
          environmentSources: [
            {
              id: "source:manual-production",
              kind: "user-provided",
              label: "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
            },
          ],
        },
        commands: [
          buildCommand({
            commandTemplate:
              "SHOULD_NOT_PRINT_TEMPLATE {{test_filter}} --token SHOULD_NOT_PRINT_TOKEN",
            variables: [
              buildVariable({
                defaultValue: {
                  kind: "literal",
                  value: "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
                },
              }),
            ],
            secretReferences: [
              {
                id: "deploy_token",
                alias: "SHOULD_NOT_PRINT_SECRET_REFERENCE",
              },
            ],
          }),
        ],
      }),
    );

    const result = await runCli(["pack", "inspect", packPath]);
    const outputText = result.stdout.join("\n");
    const rawJson = await readFile(packPath, "utf8");

    expect(result).toMatchObject({
      success: true,
      commandName: "pack",
      issueCode: "cli.pack.inspect.ok",
      exitCode: 0,
      stderr: [],
    });
    [
      "SHOULD_NOT_PRINT_TEMPLATE",
      "SHOULD_NOT_PRINT_TOKEN",
      "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
      "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
      "SHOULD_NOT_PRINT_SECRET_REFERENCE",
      "SHOULD_NOT_PRINT_STORAGE_METADATA",
      "commandTemplate",
      "variables",
      "defaultValue",
      "environmentSources",
      "secretReferences",
      "storageMetadata",
      "validation",
      "issues",
      "{",
      "}",
    ].forEach((unsafeOutput) => {
      expect(outputText).not.toContain(unsafeOutput);
    });
    expect(outputText).not.toContain(rawJson);
  });

  it("does not mutate the inspected pack file", async () => {
    const packPath = await writeJsonFile("read-only", buildCommandPack());
    const beforeInspect = await readFile(packPath, "utf8");

    const result = await runCli(["pack", "inspect", packPath]);
    const afterInspect = await readFile(packPath, "utf8");

    expect(result).toMatchObject({
      success: true,
      commandName: "pack",
      issueCode: "cli.pack.inspect.ok",
      exitCode: 0,
    });
    expect(afterInspect).toBe(beforeInspect);
  });

  it("does not mutate command-library storage", async () => {
    const packPath = await writeJsonFile("storage-boundary", buildCommandPack());
    const storagePath = nextStorageFilePath("library");
    await initializeCliCommandLibrary({ storagePath });
    const beforeInspect = await readFile(storagePath, "utf8");

    const result = await runCli(["pack", "inspect", packPath]);
    const afterInspect = await readFile(storagePath, "utf8");

    expect(result).toMatchObject({
      success: true,
      commandName: "pack",
      issueCode: "cli.pack.inspect.ok",
    });
    expect(afterInspect).toBe(beforeInspect);
  });

  it("does not read process.env for a pack path", async () => {
    const environmentPackPath = await writeJsonFile(
      "environment-pack-path",
      buildCommandPack(),
    );
    const previousPackPath = process.env["COMMANDARY_COMMAND_PACK_PATH"];

    process.env["COMMANDARY_COMMAND_PACK_PATH"] = environmentPackPath;
    try {
      const result = await runCli(["pack", "inspect"]);

      expect(result).toMatchObject({
        success: false,
        commandName: "pack",
        issueCode: "cli.pack.inspect.path.required",
        exitCode: 1,
      });
      expect(result.stdout.join("\n")).not.toContain("Command pack file loaded.");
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
      await runCli(["pack", "inspect"]);

      expect(await fileExists(defaultDataDirectory)).toBe(false);
    } finally {
      if (previousDataHome === undefined) {
        delete process.env["XDG_DATA_HOME"];
      } else {
        process.env["XDG_DATA_HOME"] = previousDataHome;
      }
    }
  });

  it("keeps unknown deferred product commands failing", async () => {
    const deferredCommands = ["copy", "run", "import", "export", "secret"];

    for (const command of deferredCommands) {
      expect(await runCli([command])).toMatchObject({
        success: false,
        commandName: "unknown",
        issueCode: "cli.command.unknown",
        exitCode: 1,
      });
    }
  });

  it("keeps unsupported pack workflows failing", async () => {
    const unsupportedPackCommands = ["add", "install", "browse", "list"];

    for (const subcommand of unsupportedPackCommands) {
      expect(await runCli(["pack", subcommand])).toMatchObject({
        success: false,
        commandName: "pack",
        issueCode: "cli.pack.subcommand.unsupported",
        exitCode: 1,
      });
    }
  });

  it("documents only implemented pack inspect behavior in help output", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain("  cmdry pack inspect <pack-json-path>");
    expect(helpText).toContain(
      "  commandary pack inspect <pack-json-path>",
    );
    expect(helpText).toContain(
      "  pack       Inspect command pack JSON files with a read-only safe summary.",
    );
    expect(helpText).not.toContain("cmdry pack add");
    expect(helpText).not.toContain("cmdry pack install");
    expect(helpText).not.toContain("cmdry pack browse");
    expect(helpText).not.toContain("cmdry pack list");
    expect(helpText).not.toContain("cmdry import");
    expect(helpText).not.toContain("cmdry export");
    expect(helpText).not.toContain("cmdry copy");
    expect(helpText).not.toContain("cmdry run");
  });

  it("preserves existing help, version, init, inspect, add, list, show, search, edit, and delete behavior", async () => {
    const storagePath = nextStorageFilePath("existing-commands");
    const initResult = await runCli(["init", storagePath]);
    const addResult = await runCli([
      "add",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);
    const inspectResult = await runCli(["inspect", storagePath]);
    const listResult = await runCli(["list", storagePath]);
    const showResult = await runCli(["show", storagePath, "command:deploy"]);
    const searchResult = await runCli(["search", storagePath, "deploy"]);
    const editResult = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy production",
      "pnpm deploy production",
    ]);
    const deleteResult = await runCli(["delete", storagePath, "command:deploy"]);

    expect(await runCli(["help"])).toMatchObject({
      success: true,
      commandName: "help",
      issueCode: "cli.help.ok",
      exitCode: 0,
    });
    expect(await runCli(["version"])).toMatchObject({
      success: true,
      commandName: "version",
      issueCode: "cli.version.ok",
      exitCode: 0,
    });
    expect(initResult).toMatchObject({
      success: true,
      commandName: "init",
      issueCode: "cli.init.ok",
      exitCode: 0,
    });
    expect(addResult).toMatchObject({
      success: true,
      commandName: "add",
      issueCode: "cli.add.ok",
      exitCode: 0,
    });
    expect(inspectResult).toMatchObject({
      success: true,
      commandName: "inspect",
      issueCode: "cli.inspect.ok",
      exitCode: 0,
    });
    expect(listResult).toMatchObject({
      success: true,
      commandName: "list",
      issueCode: "cli.list.ok",
      exitCode: 0,
    });
    expect(showResult).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(searchResult).toMatchObject({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      exitCode: 0,
    });
    expect(editResult).toMatchObject({
      success: true,
      commandName: "edit",
      issueCode: "cli.edit.ok",
      exitCode: 0,
    });
    expect(deleteResult).toMatchObject({
      success: true,
      commandName: "delete",
      issueCode: "cli.delete.ok",
      exitCode: 0,
    });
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

async function writeTextFile(label: string, value: string): Promise<string> {
  const filePath = nextPackFilePath(label);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, value, "utf8");
  return filePath;
}

function nextPackFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "pack.json");
}

function nextStorageFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "library.json");
}

function nextDirectoryPath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`);
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
