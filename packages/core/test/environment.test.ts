import { describe, expect, it } from "vitest";

import {
  ENVIRONMENT_DESCRIPTION_MAX_LENGTH,
  createEnvironmentMetadataSummary,
  defineCustomEnvironment,
  detectProductionLikeEnvironmentMetadata,
  normalizeEnvironmentMetadata,
  validateEnvironmentMetadata,
  validateEnvironmentMetadataInput,
} from "@commandary/core";
import type {
  EnvironmentIssueCode,
  EnvironmentMetadataNormalizationResult,
  NormalizedEnvironmentMetadata,
} from "@commandary/core";

describe("environment metadata validation and normalization", () => {
  it("normalizes valid baseline environments to canonical names and ids", () => {
    const result = normalizeEnvironmentMetadata({
      kind: "baseline",
      name: " Production ",
      id: " ENVIRONMENT:Production ",
    });

    expect(result).toEqual({
      valid: true,
      environment: {
        kind: "baseline",
        id: "environment:production",
        name: "production",
      },
      productionLike: {
        productionLike: true,
        signals: expect.arrayContaining([
          expect.objectContaining({
            code: "environment.production_like.baseline_production",
            source: "kind",
          }),
        ]),
        message:
          "Production-like environment metadata is advisory safety context only.",
      },
      issues: [],
    });
  });

  it("normalizes valid custom environments with explicit ids and trimmed names", () => {
    const result = normalizeEnvironmentMetadata({
      kind: "custom",
      id: " Environment:QA-Review ",
      name: " QA Review ",
      description: " Review environment. ",
    });

    expect(result).toEqual({
      valid: true,
      environment: {
        kind: "custom",
        id: "environment:qa-review",
        name: "QA Review",
        description: "Review environment.",
      },
      productionLike: {
        productionLike: false,
        signals: [],
        message: "No production-like environment metadata signal was detected.",
      },
      issues: [],
    });
  });

  it("derives custom ids from id-like custom names when no id is present", () => {
    const result = normalizeEnvironmentMetadata(
      defineCustomEnvironment("qa-review"),
    );

    expect(result).toMatchObject({
      valid: true,
      environment: {
        kind: "custom",
        id: "environment:qa-review",
        name: "qa-review",
      },
    });
  });

  it("rejects unsupported baseline names", () => {
    expectIssueCodes(
      normalizeEnvironmentMetadata({ kind: "baseline", name: "qa" }),
      ["environment.name.unsupported"],
    );
  });

  it("requires safe custom environment names", () => {
    expectIssueCodes(
      normalizeEnvironmentMetadata({ kind: "custom", id: "environment:qa" }),
      ["environment.name.required"],
    );
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: 7,
      }),
      ["environment.name.not_string"],
    );
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: "   ",
      }),
      ["environment.name.blank"],
    );
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: "QA\u0000Review",
      }),
      ["environment.name.control_character"],
    );
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: '{"environment":"qa"}',
      }),
      ["environment.name.json_like"],
    );
  });

  it("prevents custom environments from colliding with baselines", () => {
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: " production ",
      }),
      ["environment.custom.baseline_collision"],
    );
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:test",
        name: "QA",
      }),
      ["environment.custom.baseline_collision"],
    );
  });

  it("validates optional non-sensitive description safely", () => {
    const blankDescription = normalizeEnvironmentMetadata({
      kind: "baseline",
      name: "test",
      description: "   ",
    });

    expect(blankDescription).toMatchObject({
      valid: true,
      environment: {
        kind: "baseline",
        id: "environment:test",
        name: "test",
      },
    });
    if (!blankDescription.valid) {
      throw new Error("Expected baseline normalization to succeed.");
    }
    expect(blankDescription.environment).not.toHaveProperty("description");

    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: "QA",
        description: 42,
      }),
      ["environment.description.not_string"],
    );
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: "QA",
        description: "safe\u0007description",
      }),
      ["environment.description.control_character"],
    );
    expectIssueCodes(
      normalizeEnvironmentMetadata({
        kind: "custom",
        id: "environment:qa",
        name: "QA",
        description: "x".repeat(ENVIRONMENT_DESCRIPTION_MAX_LENGTH + 1),
      }),
      ["environment.description.too_long"],
    );
  });

  it("detects production-like environment metadata as advisory context", () => {
    const cases: readonly unknown[] = [
      { kind: "baseline", name: "production" },
      { kind: "custom", id: "environment:prod", name: "Prod" },
      { kind: "custom", id: "environment:live", name: "Live" },
      { kind: "custom", id: "environment:release", name: "Release" },
      {
        kind: "custom",
        id: "environment:deploy-prod",
        name: "Deploy target",
      },
      "environment:production",
    ];

    cases.forEach((environment) => {
      const result = detectProductionLikeEnvironmentMetadata(environment);

      expect(result.productionLike).toBe(true);
      expect(result.signals.length).toBeGreaterThan(0);
      expect(result.message).toBe(
        "Production-like environment metadata is advisory safety context only.",
      );
      expect(result.message).not.toContain("safe to run");
      expect(result.message).not.toContain("unsafe to run");
    });
  });

  it("does not mark non-production baseline environments as production-like", () => {
    const baselineNames = ["local", "development", "staging", "test"] as const;

    baselineNames.forEach((name) => {
      const result = normalizeEnvironmentMetadata({ kind: "baseline", name });

      expect(result.valid).toBe(true);
      if (!result.valid) {
        throw new Error("Expected baseline normalization to succeed.");
      }
      expect(result.productionLike.productionLike).toBe(false);
    });
  });

  it("creates safe environment summaries for broad list and search contexts", () => {
    const result = normalizeEnvironmentMetadata({
      kind: "custom",
      id: "environment:deploy-prod",
      name: "Deploy production",
      description: "Production deployment context.",
    });

    expect(result.valid).toBe(true);
    if (!result.valid) {
      throw new Error("Expected environment normalization to succeed.");
    }

    const environment = {
      ...result.environment,
      unsafeLocalNote: "SHOULD_NOT_PRINT",
    } as NormalizedEnvironmentMetadata & { readonly unsafeLocalNote: string };

    expect(createEnvironmentMetadataSummary(environment)).toEqual({
      id: "environment:deploy-prod",
      kind: "custom",
      name: "Deploy production",
      description: "Production deployment context.",
      productionLike: true,
    });
    expect(createEnvironmentMetadataSummary(environment)).not.toHaveProperty(
      "signals",
    );
    expect(createEnvironmentMetadataSummary(environment)).not.toHaveProperty(
      "unsafeLocalNote",
    );
  });

  it("does not echo dangerous raw environment input in messages", () => {
    const dangerousInputs = [
      '{"token":"SHOULD_NOT_APPEAR"}',
      {
        kind: "custom",
        id: '{"token":"SHOULD_NOT_APPEAR"}',
        name: "QA",
      },
      {
        kind: "custom",
        id: "environment:qa",
        name: '{"name":"SHOULD_NOT_APPEAR"}',
      },
      {
        kind: "custom",
        id: "environment:qa",
        name: "QA",
        description: "safe\u0000SHOULD_NOT_APPEAR",
      },
    ];

    dangerousInputs.forEach((input) => {
      const result = normalizeEnvironmentMetadata(input);

      expect(result.valid).toBe(false);
      result.issues.forEach((issue) => {
        expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
        expect(issue.message).not.toContain("{");
      });
    });
  });

  it("returns stable issue codes through the existing validation wrapper", () => {
    const result = validateEnvironmentMetadata(
      {
        kind: "custom",
        id: "environment:bad/id",
        name: "QA",
      },
      "$.environments[0]",
    );

    expect(result.valid).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "environment.id.invalid",
        path: "$.environments[0].id",
      }),
    ]);
  });

  it("does not throw for normal validation failures", () => {
    expect(() =>
      validateEnvironmentMetadataInput({
        kind: "custom",
        id: "environment:test",
        name: "QA",
      }),
    ).not.toThrow();

    const result = validateEnvironmentMetadataInput({
      kind: "custom",
      id: "environment:test",
      name: "QA",
    });

    expectIssueCodes(result, ["environment.custom.baseline_collision"]);
  });

  it("does not mutate environment inputs", () => {
    const input = Object.freeze({
      kind: "custom",
      id: " Environment:QA ",
      name: " QA ",
      description: " Review ",
    });
    const before = { ...input };

    normalizeEnvironmentMetadata(input);
    detectProductionLikeEnvironmentMetadata(input);

    expect(input).toEqual(before);
  });

  it("keeps environment domain helpers adapter-neutral", () => {
    const helperSource = [
      normalizeEnvironmentMetadata,
      validateEnvironmentMetadataInput,
      detectProductionLikeEnvironmentMetadata,
      createEnvironmentMetadataSummary,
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
    expect(helperSource).not.toContain("fetch(");
  });
});

function expectIssueCodes(
  result: EnvironmentMetadataNormalizationResult,
  codes: readonly EnvironmentIssueCode[],
): void {
  expect(result.valid).toBe(false);
  expect(result.issues.map((issue) => issue.code)).toEqual(codes);
  result.issues.forEach((issue) => {
    expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
  });
}
