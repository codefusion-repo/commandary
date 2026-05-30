import { describe, expect, it } from "vitest";

import {
  BASELINE_ENVIRONMENT_METADATA_IDS,
  detectMetadataIdCollisions,
  normalizeMetadataId,
  validateMetadataId,
} from "@commandary/core";
import type {
  MetadataIdInput,
  MetadataIdIssueCode,
  MetadataIdKind,
} from "@commandary/core";

describe("metadata id validation and normalization", () => {
  it("normalizes valid workspace, tag, environment, and source ids", () => {
    expectNormalized(
      "workspace",
      " Workspace:API_Service ",
      "workspace:api_service",
    );
    expectNormalized("tag", "TAG:Release_Candidate", "tag:release_candidate");
    expectNormalized(
      "environment",
      "ENVIRONMENT:QA-Review",
      "environment:qa-review",
    );
    expectNormalized(
      "environment-source",
      "SOURCE:Manual_Input",
      "source:manual_input",
    );
  });

  it("canonicalizes baseline environment names and ids", () => {
    expect(BASELINE_ENVIRONMENT_METADATA_IDS).toEqual([
      "environment:local",
      "environment:development",
      "environment:staging",
      "environment:production",
      "environment:test",
    ]);

    expectNormalized("environment", " local ", "environment:local");
    expectNormalized(
      "environment",
      "ENVIRONMENT:Development",
      "environment:development",
    );
    expectNormalized("environment", "Staging", "environment:staging");
    expectNormalized("environment", "PRODUCTION", "environment:production");
    expectNormalized("environment", "environment:TEST", "environment:test");
  });

  it("blocks custom environment ids that collide with baseline ids", () => {
    const nameResult = normalizeMetadataId({
      kind: "environment",
      id: " production ",
      environmentMode: "custom",
    });
    const prefixedResult = normalizeMetadataId({
      kind: "environment",
      id: "environment:TEST",
      environmentMode: "custom",
    });

    expectIssueCode(nameResult, "metadata_id.environment.baseline_collision");
    expectIssueCode(
      prefixedResult,
      "metadata_id.environment.baseline_collision",
    );
  });

  it("returns stable issue codes for invalid metadata ids", () => {
    const cases: readonly {
      readonly input: MetadataIdInput;
      readonly code: MetadataIdIssueCode;
    }[] = [
      {
        input: { kind: "workspace", id: 123 },
        code: "metadata_id.input.not_string",
      },
      {
        input: { kind: "workspace", id: "   " },
        code: "metadata_id.input.blank",
      },
      {
        input: { kind: "tag", id: "tag:bad\u0000id" },
        code: "metadata_id.input.control_character",
      },
      {
        input: { kind: "tag", id: "tag:bad/id" },
        code: "metadata_id.input.path_separator",
      },
      {
        input: { kind: "tag", id: "tag:bad;id" },
        code: "metadata_id.input.shell_metacharacter",
      },
      {
        input: { kind: "tag", id: "tag:bad id" },
        code: "metadata_id.input.whitespace",
      },
      {
        input: { kind: "tag", id: '{"id":"tag:secret"}' },
        code: "metadata_id.input.json_like",
      },
      {
        input: { kind: "tag", id: "tag:bad.id" },
        code: "metadata_id.input.unsupported_character",
      },
      {
        input: { kind: "workspace", id: "tag:api" },
        code: "metadata_id.prefix.invalid",
      },
      {
        input: { kind: "environment-source", id: "environment:manual" },
        code: "metadata_id.prefix.invalid",
      },
    ];

    cases.forEach(({ input, code }) => {
      expectIssueCode(normalizeMetadataId(input), code);
    });
  });

  it("does not echo dangerous raw input in failure messages", () => {
    const dangerousInputs: readonly MetadataIdInput[] = [
      { kind: "tag", id: '{"token":"SHOULD_NOT_APPEAR"}' },
      { kind: "tag", id: "tag:deploy;SHOULD_NOT_APPEAR" },
      { kind: "tag", id: "tag:bad path SHOULD_NOT_APPEAR" },
    ];

    dangerousInputs.forEach((input) => {
      const result = normalizeMetadataId(input);

      expect(result.valid).toBe(false);
      expect(result.issues[0]?.message).not.toContain("SHOULD_NOT_APPEAR");
      expect(result.issues[0]?.message).not.toContain("{");
      expect(result.issues[0]?.message).not.toContain(";");
    });
  });

  it("does not throw for normal validation failures", () => {
    expect(() =>
      validateMetadataId({ kind: "workspace", id: "tag:wrong-prefix" }),
    ).not.toThrow();

    const result = validateMetadataId({
      kind: "workspace",
      id: "tag:wrong-prefix",
    });

    expect(result.valid).toBe(false);
    expect(result.issues[0]?.code).toBe("metadata_id.prefix.invalid");
  });

  it("detects collisions after normalization", () => {
    const result = detectMetadataIdCollisions([
      { kind: "workspace", id: "workspace:API" },
      { kind: "workspace", id: " workspace:api " },
      { kind: "tag", id: "tag:api" },
    ]);

    expect(result).toMatchObject({
      valid: false,
      normalizedIds: ["workspace:api", "workspace:api", "tag:api"],
      collisions: [
        {
          normalizedId: "workspace:api",
          indexes: [0, 1],
        },
      ],
    });
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "metadata_id.collision.normalized",
        kind: "workspace",
        normalizedId: "workspace:api",
        indexes: [0, 1],
      }),
    ]);
  });

  it("returns valid collision results when normalized ids are unique", () => {
    const result = detectMetadataIdCollisions([
      { kind: "workspace", id: "workspace:api" },
      { kind: "workspace", id: "workspace:web" },
      { kind: "tag", id: "tag:api" },
      { kind: "environment", id: "environment:api" },
      { kind: "environment-source", id: "source:api" },
    ]);

    expect(result).toEqual({
      valid: true,
      normalizedIds: [
        "workspace:api",
        "workspace:web",
        "tag:api",
        "environment:api",
        "source:api",
      ],
      collisions: [],
      issues: [],
    });
  });

  it("does not mutate inputs", () => {
    const input: MetadataIdInput = Object.freeze({
      kind: "environment",
      id: " ENVIRONMENT:QA ",
      environmentMode: "baseline-or-custom",
    });
    const collisionInputs: readonly MetadataIdInput[] = Object.freeze([
      input,
      Object.freeze({ kind: "tag", id: "TAG:QA" }),
    ]);

    const beforeInput = { ...input };
    const beforeCollisionInputs = collisionInputs.map((entry) => ({ ...entry }));

    expectNormalized(input.kind, input.id, "environment:qa");
    detectMetadataIdCollisions(collisionInputs);

    expect(input).toEqual(beforeInput);
    expect(collisionInputs).toEqual(beforeCollisionInputs);
  });
});

function expectNormalized(
  kind: MetadataIdKind,
  id: unknown,
  normalizedId: string,
): void {
  const result = normalizeMetadataId({ kind, id });

  expect(result).toEqual({
    valid: true,
    kind,
    normalizedId,
    issues: [],
  });
}

function expectIssueCode(
  result: ReturnType<typeof normalizeMetadataId>,
  code: MetadataIdIssueCode,
): void {
  expect(result.valid).toBe(false);
  expect(result.issues).toEqual([
    expect.objectContaining({
      code,
    }),
  ]);
}
