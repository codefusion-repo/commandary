import { describe, expect, it } from "vitest";

import {
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCustomEnvironment,
  defineEnvironmentSource,
  defineTag,
  defineVariable,
  defineWorkspace,
  filterCommandMetadataSummaries,
  filterCommandsByMetadata,
  literalVariableDefault,
  matchesCommandMetadataFilter,
  normalizeMetadataId,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandMetadataFilterIssueCode,
  CommandMetadataFilterResult,
  CommandMetadataSummary,
  NormalizedCommandMetadataFilter,
} from "@commandary/core";

describe("command metadata filtering", () => {
  it("filters workspace associations by normalized workspace id and preserves stored command order", () => {
    const result = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "workspace",
        workspaceId: " Workspace:API ",
      },
    });

    expectValid(result);
    expect(result.filter).toEqual({
      kind: "workspace",
      workspaceId: "workspace:api",
      metadataId: "workspace:api",
    });
    expect(commandIds(result.commandSummaries)).toEqual([
      "command:deploy",
      "command:test",
    ]);
    expect(result.matchCount).toBe(2);
    expect(result.queryApplied).toBe(false);
    expectSafeResultText(result);
  });

  it("fails workspace filtering safely when the id is invalid or metadata is missing", () => {
    const invalid = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "workspace",
        workspaceId: "tag:api",
      },
    });
    const missing = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "workspace",
        workspaceId: "workspace:missing",
      },
    });

    expectIssueCodes(invalid, ["command_metadata_filter.workspace_id.invalid"]);
    expect(invalid.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.prefix.invalid",
        path: "$.filter.workspaceId",
      }),
    );
    expectIssueCodes(missing, ["command_metadata_filter.workspace.missing"]);
    expect(missing.issues[0]).toEqual(
      expect.objectContaining({
        metadataId: "workspace:missing",
      }),
    );
    assertIssuesDoNotEchoDangerousInput(invalid);
    assertIssuesDoNotEchoDangerousInput(missing);
  });

  it("filters tags by normalized tag id and preserves stored command order", () => {
    const result = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "tag",
        tagId: " Tag:Deploy ",
      },
    });

    expectValid(result);
    expect(result.filter).toEqual({
      kind: "tag",
      tagId: "tag:deploy",
      metadataId: "tag:deploy",
    });
    expect(commandIds(result.commandSummaries)).toEqual([
      "command:deploy",
      "command:qa",
      "command:release-check",
    ]);
    expect(result.commandSummaries[0]?.tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "tag:deploy",
          label: "Deploy",
        }),
      ]),
    );
    expectSafeResultText(result);
  });

  it("fails tag filtering safely when the id is invalid or metadata is missing", () => {
    const invalid = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "tag",
        tagId: "workspace:not-a-tag",
      },
    });
    const missing = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "tag",
        tagId: "tag:missing",
      },
    });

    expectIssueCodes(invalid, ["command_metadata_filter.tag_id.invalid"]);
    expect(invalid.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.prefix.invalid",
        path: "$.filter.tagId",
      }),
    );
    expectIssueCodes(missing, ["command_metadata_filter.tag.missing"]);
    expect(missing.issues[0]).toEqual(
      expect.objectContaining({
        metadataId: "tag:missing",
      }),
    );
    assertIssuesDoNotEchoDangerousInput(invalid);
    assertIssuesDoNotEchoDangerousInput(missing);
  });

  it("filters baseline and custom environments by canonical normalized environment id", () => {
    const baseline = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "environment",
        environmentId: " Production ",
      },
    });
    const custom = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "environment",
        environmentId: " Environment:QA-Review ",
      },
    });

    expectValid(baseline);
    expectValid(custom);
    expect(baseline.filter).toEqual({
      kind: "environment",
      environmentId: "environment:production",
      metadataId: "environment:production",
    });
    expect(commandIds(baseline.commandSummaries)).toEqual([
      "command:deploy",
      "command:release-check",
    ]);
    expect(commandIds(custom.commandSummaries)).toEqual(["command:qa"]);
    expect(custom.commandSummaries[0]?.environment).toEqual(
      expect.objectContaining({
        id: "environment:qa-review",
        kind: "custom",
        name: "QA Review",
      }),
    );
    expectSafeResultText(baseline);
    expectSafeResultText(custom);
  });

  it("fails environment filtering safely when the id is invalid or metadata is missing", () => {
    const invalid = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "environment",
        environmentId: "environment:bad/path",
      },
    });
    const missing = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "environment",
        environmentId: "environment:missing",
      },
    });

    expectIssueCodes(invalid, ["command_metadata_filter.environment_id.invalid"]);
    expect(invalid.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.input.path_separator",
        path: "$.filter.environmentId",
      }),
    );
    expectIssueCodes(missing, ["command_metadata_filter.environment.missing"]);
    expect(missing.issues[0]).toEqual(
      expect.objectContaining({
        metadataId: "environment:missing",
      }),
    );
  });

  it("returns valid empty result sets when no commands match existing metadata", () => {
    const result = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "workspace",
        workspaceId: "workspace:empty",
      },
    });

    expectValid(result);
    expect(result.commandSummaries).toEqual([]);
    expect(result.matchCount).toBe(0);
  });

  it("handles missing and invalid embedded command metadata safely", () => {
    const library = buildFilterLibrary({
      commands: [
        defineCommand({
          id: "command:invalid-workspace",
          title: "Invalid workspace",
          commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE",
          workspace: {
            workspaceId: "workspace:bad/path",
            label: "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
          },
        }),
        defineCommand({
          id: "command:missing-metadata",
          title: "Missing metadata",
          commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE",
        }),
        ...buildFilterLibrary().commands,
      ],
    });

    const result = filterCommandMetadataSummaries({
      library,
      filter: {
        kind: "workspace",
        workspaceId: "workspace:api",
      },
    });

    expect(result.valid).toBe(true);
    expect(commandIds(result.commandSummaries)).toEqual([
      "command:deploy",
      "command:test",
    ]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "command_metadata_filter.command.invalid",
        severity: "warning",
        path: "$.commands[0].workspace",
      }),
    ]);
    expectSafeResultText(result);
  });

  it("supports explicit command and metadata collections without storage input", () => {
    const library = buildFilterLibrary();
    const result = filterCommandsByMetadata({
      commands: library.commands,
      tags: library.tags,
      filter: {
        kind: "tag",
        tagId: "tag:test",
      },
    });

    expectValid(result);
    expect(commandIds(result.commandSummaries)).toEqual(["command:test"]);
  });

  it("supports safe query refinement over approved fields only", () => {
    const library = buildFilterLibrary();
    const commandIdQuery = filterCommandMetadataSummaries({
      library,
      filter: {
        kind: "workspace",
        workspaceId: "workspace:api",
        query: " TEST ",
      },
    });
    const workspaceNameQuery = filterCommandMetadataSummaries({
      library,
      filter: {
        kind: "workspace",
        workspaceId: "workspace:api",
        query: "API Service",
      },
    });
    const tagLabelQuery = filterCommandMetadataSummaries({
      library,
      filter: {
        kind: "tag",
        tagId: "tag:deploy",
        query: "deploy",
      },
    });
    const environmentQuery = filterCommandMetadataSummaries({
      library,
      filter: {
        kind: "environment",
        environmentId: "production",
        query: "baseline",
      },
    });

    expectValid(commandIdQuery);
    expectValid(workspaceNameQuery);
    expectValid(tagLabelQuery);
    expectValid(environmentQuery);
    expect(commandIdQuery.queryApplied).toBe(true);
    expect(commandIdQuery).not.toHaveProperty("query");
    expect(commandIds(commandIdQuery.commandSummaries)).toEqual(["command:test"]);
    expect(commandIds(workspaceNameQuery.commandSummaries)).toEqual([
      "command:deploy",
      "command:test",
    ]);
    expect(commandIds(tagLabelQuery.commandSummaries)).toEqual([
      "command:deploy",
      "command:qa",
      "command:release-check",
    ]);
    expect(commandIds(environmentQuery.commandSummaries)).toEqual([
      "command:deploy",
      "command:release-check",
    ]);
  });

  it("does not query command templates, descriptions, variables, raw values, storage metadata, or environment source values", () => {
    const unsafeQueries = [
      "SHOULD_NOT_MATCH_TEMPLATE",
      "SHOULD_NOT_MATCH_DESCRIPTION",
      "SHOULD_NOT_MATCH_VARIABLE_DEFAULT",
      "SHOULD_NOT_MATCH_ENVIRONMENT_VALUE",
      "SHOULD_NOT_MATCH_SOURCE_VALUE",
      "SHOULD_NOT_MATCH_STORAGE_METADATA",
      "SHOULD_NOT_MATCH_RAW_JSON",
      "SHOULD_NOT_MATCH_SECRET",
      "SHOULD_NOT_MATCH_HIDDEN_PATH",
    ];

    unsafeQueries.forEach((query) => {
      const result = filterCommandMetadataSummaries({
        library: buildFilterLibrary(),
        filter: {
          kind: "workspace",
          workspaceId: "workspace:api",
          query,
        },
      });

      expectValid(result);
      expect(result.commandSummaries).toEqual([]);
      expect(result.matchCount).toBe(0);
      expectSafeResultText(result);
    });
  });

  it("fails safely for unsupported filters, invalid queries, and invalid library shapes", () => {
    const unsupported = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "environment-source",
        sourceId: "source:manual-production",
      },
    });
    const blankQuery = filterCommandMetadataSummaries({
      library: buildFilterLibrary(),
      filter: {
        kind: "workspace",
        workspaceId: "workspace:api",
        query: "   ",
      },
    });
    const invalidLibrary = filterCommandMetadataSummaries({
      library: {
        commands: "SHOULD_NOT_APPEAR",
        workspaces: [],
      },
      filter: {
        kind: "workspace",
        workspaceId: "workspace:api",
      },
    });

    expectIssueCodes(unsupported, ["command_metadata_filter.filter.unsupported"]);
    expectIssueCodes(blankQuery, ["command_metadata_filter.query.invalid"]);
    expectIssueCodes(invalidLibrary, [
      "command_metadata_filter.library.invalid",
      "command_metadata_filter.workspace.missing",
    ]);
    assertIssuesDoNotEchoDangerousInput(unsupported);
    assertIssuesDoNotEchoDangerousInput(blankQuery);
    assertIssuesDoNotEchoDangerousInput(invalidLibrary);
  });

  it("exposes a boolean matcher for already-normalized filters", () => {
    const library = buildFilterLibrary();
    const command = library.commands[1];
    if (command === undefined) {
      throw new Error("Expected test command.");
    }
    const normalized = normalizeMetadataId({
      kind: "workspace",
      id: "workspace:api",
    });
    if (!normalized.valid) {
      throw new Error("Expected test filter id to normalize.");
    }
    const filter: NormalizedCommandMetadataFilter = {
      kind: "workspace",
      workspaceId: normalized.normalizedId,
      metadataId: normalized.normalizedId,
    };

    expect(matchesCommandMetadataFilter(command, filter)).toBe(true);
    expect(matchesCommandMetadataFilter({ workspace: null }, filter)).toBe(false);
  });

  it("does not throw for normal validation failures and does not mutate input", () => {
    const input = {
      library: buildFilterLibrary(),
      filter: {
        kind: "tag",
        tagId: '{"token":"SHOULD_NOT_APPEAR"}',
      },
    };
    const before = JSON.stringify(input);

    expect(() => filterCommandMetadataSummaries(input)).not.toThrow();

    const result = filterCommandMetadataSummaries(input);

    expectIssueCodes(result, ["command_metadata_filter.tag_id.invalid"]);
    expect(JSON.stringify(input)).toBe(before);
    assertIssuesDoNotEchoDangerousInput(result);
  });

  it("keeps filtering helpers adapter-neutral", () => {
    const helperSource = [
      filterCommandMetadataSummaries,
      filterCommandsByMetadata,
      matchesCommandMetadataFilter,
    ]
      .map((helper) => helper.toString())
      .join("\n");

    [
      "apps/cli",
      "packages/storage-node",
      "node:fs",
      "process.env",
      "child_process",
      "clipboard",
      "OpenAPI",
      "apps/desktop",
      "fetch(",
      "keychain",
      "vault",
    ].forEach((forbiddenText) => {
      expect(helperSource).not.toContain(forbiddenText);
    });
  });
});

