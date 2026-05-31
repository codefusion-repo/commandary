import { describe, expect, it } from "vitest";

import {
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCustomEnvironment,
  defineEnvironmentSource,
  defineTag,
  defineWorkspace,
  planCommandMetadataAssociation,
  validateCommandMetadataAssociationPlan,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandMetadataAssociationIssueCode,
  CommandMetadataAssociationPlanResult,
  EnvironmentMetadata,
  EnvironmentSource,
  Tag,
} from "@commandary/core";

describe("command metadata association planning", () => {
  it("plans workspace set and clear without mutating the library", () => {
    const library = buildMetadataLibrary();
    const before = JSON.stringify(library);
    const setResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "workspace.set",
        commandId: " command:deploy ",
        workspaceId: " Workspace:OPS ",
      },
    });
    const clearResult = validateCommandMetadataAssociationPlan({
      library,
      intent: {
        kind: "workspace.clear",
        commandId: "command:deploy",
      },
    });

    expect(setResult).toMatchObject({
      valid: true,
      noOp: false,
      issues: [],
      plan: {
        kind: "workspace.set",
        commandId: "command:deploy",
        targetKind: "workspace",
        normalizedIds: ["workspace:ops"],
        change: {
          targetKind: "workspace",
          before: "workspace:api",
          after: "workspace:ops",
        },
        patch: {
          workspace: {
            workspaceId: "workspace:ops",
            label: "Operations",
          },
        },
      },
    });
    expect(clearResult).toMatchObject({
      valid: true,
      noOp: false,
      issues: [],
      plan: {
        kind: "workspace.clear",
        change: {
          before: "workspace:api",
          after: null,
        },
        patch: {
          workspace: null,
        },
      },
    });
    expect(JSON.stringify(library)).toBe(before);
  });

  it("fails workspace set safely when the workspace is missing", () => {
    const result = planCommandMetadataAssociation({
      library: buildMetadataLibrary(),
      intent: {
        kind: "workspace.set",
        commandId: "command:deploy",
        workspaceId: "workspace:missing",
      },
    });

    expect(result).toMatchObject({
      valid: false,
      noOp: false,
      issues: [
        expect.objectContaining({
          code: "command_metadata_association.workspace.missing",
          commandId: "command:deploy",
          metadataId: "workspace:missing",
          path: "$.intent.workspaceId",
        }),
      ],
    });
  });

  it("plans tag set, add, remove, and clear with normalized ids and stable ordering", () => {
    const library = buildMetadataLibrary();
    const setResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "tags.set",
        commandId: "command:deploy",
        tagIds: [" Tag:Test ", "tag:database"],
      },
    });
    const addResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "tags.add",
        commandId: "command:deploy",
        tagIds: ["tag:test", "tag:database"],
      },
    });
    const firstCommand = library.commands[0];
    if (firstCommand === undefined) {
      throw new Error("Expected test library command.");
    }
    const removeResult = planCommandMetadataAssociation({
      library: {
        ...library,
        commands: [
          defineCommand({
            ...firstCommand,
            tags: [
              defineTag({ id: "tag:deploy", label: "Deploy" }),
              defineTag({ id: "tag:test", label: "Test" }),
              defineTag({ id: "tag:database", label: "Database" }),
            ],
          }),
        ],
      },
      intent: {
        kind: "tags.remove",
        commandId: "command:deploy",
        tagIds: ["tag:test"],
      },
    });
    const clearResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "tags.clear",
        commandId: "command:deploy",
      },
    });

    expect(setResult).toMatchObject({
      valid: true,
      plan: {
        change: {
          before: ["tag:deploy"],
          after: ["tag:test", "tag:database"],
        },
        patch: {
          tags: [
            { id: "tag:test", label: "Test" },
            { id: "tag:database", label: "Database" },
          ],
        },
      },
    });
    expect(addResult).toMatchObject({
      valid: true,
      plan: {
        change: {
          before: ["tag:deploy"],
          after: ["tag:deploy", "tag:test", "tag:database"],
        },
        patch: {
          tags: [
            { id: "tag:deploy", label: "Deploy" },
            { id: "tag:test", label: "Test" },
            { id: "tag:database", label: "Database" },
          ],
        },
      },
    });
    expect(removeResult).toMatchObject({
      valid: true,
      plan: {
        change: {
          before: ["tag:deploy", "tag:test", "tag:database"],
          after: ["tag:deploy", "tag:database"],
        },
      },
    });
    expect(clearResult).toMatchObject({
      valid: true,
      plan: {
        change: {
          before: ["tag:deploy"],
          after: [],
        },
        patch: {
          tags: [],
        },
      },
    });
  });

  it("detects duplicate normalized requested tag ids", () => {
    const result = planCommandMetadataAssociation({
      library: buildMetadataLibrary(),
      intent: {
        kind: "tags.add",
        commandId: "command:deploy",
        tagIds: ["tag:test", " Tag:TEST "],
      },
    });

    expect(result).toMatchObject({
      valid: false,
      issues: [
        expect.objectContaining({
          code: "command_metadata_association.tag.duplicate",
          metadataId: "tag:test",
          path: "$.intent.tagIds[1]",
          relatedPaths: ["$.intent.tagIds[0]", "$.intent.tagIds[1]"],
        }),
      ],
    });
  });

  it("fails tag operations safely when requested tags are missing", () => {
    const result = planCommandMetadataAssociation({
      library: buildMetadataLibrary(),
      intent: {
        kind: "tags.remove",
        commandId: "command:deploy",
        tagIds: ["tag:missing"],
      },
    });

    expect(result).toMatchObject({
      valid: false,
      issues: [
        expect.objectContaining({
          code: "command_metadata_association.tag.missing",
          metadataId: "tag:missing",
        }),
      ],
    });
  });

  it("plans environment set for baseline and custom ids and clear", () => {
    const library = buildMetadataLibrary();
    const baselineResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "environment.set",
        commandId: "command:deploy",
        environmentId: "staging",
      },
    });
    const customResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "environment.set",
        commandId: "command:deploy",
        environmentId: " Environment:QA-Review ",
      },
    });
    const clearResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "environment.clear",
        commandId: "command:deploy",
      },
    });

    expect(baselineResult).toMatchObject({
      valid: true,
      noOp: false,
      plan: {
        normalizedIds: ["environment:staging"],
        patch: {
          environment: {
            kind: "baseline",
            id: "environment:staging",
            name: "staging",
          },
        },
      },
    });
    expect(customResult).toMatchObject({
      valid: true,
      noOp: false,
      plan: {
        normalizedIds: ["environment:qa-review"],
        patch: {
          environment: {
            kind: "custom",
            id: "environment:qa-review",
            name: "QA Review",
          },
        },
      },
    });
    expect(clearResult).toMatchObject({
      valid: true,
      noOp: false,
      plan: {
        change: {
          before: "environment:production",
          after: null,
        },
        patch: {
          environment: null,
        },
      },
    });
  });

  it("fails environment set when the target environment is missing", () => {
    const result = planCommandMetadataAssociation({
      library: buildMetadataLibrary(),
      intent: {
        kind: "environment.set",
        commandId: "command:deploy",
        environmentId: "environment:missing",
      },
    });

    expect(result).toMatchObject({
      valid: false,
      issues: [
        expect.objectContaining({
          code: "command_metadata_association.environment.missing",
          metadataId: "environment:missing",
        }),
      ],
    });
  });

  it("plans environment-source set by source id and clear", () => {
    const library = buildMetadataLibrary();
    const setResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "environment-source.set",
        commandId: "command:deploy",
        sourceId: " Source:Env-File ",
      },
    });
    const clearResult = planCommandMetadataAssociation({
      library,
      intent: {
        kind: "environment-source.clear",
        commandId: "command:deploy",
      },
    });

    expect(setResult).toMatchObject({
      valid: true,
      noOp: false,
      plan: {
        normalizedIds: ["source:env-file"],
        change: {
          before: "source:manual",
          after: "source:env-file",
        },
        patch: {
          environmentSource: {
            id: "source:env-file",
            kind: "environment-file",
            label: "Env file metadata",
          },
        },
      },
    });
    expect(clearResult).toMatchObject({
      valid: true,
      noOp: false,
      plan: {
        change: {
          before: "source:manual",
          after: null,
        },
        patch: {
          environmentSource: null,
        },
      },
    });
  });

  it("fails environment-source set when the source is missing", () => {
    const result = planCommandMetadataAssociation({
      library: buildMetadataLibrary(),
      intent: {
        kind: "environment-source.set",
        commandId: "command:deploy",
        sourceId: "source:missing",
      },
    });

    expect(result).toMatchObject({
      valid: false,
      issues: [
        expect.objectContaining({
          code: "command_metadata_association.environment_source.missing",
          metadataId: "source:missing",
        }),
      ],
    });
  });

  it("fails safely for missing commands, invalid command ids, invalid metadata ids, and unsupported intents", () => {
    const cases: readonly {
      readonly result: CommandMetadataAssociationPlanResult;
      readonly code: CommandMetadataAssociationIssueCode;
      readonly path: string;
    }[] = [
      {
        result: planCommandMetadataAssociation({
          library: buildMetadataLibrary(),
          intent: { kind: "workspace.clear", commandId: "command:missing" },
        }),
        code: "command_metadata_association.command.missing",
        path: "$.intent.commandId",
      },
      {
        result: planCommandMetadataAssociation({
          library: buildMetadataLibrary(),
          intent: { kind: "workspace.clear", commandId: '{"token":"secret"}' },
        }),
        code: "command_metadata_association.command_id.invalid",
        path: "$.intent.commandId",
      },
      {
        result: planCommandMetadataAssociation({
          library: buildMetadataLibrary(),
          intent: {
            kind: "workspace.set",
            commandId: "command:deploy",
            workspaceId: "workspace:api/path",
          },
        }),
        code: "command_metadata_association.workspace_id.invalid",
        path: "$.intent.workspaceId",
      },
      {
        result: planCommandMetadataAssociation({
          library: buildMetadataLibrary(),
          intent: {
            kind: "tags.set",
            commandId: "command:deploy",
            tagIds: ["tag:deploy/path"],
          },
        }),
        code: "command_metadata_association.tag_id.invalid",
        path: "$.intent.tagIds[0]",
      },
      {
        result: planCommandMetadataAssociation({
          library: buildMetadataLibrary(),
          intent: {
            kind: "environment.set",
            commandId: "command:deploy",
            environmentId: "environment:prod/path",
          },
        }),
        code: "command_metadata_association.environment_id.invalid",
        path: "$.intent.environmentId",
      },
      {
        result: planCommandMetadataAssociation({
          library: buildMetadataLibrary(),
          intent: {
            kind: "environment-source.set",
            commandId: "command:deploy",
            sourceId: "source:manual/path",
          },
        }),
        code: "command_metadata_association.environment_source_id.invalid",
        path: "$.intent.sourceId",
      },
      {
        result: planCommandMetadataAssociation({
          library: buildMetadataLibrary(),
          intent: {
            kind: "workspace.rename",
            commandId: "command:deploy",
            commandTemplate: "SHOULD_NOT_APPEAR",
          },
        }),
        code: "command_metadata_association.intent.unsupported",
        path: "$.intent.kind",
      },
    ];

    cases.forEach(({ result, code, path }) => {
      expect(result.valid).toBe(false);
      expect(result.issues).toEqual([
        expect.objectContaining({
          code,
          path,
          severity: "error",
        }),
      ]);
    });
  });

  it("identifies no-op association requests where practical", () => {
    const library = buildMetadataLibrary();
    const firstCommand = library.commands[0];
    if (firstCommand === undefined) {
      throw new Error("Expected test library command.");
    }
    const cases = [
      planCommandMetadataAssociation({
        library,
        intent: {
          kind: "workspace.set",
          commandId: "command:deploy",
          workspaceId: "workspace:api",
        },
      }),
      planCommandMetadataAssociation({
        library,
        intent: {
          kind: "tags.add",
          commandId: "command:deploy",
          tagIds: ["tag:deploy"],
        },
      }),
      planCommandMetadataAssociation({
        library,
        intent: {
          kind: "environment.set",
          commandId: "command:deploy",
          environmentId: "production",
        },
      }),
      planCommandMetadataAssociation({
        library,
        intent: {
          kind: "environment-source.set",
          commandId: "command:deploy",
          sourceId: "source:manual",
        },
      }),
      planCommandMetadataAssociation({
        library: {
          ...library,
          commands: [defineCommand({ ...firstCommand, tags: [] })],
        },
        intent: {
          kind: "tags.clear",
          commandId: "command:deploy",
        },
      }),
    ];

    cases.forEach((result) => {
      expect(result.valid).toBe(true);
      expect(result.noOp).toBe(true);
      expect(result.issues).toEqual([
        expect.objectContaining({
          code: "command_metadata_association.noop",
          severity: "info",
        }),
      ]);
    });
  });

  it("does not throw for normal validation failures", () => {
    expect(() =>
      planCommandMetadataAssociation({
        library: null,
        intent: {
          kind: "workspace.clear",
          commandId: "command:deploy",
        },
      }),
    ).not.toThrow();
    expect(() =>
      planCommandMetadataAssociation({
        library: buildMetadataLibrary(),
        intent: {
          kind: "tags.set",
          commandId: "command:deploy",
          tagIds: null,
        },
      }),
    ).not.toThrow();
  });

  it("keeps issue messages safe and excludes command templates, raw JSON, and sensitive-looking values", () => {
    const result = planCommandMetadataAssociation({
      library: buildMetadataLibrary(),
      intent: {
        kind: "workspace.clear",
        commandId: '{"token":"SHOULD_NOT_APPEAR"}',
        commandTemplate: "pnpm deploy --token SHOULD_NOT_APPEAR",
      },
    });

    expect(result.valid).toBe(false);
    result.issues.forEach((issue) => {
      expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
      expect(issue.message).not.toContain("pnpm deploy");
      expect(issue.message).not.toContain("{");
      expect(issue).not.toHaveProperty("commandId");
    });
  });

  it("keeps association planning adapter-neutral", () => {
    const helperSource = [
      planCommandMetadataAssociation,
      validateCommandMetadataAssociationPlan,
    ]
      .map((helper) => helper.toString())
      .join("\n");

    expect(helperSource).not.toContain("apps/cli");
    expect(helperSource).not.toContain("packages/storage-node");
    expect(helperSource).not.toContain("node:fs");
    expect(helperSource).not.toContain("process.env");
    expect(helperSource).not.toContain("child_process");
    expect(helperSource).not.toContain("clipboard");
    expect(helperSource).not.toContain("OpenAPI");
    expect(helperSource).not.toContain("apps/desktop");
  });
});

