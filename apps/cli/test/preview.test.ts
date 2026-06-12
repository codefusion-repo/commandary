import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  booleanOptionDefault,
  choiceOptionDefault,
  defineBooleanOption,
  defineChoiceOption,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineOptionChoice,
  defineVariable,
  literalVariableDefault,
  optionPromptNeeded,
  optionPromptNotNeeded,
  sensitiveVariableMarker,
  variablePromptNeeded,
  variablePromptNotNeeded,
} from "@commandary/core";
import {
  PREVIEW_USAGE_OUTPUT,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-preview");
let testCounter = 0;

beforeEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
  await mkdir(testRoot, { recursive: true });
});

afterEach(async () => {
  await rm(testRoot, { recursive: true, force: true });
});

describe("cli preview command", () => {
  it("routes preview with explicit storage path and command id through runCli", async () => {
    const storagePath = nextStorageFilePath("route");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: snapshotWithCommand(
        defineCommand({
          id: "command:deploy",
          title: "Deploy",
          commandTemplate: "deploy {{target}}",
          variables: [
            defineVariable({
              name: "target",
              defaultValue: literalVariableDefault("SHOULD_NOT_PRINT_DEFAULT"),
              prompt: variablePromptNotNeeded,
            }),
          ],
        }),
      ),
    });
    const beforePreview = await readFile(storagePath, "utf8");

    const argv = ["preview", storagePath, "command:deploy"];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const afterPreview = await readFile(storagePath, "utf8");

    expect(parsed).toEqual({
      ok: true,
      commandName: "preview",
      source: "command",
      rawArguments: argv,
      storagePath,
      commandId: "command:deploy",
    });
    expect(result).toEqual({
      success: true,
      commandName: "preview",
      issueCode: "cli.preview.ok",
      stdout: [
        "Command ID: command:deploy",
        "Title: Deploy",
        "Redacted preview planning:",
        "Status: preview-available",
        "Status code: redacted_preview.preview_available",
        "Variables: 1",
        "Options: 0",
        "Default values: 1",
        "Explicit empty values: 0",
        "Provided prompt values: 0",
        "Provided option selections: 0",
        "Unresolved prompts: 0",
        "Redactions: 0",
        "Issues: 0",
        "Blocking issues: 0",
        "Issue codes: none",
        "Detail available: no",
        "Safety: broad summary only; no command materialization, copy, run, shell, clipboard, environment, or env-file access.",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterPreview).toBe(beforePreview);
    expect(result.stdout.join("\n")).not.toContain("SHOULD_NOT_PRINT_DEFAULT");
    expect(result.stdout.join("\n")).not.toContain("deploy {{target}}");
  });

  it("summarizes explicit empty defaults without printing rendered command detail", async () => {
    const storagePath = nextStorageFilePath("empty-default");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: snapshotWithCommand(
        defineCommand({
          id: "command:print",
          title: "Print",
          commandTemplate: "printf {{message}}",
          variables: [
            defineVariable({
              name: "message",
              defaultValue: literalVariableDefault(""),
              prompt: variablePromptNotNeeded,
            }),
          ],
        }),
      ),
    });

    const result = await runCli(["preview", storagePath, "command:print"]);

    expect(result).toMatchObject({
      success: true,
      commandName: "preview",
      issueCode: "cli.preview.ok",
      exitCode: 0,
    });
    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Status: preview-available",
        "Default values: 1",
        "Explicit empty values: 1",
        "Issue codes: none",
      ]),
    );
    expect(result.stdout.join("\n")).not.toContain("printf");
  });

  it("reports unresolved prompts as planning state without prompting", async () => {
    const storagePath = nextStorageFilePath("unresolved");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: snapshotWithCommand(
        defineCommand({
          id: "command:deploy",
          title: "Deploy",
          commandTemplate: "deploy {{target}}",
          variables: [
            defineVariable({
              name: "target",
              prompt: variablePromptNeeded({
                label: "SHOULD_NOT_PRINT_PROMPT_LABEL",
              }),
            }),
          ],
        }),
      ),
    });

    const result = await runCli(["preview", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Status: unresolved-prompts",
        "Status code: redacted_preview.unresolved_prompts",
        "Unresolved prompts: 1",
        "Issues: 0",
        "Issue codes: none",
      ]),
    );
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_PROMPT_LABEL");
    expect(outputText).not.toContain("target");
  });

  it("summarizes sensitive provided values as redactions without printing values", async () => {
    const storagePath = nextStorageFilePath("redacted");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: snapshotWithCommand(
        defineCommand({
          id: "command:release",
          title: "Release",
          commandTemplate: "release --token {{API_TOKEN}}",
          variables: [
            defineVariable({
              name: "API_TOKEN",
              sensitivity: sensitiveVariableMarker({
                label: "SHOULD_NOT_PRINT_SECRET_LABEL",
              }),
              prompt: variablePromptNeeded(),
            }),
          ],
        }),
      ),
    });

    const result = await runCli(["preview", storagePath, "command:release"], {
      previewPlanning: {
        providedValues: {
          API_TOKEN: "SHOULD_NOT_PRINT_RAW_SECRET",
        },
      },
    });
    const outputText = result.stdout.join("\n");

    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Status: preview-available",
        "Provided prompt values: 1",
        "Unresolved prompts: 0",
        "Redactions: 1",
        "Issue codes: none",
      ]),
    );
    [
      "SHOULD_NOT_PRINT_RAW_SECRET",
      "SHOULD_NOT_PRINT_SECRET_LABEL",
      "API_TOKEN",
      "release --token",
      "[REDACTED]",
      "{",
      "}",
    ].forEach((forbiddenOutput) => {
      expect(outputText).not.toContain(forbiddenOutput);
    });
  });

  it("summarizes option defaults and selections without printing raw option values", async () => {
    const storagePath = nextStorageFilePath("options");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: snapshotWithCommand(
        defineCommand({
          id: "command:test",
          title: "Test",
          commandTemplate: "pnpm test",
          options: [
            defineBooleanOption({
              id: "dry_run",
              defaultValue: booleanOptionDefault(false),
              prompt: optionPromptNotNeeded,
            }),
            defineChoiceOption({
              id: "scope",
              choices: [
                defineOptionChoice({ id: "unit" }),
                defineOptionChoice({ id: "integration" }),
              ],
              defaultValue: choiceOptionDefault("unit"),
              prompt: optionPromptNeeded({
                label: "SHOULD_NOT_PRINT_OPTION_LABEL",
              }),
            }),
          ],
        }),
      ),
    });

    const result = await runCli(["preview", storagePath, "command:test"], {
      previewPlanning: {
        optionSelections: {
          scope: "integration",
        },
      },
    });
    const outputText = result.stdout.join("\n");

    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Status: preview-available",
        "Options: 2",
        "Default values: 2",
        "Provided option selections: 1",
        "Unresolved prompts: 0",
      ]),
    );
    [
      "dry_run",
      "scope",
      "unit",
      "integration",
      "SHOULD_NOT_PRINT_OPTION_LABEL",
      "pnpm test",
    ].forEach((forbiddenOutput) => {
      expect(outputText).not.toContain(forbiddenOutput);
    });
  });

  it("blocks invalid placeholders with safe issue codes only", async () => {
    const storagePath = nextStorageFilePath("invalid-placeholder");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: snapshotWithCommand(
        defineCommand({
          id: "command:bad",
          title: "Bad",
          commandTemplate: "deploy {{bad-name}} {{missing}}",
          variables: [],
        }),
      ),
    });

    const result = await runCli(["preview", storagePath, "command:bad"]);
    const outputText = result.stdout.join("\n");

    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Status: blocked",
        "Status code: redacted_preview.blocked",
        "Blocking issues: 2",
        "Issue codes: command.template.variable.undefined, command_template.placeholder.name.invalid",
      ]),
    );
    expect(outputText).not.toContain("bad-name");
    expect(outputText).not.toContain("missing");
    expect(outputText).not.toContain("deploy");
  });

  it("blocks invalid option selections with safe issue codes only", async () => {
    const storagePath = nextStorageFilePath("invalid-option-selection");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: snapshotWithCommand(
        defineCommand({
          id: "command:test",
          title: "Test",
          commandTemplate: "pnpm test",
          options: [
            defineChoiceOption({
              id: "scope",
              choices: [
                defineOptionChoice({ id: "unit" }),
                defineOptionChoice({ id: "integration" }),
              ],
              prompt: optionPromptNeeded(),
            }),
          ],
        }),
      ),
    });

    const result = await runCli(["preview", storagePath, "command:test"], {
      previewPlanning: {
        optionSelections: {
          scope: "SHOULD_NOT_PRINT_UNKNOWN_CHOICE",
        },
      },
    });
    const outputText = result.stdout.join("\n");

    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Status: blocked",
        "Blocking issues: 1",
        "Issue codes: redacted_preview.option_selection.choice_unknown",
      ]),
    );
    [
      "scope",
      "unit",
      "integration",
      "SHOULD_NOT_PRINT_UNKNOWN_CHOICE",
      "pnpm test",
      "$.optionSelections.scope",
    ].forEach((forbiddenOutput) => {
      expect(outputText).not.toContain(forbiddenOutput);
    });
  });

  it("rejects missing arguments and flags without using implicit storage", async () => {
    expect(await runCli(["preview"])).toEqual({
      success: false,
      commandName: "preview",
      issueCode: "cli.preview.storage-path.required",
      stdout: [],
      stderr: [
        "Preview requires explicit storage path and command id.",
        PREVIEW_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["preview", "library.json"])).toEqual({
      success: false,
      commandName: "preview",
      issueCode: "cli.preview.command-id.required",
      stdout: [],
      stderr: [
        "Preview requires an explicit command id.",
        PREVIEW_USAGE_OUTPUT,
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(await runCli(["preview", "--storage-path", "library.json"]))
      .toMatchObject({
        success: false,
        commandName: "preview",
        issueCode: "cli.argument.unknown",
        unknownArguments: ["--storage-path", "library.json"],
      });
  });

  it("fails safely when the selected command is missing", async () => {
    const storagePath = nextStorageFilePath("missing-command");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [],
        }),
      }),
    });

    const result = await runCli(["preview", storagePath, "command:missing"]);

    expect(result).toEqual({
      success: false,
      commandName: "preview",
      issueCode: "cli.preview.command.not-found",
      stdout: [],
      stderr: [
        "Command ID was not found in the command library.",
        "Preview requires an explicit command id from the selected library.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });
});

function snapshotWithCommand(command: ReturnType<typeof defineCommand>) {
  return defineCommandLibraryStorageSnapshot({
    library: defineCommandLibrary({
      id: "library:team",
      name: "Team command library",
      commands: [command],
    }),
  });
}

function nextStorageFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${testCounter}-${label}.json`);
}