function buildFilterLibrary(
  overrides: Partial<CommandLibrary> = {},
): CommandLibrary {
  const workspaces = [
    defineWorkspace({
      id: "workspace:data",
      name: "Data Service",
      context: "SHOULD_NOT_MATCH_HIDDEN_PATH",
    }),
    defineWorkspace({
      id: "workspace:api",
      name: "API Service",
      description: "API command metadata.",
      context: "SHOULD_NOT_MATCH_HIDDEN_PATH",
    }),
    defineWorkspace({
      id: "workspace:empty",
      name: "Empty Workspace",
    }),
  ];
  const tags = [
    defineTag({
      id: "tag:deploy",
      label: "Deploy",
      description: "Release commands.",
    }),
    defineTag({ id: "tag:test", label: "Test" }),
    defineTag({ id: "tag:database", label: "Database" }),
  ];
  const environments = [
    defineBaselineEnvironment("production", {
      description: "Production deployment context.",
    }),
    defineBaselineEnvironment("test"),
    defineCustomEnvironment("QA Review", {
      id: "environment:qa-review",
      description: "Review environment.",
    }),
  ];
  const environmentSource = defineEnvironmentSource({
    id: "source:manual-production",
    kind: "user-provided",
    label: "SHOULD_NOT_MATCH_SOURCE_VALUE",
  });

  return defineCommandLibrary({
    id: "library:team",
    name: "SHOULD_NOT_MATCH_LIBRARY_NAME",
    description: "SHOULD_NOT_MATCH_STORAGE_METADATA",
    workspaces,
    tags,
    environments,
    environmentSources: [environmentSource],
    commands: [
      defineCommand({
        id: "command:database",
        title: "SHOULD_NOT_MATCH_TITLE",
        commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE",
        workspace: { workspaceId: "workspace:data" },
        tags: [tags[2] ?? defineTag({ id: "tag:database", label: "Database" })],
      }),
      defineCommand({
        id: "command:deploy",
        title: "Deploy",
        commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE --token SHOULD_NOT_MATCH_SECRET",
        description: "SHOULD_NOT_MATCH_DESCRIPTION",
        workspace: {
          workspaceId: " Workspace:API ",
          label: "SHOULD_NOT_MATCH_HIDDEN_PATH",
        },
        tags: [tags[0] ?? defineTag({ id: "tag:deploy", label: "Deploy" })],
        environment: {
          kind: "baseline",
          name: " Production ",
          rawValue: "SHOULD_NOT_MATCH_ENVIRONMENT_VALUE",
        } as unknown as CommandLibrary["environments"][number],
        environmentSource,
        variables: [
          defineVariable({
            name: "SECRET_TOKEN",
            defaultValue: literalVariableDefault(
              "SHOULD_NOT_MATCH_VARIABLE_DEFAULT",
            ),
            sensitivity: sensitiveVariableMarker({
              label: "SHOULD_NOT_MATCH_SECRET",
            }),
            prompt: variablePromptNeeded({
              label: "SHOULD_NOT_MATCH_SECRET",
            }),
          }),
        ],
        sensitivity: {
          sensitiveVariableNames: ["SECRET_TOKEN"],
          notes: "SHOULD_NOT_MATCH_SECRET",
        },
      }),
      defineCommand({
        id: "command:test",
        title: "Run tests",
        commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE",
        workspace: { workspaceId: "workspace:api" },
        tags: [tags[1] ?? defineTag({ id: "tag:test", label: "Test" })],
        environment: defineBaselineEnvironment("test"),
      }),
      defineCommand({
        id: "command:qa",
        title: "QA deploy",
        commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE",
        tags: [tags[0] ?? defineTag({ id: "tag:deploy", label: "Deploy" })],
        environment: defineCustomEnvironment("QA Review", {
          id: "environment:qa-review",
        }),
      }),
      defineCommand({
        id: "command:release-check",
        title: "Release check",
        commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE",
        tags: [tags[0] ?? defineTag({ id: "tag:deploy", label: "Deploy" })],
        environment: defineBaselineEnvironment("production"),
      }),
      defineCommand({
        id: "command:unscoped",
        title: "Unscoped",
        commandTemplate: "SHOULD_NOT_MATCH_TEMPLATE",
      }),
    ],
    ...overrides,
  });
}

