import { describe, expect, it } from "vitest";

import {
  TAG_DESCRIPTION_MAX_LENGTH,
  createTagSummary,
  normalizeTag,
  validateTag,
  validateTagInput,
} from "@commandary/core";
import type {
  Tag,
  TagIssueCode,
  TagNormalizationResult,
} from "@commandary/core";

describe("tag validation and normalization", () => {
  it("normalizes valid tag ids and trims tag labels", () => {
    const result = normalizeTag({
      id: " Tag:Release_Candidate ",
      label: " Release Candidate ",
    });

    expect(result).toEqual({
      valid: true,
      tag: {
        id: "tag:release_candidate",
        label: "Release Candidate",
      },
      issues: [],
    });
  });

  it("delegates tag id validation to metadata id helpers", () => {
    const result = normalizeTag({
      id: "workspace:not-a-tag",
      label: "Operations",
    });

    expectIssueCodes(result, ["tag.id.invalid"]);
    expect(result.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.prefix.invalid",
      }),
    );
  });

  it("requires tag input to be an object", () => {
    expectIssueCodes(normalizeTag(null), ["tag.input.not_object"]);
    expectIssueCodes(normalizeTag(["tag:ops"]), ["tag.input.not_object"]);
  });

  it("requires a safe non-blank tag label", () => {
    expectIssueCodes(
      normalizeTag({ id: "tag:ops" }),
      ["tag.label.required"],
    );
    expectIssueCodes(
      normalizeTag({ id: "tag:ops", label: 7 }),
      ["tag.label.not_string"],
    );
    expectIssueCodes(
      normalizeTag({ id: "tag:ops", label: "   " }),
      ["tag.label.blank"],
    );
    expectIssueCodes(
      normalizeTag({ id: "tag:ops", label: "Ops\u0000Local" }),
      ["tag.label.control_character"],
    );
    expectIssueCodes(
      normalizeTag({ id: "tag:ops", label: '{"label":"ops"}' }),
      ["tag.label.json_like"],
    );
  });

  it("preserves safe optional description and rejects unsafe description", () => {
    const valid = normalizeTag({
      id: "tag:ops",
      label: "Operations",
      description: " Operational command group. ",
    });
    const blankDescription = normalizeTag({
      id: "tag:ops",
      label: "Operations",
      description: "  ",
    });

    expect(valid).toEqual({
      valid: true,
      tag: {
        id: "tag:ops",
        label: "Operations",
        description: "Operational command group.",
      },
      issues: [],
    });
    expect(blankDescription).toEqual({
      valid: true,
      tag: {
        id: "tag:ops",
        label: "Operations",
      },
      issues: [],
    });
    expectIssueCodes(
      normalizeTag({
        id: "tag:ops",
        label: "Operations",
        description: 42,
      }),
      ["tag.description.not_string"],
    );
    expectIssueCodes(
      normalizeTag({
        id: "tag:ops",
        label: "Operations",
        description: "safe\u0007description",
      }),
      ["tag.description.control_character"],
    );
    expectIssueCodes(
      normalizeTag({
        id: "tag:ops",
        label: "Operations",
        description: "x".repeat(TAG_DESCRIPTION_MAX_LENGTH + 1),
      }),
      ["tag.description.too_long"],
    );
  });

  it("creates safe tag summaries for broad list and search contexts", () => {
    const tag = {
      id: "tag:database",
      label: "Database",
      description: "Database-related commands.",
      unsafeLocalNote: "SHOULD_NOT_PRINT",
    } as Tag & { readonly unsafeLocalNote: string };

    expect(createTagSummary(tag)).toEqual({
      id: "tag:database",
      label: "Database",
      description: "Database-related commands.",
    });
    expect(createTagSummary(tag)).not.toHaveProperty("unsafeLocalNote");
  });

  it("does not echo dangerous raw tag input in messages", () => {
    const dangerousInputs = [
      {
        id: '{"token":"SHOULD_NOT_APPEAR"}',
        label: "Operations",
      },
      {
        id: "tag:ops",
        label: '{"label":"SHOULD_NOT_APPEAR"}',
      },
      {
        id: "tag:ops",
        label: "Operations",
        description: "safe\u0000SHOULD_NOT_APPEAR",
      },
    ];

    dangerousInputs.forEach((input) => {
      const result = normalizeTag(input);

      expect(result.valid).toBe(false);
      result.issues.forEach((issue) => {
        expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
        expect(issue.message).not.toContain("{");
      });
    });
  });

  it("returns stable issue codes through the existing validation wrapper", () => {
    const result = validateTag(
      {
        id: "tag:bad/id",
        label: " ",
      },
      "$.tags[0]",
    );

    expect(result.valid).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "tag.id.invalid",
        path: "$.tags[0].id",
      }),
      expect.objectContaining({
        code: "tag.label.blank",
        path: "$.tags[0].label",
      }),
    ]);
  });

  it("does not throw for normal validation failures", () => {
    expect(() =>
      validateTagInput({
        id: "workspace:wrong-prefix",
        label: '{"label":"unsafe"}',
      }),
    ).not.toThrow();

    const result = validateTagInput({
      id: "workspace:wrong-prefix",
      label: '{"label":"unsafe"}',
    });

    expectIssueCodes(result, ["tag.id.invalid", "tag.label.json_like"]);
  });

  it("does not mutate tag inputs", () => {
    const input = Object.freeze({
      id: " Tag:OPS ",
      label: " Operations ",
      description: " Shared commands ",
    });
    const before = { ...input };

    normalizeTag(input);

    expect(input).toEqual(before);
  });

  it("keeps tag domain helpers adapter-neutral", () => {
    const helperSource = [
      normalizeTag,
      validateTagInput,
      createTagSummary,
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
  result: TagNormalizationResult,
  codes: readonly TagIssueCode[],
): void {
  expect(result.valid).toBe(false);
  expect(result.issues.map((issue) => issue.code)).toEqual(codes);
  result.issues.forEach((issue) => {
    expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
  });
}
