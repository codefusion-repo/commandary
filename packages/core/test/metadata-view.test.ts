import { describe, expect, it } from "vitest";

import {
  createCommandLibraryMetadataInventorySummary,
  createCommandMetadataDetail,
  createCommandMetadataSummary,
  createEnvironmentMetadataView,
  createEnvironmentSourceMetadataView,
  createTagMetadataView,
  createWorkspaceMetadataView,
} from "@commandary/core";
import type {
  CommandLibraryMetadataInventorySummary,
  CommandMetadataDetail,
  CommandMetadataSummary,
  EnvironmentMetadataView,
  EnvironmentSourceMetadataView,
  InvalidMetadataViewResult,
  MetadataViewIssueCode,
  MetadataViewResult,
  TagMetadataView,
  ValidMetadataViewResult,
  WorkspaceMetadataView,
} from "@commandary/core";

describe("safe metadata summary and detail view models", () => {
  it("creates workspace summary and detail while excluding local workspace context", () => {
    const result = createWorkspaceMetadataView({
      id: " Workspace:API ",
      name: " API Service ",
      description: " Deployment commands. ",
      context: "SHOULD_NOT_PRINT_LOCAL_WORKSPACE_CONTEXT",
    });

    expectValid(result);
    expect(result.view).toEqual({
      summary: {
        id: "workspace:api",
        name: "API Service",
        description: "Deployment commands.",
      },
      detail: {
        id: "workspace:api",
        name: "API Service",
        description: "Deployment commands.",
      },
    });
    expect(JSON.stringify(result.view)).not.toContain(
      "SHOULD_NOT_PRINT_LOCAL_WORKSPACE_CONTEXT",
    );
    expect(result.view.detail).not.toHaveProperty("context");
  });

  it("creates tag summary and detail from normalized safe metadata", () => {
    const result = createTagMetadataView({
      id: " Tag:Deploy ",
      label: " Deploy ",
      description: " Release commands. ",
      rawJson: "SHOULD_NOT_PRINT_RAW_JSON",
    });

    expectValid(result);
    expect(result.view).toEqual({
      summary: {
        id: "tag:deploy",
        label: "Deploy",
        description: "Release commands.",
      },
      detail: {
        id: "tag:deploy",
        label: "Deploy",
        description: "Release commands.",
      },
    });
    expect(JSON.stringify(result.view)).not.toContain(
      "SHOULD_NOT_PRINT_RAW_JSON",
    );
  });

  it("creates environment detail with bounded production-like advisory indicators", () => {
    const result = createEnvironmentMetadataView({
      kind: "custom",
      id: " Environment:Deploy-Prod ",
      name: " Deploy prod ",
      description: " Production deployment metadata. ",
      value: "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
    });

    expectValid(result);
    expect(result.view.summary).toEqual({
      id: "environment:deploy-prod",
      kind: "custom",
      name: "Deploy prod",
      description: "Production deployment metadata.",
      productionLike: true,
    });
    expect(result.view.detail).toEqual({
      ...result.view.summary,
      productionLikeAdvisory: {
        productionLike: true,
        signalCodes: expect.arrayContaining([
          "environment.production_like.id",
          "environment.production_like.name",
        ]),
        signalSources: expect.arrayContaining(["id", "name"]),
        message:
          "Production-like environment metadata is advisory safety context only.",
      },
    });
    expect(result.view.detail.productionLikeAdvisory.message).not.toContain(
      "safe to run",
    );
    expect(JSON.stringify(result.view)).not.toContain(
      "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
    );
  });

  it("creates environment source views with source id and no raw source values", () => {
    const result = createEnvironmentSourceMetadataView({
      id: " Source:Manual-Production ",
      kind: " user-provided ",
      label: " Manual production values ",
      description: " Declared metadata only. ",
      values: { token: "SHOULD_NOT_PRINT_SOURCE_VALUE" },
      rawValues: "SHOULD_NOT_PRINT_RAW_SOURCE_VALUE",
    });

    expectValid(result);
    expect(result.view).toEqual({
      summary: {
        id: "source:manual-production",
        kind: "user-provided",
        label: "Manual production values",
        description: "Declared metadata only.",
      },
      detail: {
        id: "source:manual-production",
        kind: "user-provided",
        label: "Manual production values",
        description: "Declared metadata only.",
      },
    });
    expect(JSON.stringify(result.view)).not.toContain(
      "SHOULD_NOT_PRINT_SOURCE_VALUE",
    );
    expect(JSON.stringify(result.view)).not.toContain("rawValues");
  });

  it("creates command metadata summary without command content or local labels", () => {
    const result = createCommandMetadataSummary(buildCommandMetadataInput());

    expectValid(result);
    expect(result.view).toEqual({
      commandId: "command:deploy",
      workspace: { id: "workspace:api" },
      tags: [
        {
          id: "tag:deploy",
          label: "Deploy",
          description: "Release commands.",
        },
      ],
      environment: {
        id: "environment:production",
        kind: "baseline",
        name: "production",
        productionLike: true,
      },
      environmentSource: {
        id: "source:manual-production",
        kind: "user-provided",
      },
    });

    expectSafeViewText(result.view);
    expect(JSON.stringify(result.view)).not.toContain(
      "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    );
    expect(JSON.stringify(result.view)).not.toContain(
      "Manual production values",
    );
  });

  it("creates command metadata detail without templates, variables, or raw values", () => {
    const result = createCommandMetadataDetail(buildCommandMetadataInput());

    expectValid(result);
    expect(result.view).toMatchObject({
      commandId: "command:deploy",
      workspace: { id: "workspace:api" },
      tags: [
        {
          id: "tag:deploy",
          label: "Deploy",
          description: "Release commands.",
        },
      ],
      environment: {
        id: "environment:production",
        kind: "baseline",
        name: "production",
        productionLike: true,
        productionLikeAdvisory: {
          productionLike: true,
          signalCodes: expect.arrayContaining([
            "environment.production_like.baseline_production",
          ]),
          signalSources: expect.arrayContaining(["kind"]),
          message:
            "Production-like environment metadata is advisory safety context only.",
        },
      },
      environmentSource: {
        id: "source:manual-production",
        kind: "user-provided",
        label: "Manual production values",
        description: "Declared metadata only.",
      },
    });
    expectSafeViewText(result.view);
    expect(JSON.stringify(result.view)).not.toContain(
      "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    );
  });

  it("represents missing command metadata without requiring command content", () => {
    const result = createCommandMetadataDetail({ id: " command:test " });

    expectValid(result);
    expect(result.view).toEqual({
      commandId: "command:test",
      workspace: null,
      tags: [],
      environment: null,
      environmentSource: null,
    });
  });

  it("creates command-library metadata inventory without storage or command content", () => {
    const result = createCommandLibraryMetadataInventorySummary({
      id: "library:team",
      name: "SHOULD_NOT_PRINT_LIBRARY_NAME",
      description: "SHOULD_NOT_PRINT_LIBRARY_DESCRIPTION",
      localStorage: {
        label: "SHOULD_NOT_PRINT_LOCAL_STORAGE",
        path: "SHOULD_NOT_PRINT_STORAGE_PATH",
      },
      importExportBundle: {
        id: "SHOULD_NOT_PRINT_IMPORT_EXPORT_METADATA",
      },
      commands: [buildCommandMetadataInput()],
      workspaces: [
        {
          id: "workspace:api",
          name: "API",
          description: "API commands.",
          context: "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
        },
      ],
      tags: [
        {
          id: "tag:deploy",
          label: "Deploy",
          description: "Release commands.",
        },
      ],
      environments: [
        {
          kind: "baseline",
          name: "production",
        },
      ],
      environmentSources: [
        {
          id: "source:manual-production",
          kind: "user-provided",
          label: "Manual production values",
        },
      ],
      metadata: {
        createdAt: "SHOULD_NOT_PRINT_STORAGE_METADATA",
      },
    });

    expectValid(result);
    expect(result.view).toMatchObject({
      commandCount: 1,
      metadataCounts: {
        workspaces: 1,
        tags: 1,
        environments: 1,
        environmentSources: 1,
      },
      workspaces: [
        {
          id: "workspace:api",
          name: "API",
          description: "API commands.",
        },
      ],
      tags: [
        {
          id: "tag:deploy",
          label: "Deploy",
          description: "Release commands.",
        },
      ],
      environments: [
        {
          id: "environment:production",
          kind: "baseline",
          name: "production",
          productionLike: true,
        },
      ],
      environmentSources: [
        {
          id: "source:manual-production",
          kind: "user-provided",
          label: "Manual production values",
        },
      ],
      commands: [
        expect.objectContaining({
          commandId: "command:deploy",
        }),
      ],
    });

    const viewText = JSON.stringify(result.view);
    expectSafeViewText(result.view);
    [
      "SHOULD_NOT_PRINT_LIBRARY_NAME",
      "SHOULD_NOT_PRINT_LIBRARY_DESCRIPTION",
      "SHOULD_NOT_PRINT_LOCAL_STORAGE",
      "SHOULD_NOT_PRINT_STORAGE_PATH",
      "SHOULD_NOT_PRINT_IMPORT_EXPORT_METADATA",
      "SHOULD_NOT_PRINT_STORAGE_METADATA",
      "SHOULD_NOT_PRINT_WORKSPACE_CONTEXT",
      "localStorage",
      "importExportBundle",
    ].forEach((unsafeText) => {
      expect(viewText).not.toContain(unsafeText);
    });
  });

  it("returns safe stable issues for invalid metadata without throwing", () => {
    const dangerousInput = {
      id: '{"token":"SHOULD_NOT_APPEAR"}',
      workspace: {
        workspaceId: "workspace:bad/path",
        label: '{"label":"SHOULD_NOT_APPEAR"}',
      },
      tags: [
        {
          id: "tag:bad/path",
          label: '{"label":"SHOULD_NOT_APPEAR"}',
        },
      ],
      environment: {
        kind: "custom",
        id: "environment:qa",
        name: '{"name":"SHOULD_NOT_APPEAR"}',
      },
      environmentSource: {
        id: '{"source":"SHOULD_NOT_APPEAR"}',
        kind: "user-provided",
      },
    };

    expect(() => createCommandMetadataSummary(dangerousInput)).not.toThrow();

    const result = createCommandMetadataSummary(dangerousInput);

    expectInvalidCodes(result, ["metadata_view.command.invalid"]);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "metadata_view.command.invalid",
          path: "$.id",
          sourceIssueCode: "command.id.invalid",
        }),
        expect.objectContaining({
          code: "metadata_view.command.invalid",
          path: "$.tags[0].id",
          sourceIssueCode: "tag.id.invalid",
        }),
      ]),
    );
    assertIssuesDoNotEchoDangerousInput(result);
  });

  it("returns safe library inventory issues for invalid collection shapes", () => {
    const result = createCommandLibraryMetadataInventorySummary({
      commands: "SHOULD_NOT_APPEAR",
      workspaces: [
        {
          id: "workspace:bad/path",
          name: '{"name":"SHOULD_NOT_APPEAR"}',
        },
      ],
    });

    expectInvalidCodes(result, ["metadata_view.library.invalid"]);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "$.commands",
          sourceIssueCode: "metadata_view.input.invalid",
        }),
        expect.objectContaining({
          path: "$.workspaces[0].id",
          sourceIssueCode: "workspace.id.invalid",
        }),
      ]),
    );
    assertIssuesDoNotEchoDangerousInput(result);
  });

  it("does not mutate metadata view inputs", () => {
    const input = {
      id: " command:deploy ",
      workspace: { workspaceId: " Workspace:API " },
      tags: [{ id: " Tag:Deploy ", label: " Deploy " }],
      environment: { kind: "baseline", name: " Production " },
      environmentSource: {
        id: " Source:Manual-Production ",
        kind: " user-provided ",
      },
    };
    const before = JSON.stringify(input);

    createCommandMetadataDetail(input);

    expect(JSON.stringify(input)).toBe(before);
  });

  it("keeps metadata view helpers adapter-neutral", () => {
    const helperSource = [
      createWorkspaceMetadataView,
      createTagMetadataView,
      createEnvironmentMetadataView,
      createEnvironmentSourceMetadataView,
      createCommandMetadataSummary,
      createCommandMetadataDetail,
      createCommandLibraryMetadataInventorySummary,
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

function buildCommandMetadataInput(): Record<string, unknown> {
  return {
    id: " command:deploy ",
    title: "SHOULD_NOT_PRINT_TITLE",
    commandTemplate: "SHOULD_NOT_PRINT_TEMPLATE --token SHOULD_NOT_PRINT_TOKEN",
    description: "SHOULD_NOT_PRINT_COMMAND_DESCRIPTION",
    workspace: {
      workspaceId: " Workspace:API ",
      label: "SHOULD_NOT_PRINT_WORKSPACE_LABEL",
    },
    tags: [
      {
        id: " Tag:Deploy ",
        label: " Deploy ",
        description: " Release commands. ",
        rawJson: "SHOULD_NOT_PRINT_TAG_RAW_JSON",
      },
    ],
    environment: {
      kind: "baseline",
      name: " Production ",
      rawValue: "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
    },
    environmentSource: {
      id: " Source:Manual-Production ",
      kind: "user-provided",
      label: " Manual production values ",
      description: " Declared metadata only. ",
      rawValues: { token: "SHOULD_NOT_PRINT_SOURCE_VALUE" },
    },
    variables: [
      {
        name: "SECRET_TOKEN",
        defaultValue: {
          kind: "literal",
          value: "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
        },
      },
    ],
    sensitivity: {
      sensitiveVariableNames: ["SECRET_TOKEN"],
      notes: "SHOULD_NOT_PRINT_SECRET_NOTE",
    },
    safety: {
      notes: "SHOULD_NOT_PRINT_SAFETY_NOTE",
    },
    localStorage: {
      path: "SHOULD_NOT_PRINT_STORAGE_PATH",
    },
    rawJson: '{"token":"SHOULD_NOT_PRINT_RAW_JSON"}',
  };
}

function expectValid<TView>(
  result: MetadataViewResult<TView>,
): asserts result is ValidMetadataViewResult<TView> {
  expect(result.valid).toBe(true);
  expect(result.issues).toEqual([]);
}

function expectInvalidCodes<TView>(
  result: MetadataViewResult<TView>,
  codes: readonly MetadataViewIssueCode[],
): asserts result is InvalidMetadataViewResult {
  expect(result.valid).toBe(false);
  expect([...new Set(result.issues.map((issue) => issue.code))]).toEqual(codes);
}

function assertIssuesDoNotEchoDangerousInput<TView>(
  result: MetadataViewResult<TView>,
): void {
  expect(result.valid).toBe(false);
  result.issues.forEach((issue) => {
    expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
    expect(issue.message).not.toContain("{");
    expect(JSON.stringify(issue)).not.toContain("SHOULD_NOT_APPEAR");
  });
}

function expectSafeViewText(
  view:
    | CommandMetadataSummary
    | CommandMetadataDetail
    | CommandLibraryMetadataInventorySummary
    | WorkspaceMetadataView
    | TagMetadataView
    | EnvironmentMetadataView
    | EnvironmentSourceMetadataView,
): void {
  const viewText = JSON.stringify(view);

  [
    "SHOULD_NOT_PRINT_TITLE",
    "SHOULD_NOT_PRINT_TEMPLATE",
    "SHOULD_NOT_PRINT_TOKEN",
    "SHOULD_NOT_PRINT_COMMAND_DESCRIPTION",
    "SHOULD_NOT_PRINT_TAG_RAW_JSON",
    "SHOULD_NOT_PRINT_ENVIRONMENT_VALUE",
    "SHOULD_NOT_PRINT_SOURCE_VALUE",
    "SHOULD_NOT_PRINT_VARIABLE_DEFAULT",
    "SHOULD_NOT_PRINT_SECRET_NOTE",
    "SHOULD_NOT_PRINT_SAFETY_NOTE",
    "SHOULD_NOT_PRINT_STORAGE_PATH",
    "SHOULD_NOT_PRINT_RAW_JSON",
    "commandTemplate",
    "variables",
    "defaultValue",
    "sensitivity",
    "rawJson",
    "rawValues",
    "localStorage",
    "storageVersion",
    "clipboard",
    "shell",
  ].forEach((unsafeText) => {
    expect(viewText).not.toContain(unsafeText);
  });
}