function commandIds(
  commandSummaries: readonly CommandMetadataSummary[],
): readonly string[] {
  return commandSummaries.map((summary) => summary.commandId);
}

function expectValid(result: CommandMetadataFilterResult): void {
  expect(result.valid).toBe(true);
  expect(
    result.issues.filter((issue) => issue.severity === "error"),
  ).toEqual([]);
}

function expectIssueCodes(
  result: CommandMetadataFilterResult,
  codes: readonly CommandMetadataFilterIssueCode[],
): void {
  expect(result.valid).toBe(false);
  expect([...new Set(result.issues.map((issue) => issue.code))]).toEqual(codes);
}

function assertIssuesDoNotEchoDangerousInput(
  result: CommandMetadataFilterResult,
): void {
  result.issues.forEach((issue) => {
    expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
    expect(issue.message).not.toContain("SHOULD_NOT_MATCH");
    expect(issue.message).not.toContain("{");
    expect(JSON.stringify(issue)).not.toContain("SHOULD_NOT_APPEAR");
    expect(JSON.stringify(issue)).not.toContain("SHOULD_NOT_MATCH");
  });
}

function expectSafeResultText(result: CommandMetadataFilterResult): void {
  const resultText = JSON.stringify(result);

  [
    "SHOULD_NOT_MATCH_TEMPLATE",
    "SHOULD_NOT_MATCH_DESCRIPTION",
    "SHOULD_NOT_MATCH_VARIABLE_DEFAULT",
    "SHOULD_NOT_MATCH_ENVIRONMENT_VALUE",
    "SHOULD_NOT_MATCH_SOURCE_VALUE",
    "SHOULD_NOT_MATCH_STORAGE_METADATA",
    "SHOULD_NOT_MATCH_RAW_JSON",
    "SHOULD_NOT_MATCH_SECRET",
    "SHOULD_NOT_MATCH_HIDDEN_PATH",
    "commandTemplate",
    "variables",
    "defaultValue",
    "sensitivity",
    "rawValue",
    "rawValues",
    "localStorage",
    "storageVersion",
    "clipboard",
    "shell",
  ].forEach((unsafeText) => {
    expect(resultText).not.toContain(unsafeText);
  });
}
