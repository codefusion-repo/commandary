import { describe, expect, it } from "vitest";

import {
  WORKSPACE_DESCRIPTION_MAX_LENGTH,
  createWorkspaceSummary,
  normalizeWorkspace,
  normalizeWorkspaceAssociation,
  validateWorkspace,
  validateWorkspaceAssociationInput,
  validateWorkspaceInput,
} from "@commandary/core";
import type {
  WorkspaceAssociationNormalizationResult,
  WorkspaceIssueCode,
  WorkspaceNormalizationResult,
} from "@commandary/core";

describe("workspace validation and normalization", () => {
  it("normalizes valid workspace ids and trims workspace names", () => {
    const result = normalizeWorkspace({
      id: " Workspace:API_Service ",
      name: " API Service ",
    });

    expect(result).toEqual({
      valid: true,
      workspace: {
        id: "workspace:api_service",
        name: "API Service",
      },
      issues: [],
    });
  });

  it("delegates workspace id validation to metadata id helpers", () => {
    const result = normalizeWorkspace({
      id: "tag:not-a-workspace",
      name: "Operations",
    });

    expectIssueCodes(result, ["workspace.id.invalid"]);
    expect(result.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.prefix.invalid",
      }),
    );
  });

  it("requires a safe non-blank workspace name", () => {
    expectIssueCodes(
      normalizeWorkspace({ id: "workspace:ops" }),
      ["workspace.name.required"],
    );
    expectIssueCodes(
      normalizeWorkspace({ id: "workspace:ops", name: 7 }),
      ["workspace.name.not_string"],
    );
    expectIssueCodes(
      normalizeWorkspace({ id: "workspace:ops", name: "   " }),
      ["workspace.name.blank"],
    );
    expectIssueCodes(
      normalizeWorkspace({ id: "workspace:ops", name: "Ops\u0000Local" }),
      ["workspace.name.control_character"],
    );
    expectIssueCodes(
      normalizeWorkspace({ id: "workspace:ops", name: '{"name":"ops"}' }),
      ["workspace.name.json_like"],
    );
  });

  it("preserves safe optional description and rejects unsafe description", () => {
    const valid = normalizeWorkspace({
      id: "workspace:ops",
      name: "Operations",
      description: " Operational command context. ",
    });

    expect(valid).toEqual({
      valid: true,
      workspace: {
        id: "workspace:ops",
        name: "Operations",
        description: "Operational command context.",
      },
      issues: [],
    });
    expectIssueCodes(
      normalizeWorkspace({
        id: "workspace:ops",
        name: "Operations",
        description: 42,
      }),
      ["workspace.description.not_string"],
    );
    expectIssueCodes(
      normalizeWorkspace({
        id: "workspace:ops",
        name: "Operations",
        description: "safe\u0007description",
      }),
      ["workspace.description.control_character"],
    );
    expectIssueCodes(
      normalizeWorkspace({
        id: "workspace:ops",
        name: "Operations",
        description: "x".repeat(WORKSPACE_DESCRIPTION_MAX_LENGTH + 1),
      }),
      ["workspace.description.too_long"],
    );
  });

  it("preserves optional context only on selected workspace records", () => {
    const result = normalizeWorkspace({
      id: "workspace:ops",
      name: "Operations",
      description: "Operations workspace.",
      context: " Local repository and deployment notes. ",
    });

    expect(result).toEqual({
      valid: true,
      workspace: {
        id: "workspace:ops",
        name: "Operations",
        description: "Operations workspace.",
        context: "Local repository and deployment notes.",
      },
      issues: [],
    });

    if (!result.valid) {
      throw new Error("Expected workspace normalization to succeed.");
    }

    expect(createWorkspaceSummary(result.workspace)).toEqual({
      id: "workspace:ops",
      name: "Operations",
      description: "Operations workspace.",
    });
    expect(createWorkspaceSummary(result.workspace)).not.toHaveProperty(
      "context",
    );
  });

  it("rejects unsafe optional context", () => {
    expectIssueCodes(
      normalizeWorkspace({
        id: "workspace:ops",
        name: "Operations",
        context: 42,
      }),
      ["workspace.context.not_string"],
    );
    expectIssueCodes(
      normalizeWorkspace({
        id: "workspace:ops",
        name: "Operations",
        context: "local\u001fcontext",
      }),
      ["workspace.context.control_character"],
    );
  });

  it("does not echo dangerous raw workspace input in messages", () => {
    const dangerousInputs = [
      {
        id: '{"token":"SHOULD_NOT_APPEAR"}',
        name: "Operations",
      },
      {
        id: "workspace:ops",
        name: '{"name":"SHOULD_NOT_APPEAR"}',
      },
      {
        id: "workspace:ops",
        name: "Operations",
        description: "safe\u0000SHOULD_NOT_APPEAR",
      },
    ];

    dangerousInputs.forEach((input) => {
      const result = normalizeWorkspace(input);

      expect(result.valid).toBe(false);
      result.issues.forEach((issue) => {
        expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
        expect(issue.message).not.toContain("{");
      });
    });
  });

  it("normalizes workspace associations and rejects invalid workspace ids", () => {
    const valid = normalizeWorkspaceAssociation({
      workspaceId: " Workspace:API ",
      label: " API workspace ",
    });

    expect(valid).toEqual({
      valid: true,
      association: {
        workspaceId: "workspace:api",
        label: "API workspace",
      },
      issues: [],
    });

    const invalid = validateWorkspaceAssociationInput({
      workspaceId: "tag:api",
    });

    expectIssueCodes(invalid, ["workspace.association.workspace_id.invalid"]);
    expect(invalid.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.prefix.invalid",
      }),
    );
  });

  it("returns stable issue codes through the existing validation wrapper", () => {
    const result = validateWorkspace(
      {
        id: "workspace:bad/id",
        name: " ",
      },
      "$.workspaces[0]",
    );

    expect(result.valid).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "workspace.id.invalid",
        path: "$.workspaces[0].id",
      }),
      expect.objectContaining({
        code: "workspace.name.blank",
        path: "$.workspaces[0].name",
      }),
    ]);
  });

  it("does not throw for normal validation failures", () => {
    expect(() =>
      validateWorkspaceInput({
        id: "tag:wrong-prefix",
        name: '{"name":"unsafe"}',
      }),
    ).not.toThrow();

    const result = validateWorkspaceInput({
      id: "tag:wrong-prefix",
      name: '{"name":"unsafe"}',
    });

    expectIssueCodes(result, [
      "workspace.id.invalid",
      "workspace.name.json_like",
    ]);
  });

  it("does not mutate workspace inputs", () => {
    const input = Object.freeze({
      id: " Workspace:OPS ",
      name: " Operations ",
      description: " Shared commands ",
      context: " Local context ",
    });
    const before = { ...input };

    normalizeWorkspace(input);

    expect(input).toEqual(before);
  });

  it("keeps workspace domain helpers adapter-neutral", () => {
    const helperSource = [
      normalizeWorkspace,
      normalizeWorkspaceAssociation,
      validateWorkspaceAssociationInput,
      validateWorkspaceInput,
      createWorkspaceSummary,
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

function expectIssueCodes(
  result:
    | WorkspaceNormalizationResult
    | WorkspaceAssociationNormalizationResult,
  codes: readonly WorkspaceIssueCode[],
): void {
  expect(result.valid).toBe(false);
  expect(result.issues.map((issue) => issue.code)).toEqual(codes);
  result.issues.forEach((issue) => {
    expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
  });
}