function buildMetadataLibrary(): CommandLibrary {
  const workspace = defineWorkspace({ id: "workspace:api", name: "API" });
  const operationsWorkspace = defineWorkspace({
    id: "workspace:ops",
    name: "Operations",
  });
  const deployTag = defineTag({ id: "tag:deploy", label: "Deploy" });
  const testTag = defineTag({ id: "tag:test", label: "Test" });
  const databaseTag = defineTag({ id: "tag:database", label: "Database" });
  const production = defineBaselineEnvironment("production");
  const staging = defineBaselineEnvironment("staging");
  const qa = defineCustomEnvironment("QA Review", {
    id: "environment:qa-review",
  });
  const manualSource = defineEnvironmentSource({
    id: "source:manual",
    kind: "user-provided",
    label: "Manual values",
  });
  const envFileSource = defineEnvironmentSource({
    id: "source:env-file",
    kind: "environment-file",
    label: "Env file metadata",
  });
  const command = defineCommand({
    id: "command:deploy",
    title: "Deploy",
    commandTemplate: "pnpm deploy",
    workspace: { workspaceId: " Workspace:API " },
    tags: [
      {
        id: " Tag:Deploy ",
        label: " Deploy ",
      } satisfies Tag,
    ],
    environment: {
      kind: "baseline",
      name: " Production ",
    } as unknown as EnvironmentMetadata,
    environmentSource: {
      id: " Source:Manual ",
      kind: " USER-PROVIDED ",
      label: "Manual runtime values",
    } as unknown as EnvironmentSource,
  });

  return defineCommandLibrary({
    id: "library:metadata",
    name: "Metadata library",
    commands: [command],
    workspaces: [workspace, operationsWorkspace],
    tags: [deployTag, testTag, databaseTag],
    environments: [production, staging, qa],
    environmentSources: [manualSource, envFileSource],
  });
}
