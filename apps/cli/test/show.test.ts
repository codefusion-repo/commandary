import { spawn } from "node:child_process";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  booleanOptionDefault,
  choiceOptionDefault,
  defineBaselineEnvironment,
  defineBooleanOption,
  defineChoiceOption,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineEnvironmentSource,
  defineOptionChoice,
  defineTag,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  optionPromptNeeded,
  optionPromptNotNeeded,
  secretReferenceVariableDefault,
  sensitiveVariableMarker,
  variablePromptNotNeeded,
  variablePromptNeeded,
} from "@commandary/core";
import type { CommandLibraryStorageSnapshot } from "@commandary/core";
import {
  HELP_LINES,
  SHOW_USAGE_OUTPUT,
  VERSION_OUTPUT,
  createEmptyCliCommandLibrarySnapshot,
  initializeCliCommandLibrary,
  parseCliArguments,
  runCli,
  saveCliCommandLibrary,
} from "../src/index.js";

const testRoot = join("test", ".tmp", "cli-show");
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

describe("cli show command", () => {
  it("routes cmdry show with explicit storage path and command id through runCli", async () => {
    const storagePath = nextStorageFilePath("cmdry");
    const commandTemplate = "pnpm deploy";
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate,
            }),
          ],
        }),
      }),
    });
    const beforeShow = await readFile(storagePath, "utf8");

    const argv = ["show", storagePath, "command:deploy"];
    const parsed = parseCliArguments(argv);
    const result = await runCli(argv);
    const afterShow = await readFile(storagePath, "utf8");

    expect(parsed).toEqual({
      ok: true,
      commandName: "show",
      source: "command",
      rawArguments: argv,
      storagePath,
      commandId: "command:deploy",
    });
    expect(result).toEqual({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      stdout: [
        "Command ID: command:deploy",
        "Title: Deploy",
        "Command template:",
        commandTemplate,
        "Metadata: none",
        "Command definitions:",
        "Variables: 0",
        "Options: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(afterShow).toBe(beforeShow);
  });

  it("uses the same runCli internals for commandary show behavior", async () => {
    const storagePath = nextStorageFilePath("commandary");
    await initializeCliCommandLibrary({ storagePath });
    await runCli([
      "add",
      storagePath,
      "command:test",
      "Run tests",
      "pnpm test",
    ]);

    const result = await runCli(["show", storagePath, "command:test"]);
    const scriptResult = await runCommandaryScript([
      "show",
      storagePath,
      "command:test",
    ]);

    expect(result).toEqual({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      stdout: [
        "Command ID: command:test",
        "Title: Run tests",
        "Command template:",
        "pnpm test",
        "Metadata: none",
        "Command definitions:",
        "Variables: 0",
        "Options: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(scriptResult).toEqual({
      exitCode: 0,
      stdout: result.stdout,
      stderr: [],
    });
  });

  it("prints selected command safe metadata detail only", async () => {
    const storagePath = nextStorageFilePath("safe-detail");
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate: "pnpm deploy",
            description: "SHOULD_NOT_PRINT_DESCRIPTION",
            workspace: { workspaceId: "workspace:api" },
            tags: [
              defineTag({
                id: "tag:deploy",
                label: "Deploy",
                description: "SHOULD_NOT_PRINT_TAG_DESCRIPTION",
              }),
            ],
            environment: {
              ...defineBaselineEnvironment("production"),
              description: "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
            },
            environmentSource: {
              ...defineEnvironmentSource({
                id: "source:manual-production",
                kind: "user-provided",
                label: "Manual production source",
                description:
                  "SHOULD_NOT_PRINT_ENV_FILE_CONTENTS /home/me/.env.production",
              }),
              rawValue: "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
            } as ReturnType<typeof defineEnvironmentSource>,
            variables: [
              defineVariable({
                name: "SECRET_TOKEN",
                defaultValue: literalVariableDefault(
                  "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
                ),
                sensitivity: sensitiveVariableMarker({
                  label: "SHOULD_NOT_PRINT_SECRET_LABEL",
                }),
                prompt: variablePromptNeeded({
                  label: "SHOULD_NOT_PRINT_PROMPT_LABEL",
                }),
              }),
            ],
            sensitivity: {
              sensitiveVariableNames: ["SECRET_TOKEN"],
              notes: "SHOULD_NOT_PRINT_SECRET_REFERENCE",
            },
          }),
          defineCommand({
            id: "command:test",
            title: "SHOULD_NOT_PRINT_UNRELATED_TITLE",
            commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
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
            label: "Deploy",
            description: "SHOULD_NOT_PRINT_LIBRARY_TAG_DESCRIPTION",
          }),
        ],
        environments: [
          {
            ...defineBaselineEnvironment("production"),
            description: "SHOULD_NOT_PRINT_LIBRARY_ENVIRONMENT_VALUE",
          },
        ],
        environmentSources: [
          {
            ...defineEnvironmentSource({
              id: "source:manual-production",
              kind: "user-provided",
              label: "Library production source",
              description:
                "SHOULD_NOT_PRINT_LIBRARY_ENV_FILE_CONTENTS /home/me/.env",
            }),
            rawValue: "SHOULD_NOT_PRINT_LIBRARY_RAW_SOURCE_VALUE",
          } as ReturnType<typeof defineEnvironmentSource>,
        ],
      }),
    });
    await saveCliCommandLibrary({ storagePath, snapshot });

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toEqual({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      stdout: [
        "Command ID: command:deploy",
        "Title: Deploy",
        "Command template:",
        "pnpm deploy",
        "Metadata:",
        "Workspace ID: workspace:api",
        "Workspace name: API",
        "Tag IDs: tag:deploy",
        "Tag labels: Deploy",
        "Environment ID: environment:production",
        "Environment name: production",
        "Environment kind: baseline",
        "Production-like: yes (advisory only)",
        "Environment source ID: source:manual-production",
        "Environment source kind: user-provided",
        "Environment source label: Manual production source",
        "Metadata context: display only; show does not enforce run safety or read or resolve environment/source values.",
        "Command definitions:",
        "Variables: 1",
        "Variable names: none shown",
        "Sensitive variables: 1",
        "Variables requiring prompt: 1",
        "Variables not needing prompt: 0",
        "Variable defaults: 1 provided, 0 empty string, 0 not provided",
        "Variable details:",
        "- [omitted]: type text; sensitivity sensitive; prompt prompt-needed; default provided",
        "Options: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
    [
      "SHOULD_NOT_PRINT_DESCRIPTION",
      "SHOULD_NOT_PRINT_TAG_DESCRIPTION",
      "SHOULD_NOT_PRINT_LIBRARY_TAG_DESCRIPTION",
      "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
      "SHOULD_NOT_PRINT_LIBRARY_ENVIRONMENT_VALUE",
      "SHOULD_NOT_PRINT_ENV_FILE_CONTENTS",
      "SHOULD_NOT_PRINT_LIBRARY_ENV_FILE_CONTENTS",
      "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
      "SHOULD_NOT_PRINT_LIBRARY_RAW_SOURCE_VALUE",
      "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
      "SHOULD_NOT_PRINT_SECRET_LABEL",
      "SHOULD_NOT_PRINT_PROMPT_LABEL",
      "SHOULD_NOT_PRINT_SECRET_REFERENCE",
      "SHOULD_NOT_PRINT_UNRELATED_TITLE",
      "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
      "SHOULD_NOT_PRINT_WORKSPACE_PATH",
      "SECRET_TOKEN",
      "storageVersion",
      "sensitiveDataPolicy",
      "{",
      "}",
    ].forEach((sensitiveOutput) => {
      expect(outputText).not.toContain(sensitiveOutput);
    });
  });

  it("prints selected command safe workspace metadata detail", async () => {
    const storagePath = nextStorageFilePath("workspace-detail");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              workspace: { workspaceId: "workspace:api" },
            }),
          ],
          workspaces: [
            defineWorkspace({
              id: "workspace:api",
              name: "API",
              context: "/home/me/SHOULD_NOT_PRINT_WORKSPACE_PATH",
            }),
          ],
          tags: [defineTag({ id: "tag:deploy", label: "Deploy" })],
          environments: [defineBaselineEnvironment("production")],
          environmentSources: [
            defineEnvironmentSource({
              id: "source:manual-production",
              kind: "user-provided",
              label: "Manual production source",
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toContain("Workspace ID: workspace:api");
    expect(result.stdout).toContain("Workspace name: API");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_WORKSPACE_PATH");
  });

  it("prints selected command safe tag metadata detail", async () => {
    const storagePath = nextStorageFilePath("tag-detail");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              tags: [
                defineTag({ id: "tag:deploy", label: "Deploy" }),
                defineTag({ id: "tag:api", label: "API" }),
              ],
            }),
            defineCommand({
              id: "command:test",
              title: "SHOULD_NOT_PRINT_UNRELATED_TITLE",
              commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
              tags: [defineTag({ id: "tag:test", label: "Test" })],
            }),
          ],
          tags: [
            defineTag({ id: "tag:deploy", label: "Deploy" }),
            defineTag({ id: "tag:api", label: "API" }),
            defineTag({ id: "tag:test", label: "Test" }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toContain("Tag IDs: tag:deploy, tag:api");
    expect(result.stdout).toContain("Tag labels: Deploy, API");
    expect(outputText).not.toContain("tag:test");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TITLE");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TEMPLATE");
  });

  it("prints selected command safe environment metadata detail", async () => {
    const storagePath = nextStorageFilePath("environment-detail");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              environment: {
                ...defineBaselineEnvironment("production"),
                description: "SHOULD_NOT_PRINT_RAW_ENVIRONMENT_VALUE",
              },
            }),
          ],
          environments: [defineBaselineEnvironment("production")],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toContain("Environment ID: environment:production");
    expect(result.stdout).toContain("Environment name: production");
    expect(result.stdout).toContain("Environment kind: baseline");
    expect(result.stdout).toContain("Production-like: yes (advisory only)");
    expect(result.stdout).toContain(
      "Metadata context: display only; show does not enforce run safety or read or resolve environment/source values.",
    );
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_RAW_ENVIRONMENT_VALUE");
  });

  it("prints selected command safe environment-source metadata detail", async () => {
    const storagePath = nextStorageFilePath("environment-source-detail");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              environmentSource: {
                ...defineEnvironmentSource({
                  id: "source:manual-production",
                  kind: "user-provided",
                  label: "Manual production source",
                  description:
                    "SHOULD_NOT_PRINT_ENV_FILE_CONTENTS /home/me/.env",
                }),
                rawValue: "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
              } as ReturnType<typeof defineEnvironmentSource>,
            }),
          ],
          environmentSources: [
            defineEnvironmentSource({
              id: "source:manual-production",
              kind: "user-provided",
              label: "Library production source",
              description: "SHOULD_NOT_PRINT_LIBRARY_ENV_FILE_CONTENTS",
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toContain(
      "Environment source ID: source:manual-production",
    );
    expect(result.stdout).toContain(
      "Environment source kind: user-provided",
    );
    expect(result.stdout).toContain(
      "Environment source label: Manual production source",
    );
    expect(result.stdout).toContain(
      "Metadata context: display only; show does not enforce run safety or read or resolve environment/source values.",
    );
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_ENV_FILE_CONTENTS");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_RAW_SOURCE_VALUE");
  });

  it("handles commands without metadata deterministically", async () => {
    const storagePath = nextStorageFilePath("no-metadata");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:deploy"]);

    expect(result).toEqual({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      stdout: [
        "Command ID: command:deploy",
        "Title: Deploy",
        "Command template:",
        "pnpm deploy",
        "Metadata: none",
        "Command definitions:",
        "Variables: 0",
        "Options: 0",
      ],
      stderr: [],
      exitCode: 0,
    });
  });

  it("prints no variable or option metadata counts for commands without guided definitions", async () => {
    const storagePath = nextStorageFilePath("no-definitions");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:test",
              title: "Run tests",
              commandTemplate: "pnpm test",
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:test"]);

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Command definitions:",
        "Variables: 0",
        "Options: 0",
      ]),
    );
  });

  it("prints safe command-local variable metadata without raw default values", async () => {
    const storagePath = nextStorageFilePath("variable-definitions");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "deploy --from saved-template",
              variables: [
                defineVariable({
                  name: "target",
                  defaultValue: literalVariableDefault(
                    "SHOULD_NOT_PRINT_DEFAULT_VALUE",
                  ),
                  prompt: variablePromptNotNeeded,
                }),
                defineVariable({
                  name: "message",
                  defaultValue: literalVariableDefault(""),
                  prompt: variablePromptNotNeeded,
                }),
                defineVariable({
                  name: "saved_value",
                  sensitivity: sensitiveVariableMarker(),
                  defaultValue: secretReferenceVariableDefault({
                    secretId: "secret:fixture",
                    alias: "Private fixture",
                  }),
                }),
                defineVariable({
                  name: "API_TOKEN",
                  sensitivity: sensitiveVariableMarker({
                    label: "SHOULD_NOT_PRINT_SECRET_LABEL",
                  }),
                  prompt: variablePromptNeeded({
                    label: "SHOULD_NOT_PRINT_PROMPT_LABEL",
                  }),
                }),
              ],
              sensitivity: {
                sensitiveVariableNames: ["saved_value", "API_TOKEN"],
              },
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Variables: 4",
        "Variable names: target, message",
        "Sensitive variables: 2",
        "Variables requiring prompt: 1",
        "Variables not needing prompt: 3",
        "Variable defaults: 3 provided, 1 empty string, 1 not provided",
        "- [omitted]: type text; sensitivity sensitive; prompt not-needed; default provided",
        "- target: type text; sensitivity not-sensitive; prompt not-needed; default provided",
        "- message: type text; sensitivity not-sensitive; prompt not-needed; default empty string",
        "- [omitted]: type text; sensitivity sensitive; prompt prompt-needed; default not provided",
      ]),
    );
    [
      "SHOULD_NOT_PRINT_DEFAULT_VALUE",
      "secret:fixture",
      "Private fixture",
      "saved_value",
      "SHOULD_NOT_PRINT_SECRET_LABEL",
      "SHOULD_NOT_PRINT_PROMPT_LABEL",
      "API_TOKEN",
      "sensitiveVariableNames",
      "{",
      "}",
    ].forEach((forbiddenOutput) => {
      expect(outputText).not.toContain(forbiddenOutput);
    });
  });

  it("prints boolean and choice option metadata without rendering payload values", async () => {
    const storagePath = nextStorageFilePath("option-definitions");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:test",
              title: "Run tests",
              commandTemplate: "pnpm test",
              options: [
                defineBooleanOption({
                  id: "dry_run",
                  defaultValue: booleanOptionDefault(false),
                  prompt: optionPromptNotNeeded,
                }),
                defineChoiceOption({
                  id: "test_scope",
                  choices: [
                    defineOptionChoice({ id: "unit" }),
                    defineOptionChoice({ id: "integration" }),
                  ],
                  defaultValue: choiceOptionDefault("integration"),
                  prompt: optionPromptNeeded({ label: "SHOULD_NOT_PRINT_LABEL" }),
                }),
              ],
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:test"]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Options: 2",
        "Option IDs: dry_run, test_scope",
        "Boolean options: 1",
        "Choice options: 1",
        "Options requiring prompt: 1",
        "Options not needing prompt: 1",
        "Option defaults: 2 provided, 0 not provided, 1 false boolean",
        "- dry_run: type boolean; prompt not-needed; default false",
        "- test_scope: type choice; prompt prompt-needed; default provided; choices 2",
      ]),
    );
    expect(outputText).not.toContain("integration");
    expect(outputText).not.toContain("unit");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_LABEL");
    expect(outputText).not.toContain("choices:");
    expect(outputText).not.toContain("{");
    expect(outputText).not.toContain("}");
  });

  it("omits sensitive-looking variable names and option ids from shown id lists", async () => {
    const storagePath = nextStorageFilePath("sensitive-looking-identifiers");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:secretish",
              title: "Secretish",
              commandTemplate: "echo ready",
              variables: [
                defineVariable({
                  name: "api_key",
                  defaultValue: literalVariableDefault(
                    "SHOULD_NOT_PRINT_API_KEY_DEFAULT",
                  ),
                  prompt: variablePromptNotNeeded,
                }),
              ],
              options: [
                defineBooleanOption({
                  id: "private_mode",
                  defaultValue: booleanOptionDefault(true),
                  prompt: optionPromptNotNeeded,
                }),
              ],
            }),
          ],
        }),
      }),
    });

    const result = await runCli(["show", storagePath, "command:secretish"]);
    const outputText = result.stdout.join("\n");

    expect(result).toMatchObject({
      success: true,
      commandName: "show",
      issueCode: "cli.show.ok",
      exitCode: 0,
    });
    expect(result.stdout).toEqual(
      expect.arrayContaining([
        "Variable names: none shown",
        "- [omitted]: type text; sensitivity not-sensitive; prompt not-needed; default provided",
        "Option IDs: none shown",
        "- [omitted]: type boolean; prompt not-needed; default true",
      ]),
    );
    expect(outputText).not.toContain("api_key");
    expect(outputText).not.toContain("private_mode");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_API_KEY_DEFAULT");
  });

  it("fails safely when selected command metadata references missing targets", async () => {
    const cases: readonly {
      readonly label: string;
      readonly expectedIssue: string;
      readonly snapshot: () => CommandLibraryStorageSnapshot;
      readonly forbiddenOutput: readonly string[];
    }[] = [
      {
        label: "missing-workspace",
        expectedIssue: "metadata_reference.workspace.missing",
        snapshot: () =>
          snapshotWithSelectedCommand(
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              workspace: { workspaceId: "workspace:missing" },
            }),
          ),
        forbiddenOutput: [
          "workspace:missing",
          "Workspace ID:",
          "Workspace name:",
        ],
      },
      {
        label: "missing-tag",
        expectedIssue: "metadata_reference.tag.missing",
        snapshot: () =>
          snapshotWithSelectedCommand(
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              tags: [
                defineTag({
                  id: "tag:missing",
                  label: "Missing tag target",
                }),
              ],
            }),
          ),
        forbiddenOutput: [
          "tag:missing",
          "Missing tag target",
          "Tag IDs:",
          "Tag labels:",
        ],
      },
      {
        label: "missing-environment",
        expectedIssue: "metadata_reference.environment.missing",
        snapshot: () =>
          snapshotWithSelectedCommand(
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              environment: defineBaselineEnvironment("production"),
            }),
          ),
        forbiddenOutput: [
          "environment:production",
          "production",
          "Environment ID:",
          "Environment name:",
        ],
      },
      {
        label: "missing-environment-source",
        expectedIssue: "metadata_reference.environment_source.missing",
        snapshot: () =>
          snapshotWithSelectedCommand(
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              environmentSource: defineEnvironmentSource({
                id: "source:missing",
                kind: "user-provided",
                label: "Missing source target",
                description: "SHOULD_NOT_PRINT_ENV_FILE_CONTENTS",
              }),
            }),
          ),
        forbiddenOutput: [
          "source:missing",
          "Missing source target",
          "SHOULD_NOT_PRINT_ENV_FILE_CONTENTS",
          "Environment source ID:",
          "Environment source label:",
        ],
      },
    ];

    for (const { label, expectedIssue, snapshot, forbiddenOutput } of cases) {
      const storagePath = nextStorageFilePath(label);
      await saveCliCommandLibrary({ storagePath, snapshot: snapshot() });
      const beforeShow = await readFile(storagePath, "utf8");

      const result = await runCli(["show", storagePath, "command:deploy"]);
      const afterShow = await readFile(storagePath, "utf8");
      const outputText = [...result.stdout, ...result.stderr].join("\n");

      expect(result).toEqual({
        success: false,
        commandName: "show",
        issueCode: "cli.show.metadata.invalid",
        stdout: [],
        stderr: [
          "Command metadata references could not be resolved safely.",
          `Validation issue: ${expectedIssue}`,
        ],
        exitCode: 1,
        unknownArguments: [],
      });
      [
        ...forbiddenOutput,
        "pnpm deploy",
        "SHOULD_NOT_PRINT_UNRELATED_TITLE",
        "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
        "storageVersion",
        "sensitiveDataPolicy",
        "{",
        "}",
      ].forEach((forbidden) => {
        expect(outputText).not.toContain(forbidden);
      });
      expect(afterShow).toBe(beforeShow);
    }
  });

  it("keeps list and search metadata filters out of scope while summaries are available", async () => {
    const storagePath = nextStorageFilePath("list-search-out-of-scope");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:deploy",
              title: "Deploy",
              commandTemplate: "pnpm deploy",
              workspace: { workspaceId: "workspace:api" },
              tags: [defineTag({ id: "tag:deploy", label: "Deploy" })],
              environment: defineBaselineEnvironment("production"),
              environmentSource: defineEnvironmentSource({
                id: "source:manual-production",
                kind: "user-provided",
                label: "Manual production source",
              }),
            }),
          ],
          workspaces: [
            defineWorkspace({
              id: "workspace:api",
              name: "API",
              context: "/home/me/SHOULD_NOT_PRINT_WORKSPACE_PATH",
            }),
          ],
          tags: [defineTag({ id: "tag:deploy", label: "Deploy" })],
          environments: [defineBaselineEnvironment("production")],
          environmentSources: [
            defineEnvironmentSource({
              id: "source:manual-production",
              kind: "user-provided",
              label: "Manual production source",
            }),
          ],
        }),
      }),
    });

    const listResult = await runCli(["list", storagePath]);
    const searchResult = await runCli(["search", storagePath, "deploy"]);
    const listFilterResult = await runCli(["list", storagePath, "workspace"]);
    const searchFilterResult = await runCli([
      "search",
      storagePath,
      "deploy",
      "workspace:api",
    ]);
    const outputText = [
      ...listResult.stdout,
      ...searchResult.stdout,
    ].join("\n");

    expect(listResult).toEqual({
      success: true,
      commandName: "list",
      issueCode: "cli.list.ok",
      stdout: [
        "Command count: 1",
        "- command:deploy - Deploy",
        "  Workspace: workspace:api (API)",
        "  Tags: tag:deploy (Deploy)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
        "  Environment source: source:manual-production (user-provided, Manual production source)",
      ],
      stderr: [],
      exitCode: 0,
    });
    expect(searchResult).toEqual({
      success: true,
      commandName: "search",
      issueCode: "cli.search.ok",
      stdout: [
        "Match count: 1",
        "- command:deploy - Deploy",
        "  Workspace: workspace:api (API)",
        "  Tags: tag:deploy (Deploy)",
        "  Environment: environment:production (production, baseline, production-like advisory)",
        "  Environment source: source:manual-production (user-provided, Manual production source)",
      ],
      stderr: [],
      exitCode: 0,
    });
    [
      "SHOULD_NOT_PRINT_WORKSPACE_PATH",
    ].forEach((metadataOutput) => {
      expect(outputText).not.toContain(metadataOutput);
    });
    expect(listFilterResult).toMatchObject({
      success: false,
      commandName: "list",
      issueCode: "cli.argument.unexpected",
      exitCode: 1,
    });
    expect(searchFilterResult).toMatchObject({
      success: false,
      commandName: "search",
      issueCode: "cli.argument.unexpected",
      exitCode: 1,
    });
  });

  it("keeps add and edit metadata collection out of scope", async () => {
    const storagePath = nextStorageFilePath("add-edit-out-of-scope");
    await initializeCliCommandLibrary({ storagePath });
    await runCli([
      "add",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
    ]);
    const beforeOutOfScopeAttempts = await readFile(storagePath, "utf8");

    const addResult = await runCli([
      "add",
      storagePath,
      "command:new",
      "New",
      "echo new",
      "workspace:api",
    ]);
    const editResult = await runCli([
      "edit",
      storagePath,
      "command:deploy",
      "Deploy",
      "pnpm deploy",
      "workspace:api",
    ]);
    const afterOutOfScopeAttempts = await readFile(storagePath, "utf8");

    expect(addResult).toMatchObject({
      success: false,
      commandName: "add",
      issueCode: "cli.argument.unexpected",
      exitCode: 1,
    });
    expect(editResult).toMatchObject({
      success: false,
      commandName: "edit",
      issueCode: "cli.argument.unexpected",
      exitCode: 1,
    });
    expect(afterOutOfScopeAttempts).toBe(beforeOutOfScopeAttempts);
  });

  it("fails when required show inputs are missing without mutating storage", async () => {
    const storagePath = nextStorageFilePath("missing-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["show"],
        issueCode: "cli.show.storage-path.required",
        stderr: [
          "Show requires explicit storage path and command id.",
          SHOW_USAGE_OUTPUT,
        ],
      },
      {
        argv: ["show", storagePath],
        issueCode: "cli.show.command-id.required",
        stderr: ["Show requires an explicit command id.", SHOW_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "show",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("fails when show receives blank or whitespace storage path or command id", async () => {
    const storagePath = nextStorageFilePath("blank-input");
    await initializeCliCommandLibrary({ storagePath });

    const cases = [
      {
        argv: ["show", "   ", "command:deploy"],
        issueCode: "cli.show.storage-path.blank",
        stderr: ["Show storage path must not be blank.", SHOW_USAGE_OUTPUT],
      },
      {
        argv: ["show", storagePath, ""],
        issueCode: "cli.show.command-id.blank",
        stderr: ["Show command id must not be blank.", SHOW_USAGE_OUTPUT],
      },
      {
        argv: ["show", storagePath, "   "],
        issueCode: "cli.show.command-id.blank",
        stderr: ["Show command id must not be blank.", SHOW_USAGE_OUTPUT],
      },
    ] as const;

    for (const { argv, issueCode, stderr } of cases) {
      const beforeFailure = await readFile(storagePath, "utf8");
      const result = await runCli(argv);
      const afterFailure = await readFile(storagePath, "utf8");

      expect(result).toEqual({
        success: false,
        commandName: "show",
        issueCode,
        stdout: [],
        stderr,
        exitCode: 1,
        unknownArguments: [],
      });
      expect(afterFailure).toBe(beforeFailure);
    }
  });

  it("rejects flag-like show storage path arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-value");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_VALUE_PATH");

    const result = await runCli([
      "show",
      "--storage-path",
      storagePath,
      "command:deploy",
    ]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for show: --storage-path. Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--storage-path", storagePath, "command:deploy"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_VALUE_PATH",
    );
  });

  it("rejects flag-like show command id arguments before loading storage", async () => {
    const storagePath = nextStorageFilePath("flag-command-id");
    await writeText(storagePath, "SHOULD_NOT_LOAD_FLAG_COMMAND_ID_PATH");

    const result = await runCli(["show", storagePath, "--command-id"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.argument.unknown",
      stdout: [],
      stderr: [
        "Flags are not supported for show command id: --command-id. Use `cmdry show <storage-path> <command-id>`.",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["--command-id"],
    });
    expect(result.stderr.join("\n")).not.toContain(
      "SHOULD_NOT_LOAD_FLAG_COMMAND_ID_PATH",
    );
  });

  it("rejects extra show arguments without printing the extra content", async () => {
    const storagePath = nextStorageFilePath("extra-argument");
    await initializeCliCommandLibrary({ storagePath });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli([
      "show",
      storagePath,
      "command:deploy",
      "SHOULD_NOT_PRINT_EXTRA_ARGUMENT",
    ]);
    const afterFailure = await readFile(storagePath, "utf8");

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.argument.unexpected",
      stdout: [],
      stderr: [
        "Unexpected extra argument for show.",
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

  it("fails when the storage file is missing and suggests init first", async () => {
    const storagePath = nextStorageFilePath("missing-file");
    const result = await runCli(["show", storagePath, "command:deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.storage.not-initialized",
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

    const result = await runCli(["show", storagePath, "command:deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.storage.invalid",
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

  it("fails safely for unsupported stored metadata association shapes", async () => {
    const storagePath = nextStorageFilePath("invalid-metadata-shape");
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: defineCommandLibrary({
        id: "library:team",
        name: "Team command library",
        commands: [
          defineCommand({
            id: "command:deploy",
            title: "Deploy",
            commandTemplate: "pnpm deploy",
            workspace: { workspaceId: "workspace:api" },
          }),
        ],
      }),
    });
    const invalidSnapshot = {
      ...snapshot,
      library: {
        ...snapshot.library,
        commands: [
          {
            ...snapshot.library.commands[0],
            workspace: {
              workspaceId: ["workspace:api"],
              rawValue: "SHOULD_NOT_PRINT_INVALID_METADATA_VALUE",
            },
          },
        ],
      },
    };
    await writeJson(storagePath, invalidSnapshot);

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const outputText = [...result.stdout, ...result.stderr].join("\n");

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.storage.invalid",
      stdout: [],
      stderr: [
        "Storage file is not a valid initialized Commandary library.",
        "Storage error: storage.snapshot.invalid",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_INVALID_METADATA_VALUE");
    expect(outputText).not.toContain("workspace:api");
    expect(outputText).not.toContain("{");
    expect(outputText).not.toContain("}");
  });

  it("fails when the storage file has an unsupported storage version", async () => {
    const storagePath = nextStorageFilePath("future-version");
    await writeJson(storagePath, {
      ...createEmptyCliCommandLibrarySnapshot(),
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION + 1,
    });

    const result = await runCli(["show", storagePath, "command:deploy"]);

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.storage.migration-required",
      stdout: [],
      stderr: [
        "Storage file uses an unsupported Commandary storage version.",
        "Storage error: storage.migration.required",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
  });

  it("fails when command id does not exist without printing unrelated command details", async () => {
    const storagePath = nextStorageFilePath("unknown-command");
    await saveCliCommandLibrary({
      storagePath,
      snapshot: defineCommandLibraryStorageSnapshot({
        library: defineCommandLibrary({
          id: "library:team",
          name: "Team command library",
          commands: [
            defineCommand({
              id: "command:test",
              title: "SHOULD_NOT_PRINT_UNRELATED_TITLE",
              commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
            }),
          ],
        }),
      }),
    });
    const beforeFailure = await readFile(storagePath, "utf8");

    const result = await runCli(["show", storagePath, "command:deploy"]);
    const afterFailure = await readFile(storagePath, "utf8");
    const outputText = [...result.stdout, ...result.stderr].join("\n");

    expect(result).toEqual({
      success: false,
      commandName: "show",
      issueCode: "cli.show.command.not-found",
      stdout: [],
      stderr: [
        "Command ID was not found in the command library.",
        "Show requires an explicit command id from the selected library.",
      ],
      exitCode: 1,
      unknownArguments: [],
    });
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TITLE");
    expect(outputText).not.toContain("SHOULD_NOT_PRINT_UNRELATED_TEMPLATE");
    expect(outputText).not.toContain("commandTemplate");
    expect(afterFailure).toBe(beforeFailure);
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
      const result = await runCli(["show"]);
      const environmentSnapshot = await readStoredSnapshot(
        environmentStoragePath,
      );

      expect(result).toMatchObject({
        success: false,
        commandName: "show",
        issueCode: "cli.show.storage-path.required",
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

  it("keeps deferred product commands unknown after show is added", async () => {
    const deferredCommands = [
      "copy",
      "run",
      "import",
      "export",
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

  it("does not add runtime execution, clipboard, env discovery, or source readers to show", async () => {
    const showSource = await readFile(
      new URL("../src/commands/show.ts", import.meta.url),
      "utf8",
    );

    [
      "node:child_process",
      "child_process",
      "clipboard",
      "process.env",
      "dotenv",
      "readFile",
      "keychain",
      "vault",
      "fetch(",
      "node:http",
      "node:https",
      "http://",
      "https://",
    ].forEach((forbiddenRuntimeCode) => {
      expect(showSource).not.toContain(forbiddenRuntimeCode);
    });
  });

  it("documents show in help without advertising deferred product commands", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain("  cmdry show <storage-path> <command-id>");
    expect(helpText).toContain(
      "  commandary show <storage-path> <command-id>",
    );
    expect(helpText).toContain(
      "  show       Show one command's id, title, and command template.",
    );
    expect(helpText).toContain("  search     Search command id and title");

    [
      "copy",
      "run",
      "import",
      "export",
      "secret",
    ].forEach((command) => {
      expect(helpText).not.toMatch(new RegExp(`^\\s+${command}\\s`, "m"));
    });
  });

  it("preserves existing help, version, init, inspect, add, and list behavior", async () => {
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
      stdout: [VERSION_OUTPUT],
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
  });
});

function nextStorageFilePath(label: string): string {
  testCounter += 1;
  return join(testRoot, `${label}-${testCounter}`, "library.json");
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

function snapshotWithSelectedCommand(
  selectedCommand: ReturnType<typeof defineCommand>,
): CommandLibraryStorageSnapshot {
  return defineCommandLibraryStorageSnapshot({
    library: defineCommandLibrary({
      id: "library:team",
      name: "Team command library",
      commands: [
        selectedCommand,
        defineCommand({
          id: "command:test",
          title: "SHOULD_NOT_PRINT_UNRELATED_TITLE",
          commandTemplate: "SHOULD_NOT_PRINT_UNRELATED_TEMPLATE",
        }),
      ],
    }),
  });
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
