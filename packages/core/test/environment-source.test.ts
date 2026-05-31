import { describe, expect, it } from "vitest";

import {
  ENVIRONMENT_SOURCE_DESCRIPTION_MAX_LENGTH,
  ENVIRONMENT_SOURCE_LABEL_MAX_LENGTH,
  createEnvironmentSourceSummary,
  normalizeEnvironmentSource,
  validateEnvironmentSource,
  validateEnvironmentSourceInput,
} from "@commandary/core";
import type {
  EnvironmentSourceIssueCode,
  EnvironmentSourceKind,
  EnvironmentSourceNormalizationResult,
  NormalizedEnvironmentSource,
} from "@commandary/core";

describe("environment source validation and normalization", () => {
  it("normalizes supported environment source ids and kinds", () => {
    const kinds: readonly EnvironmentSourceKind[] = [
      "unspecified",
      "user-provided",
      "local-environment",
      "environment-file",
      "custom",
    ];

    kinds.forEach((kind) => {
      const result = normalizeEnvironmentSource({
        id: ` Source:${kind.toUpperCase()} `,
        kind: ` ${kind.toUpperCase()} `,
      });

      expect(result).toEqual({
        valid: true,
        environmentSource: {
          id: `source:${kind}`,
          kind,
        },
        issues: [],
      });
    });
  });

  it("normalizes trimmed uppercase source ids through metadata id helpers", () => {
    const result = normalizeEnvironmentSource({
      id: " Source:Manual ",
      kind: "user-provided",
    });

    expect(result).toEqual({
      valid: true,
      environmentSource: {
        id: "source:manual",
        kind: "user-provided",
      },
      issues: [],
    });
  });

  it("fails safely when input or kind is missing or unsupported", () => {
    expectIssueCodes(normalizeEnvironmentSource(null), [
      "environment_source.input.not_object",
    ]);
    expectIssueCodes(normalizeEnvironmentSource(["user-provided"]), [
      "environment_source.input.not_object",
    ]);
    expectIssueCodes(normalizeEnvironmentSource({}), [
      "environment_source.id.invalid",
      "environment_source.kind.unsupported",
    ]);
    expectIssueCodes(normalizeEnvironmentSource({ id: "source:manual" }), [
      "environment_source.kind.unsupported",
    ]);
    expectIssueCodes(
      normalizeEnvironmentSource({ id: "source:manual", kind: 42 }),
      ["environment_source.kind.unsupported"],
    );
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:manual",
        kind: "process-env-read",
      }),
      ["environment_source.kind.unsupported"],
    );
  });

  it("rejects missing or invalid source ids through metadata id delegation", () => {
    const missing = normalizeEnvironmentSource({
      kind: "user-provided",
      label: "Manual values",
    });
    const invalidPrefix = normalizeEnvironmentSource({
      id: "environment:manual",
      kind: "user-provided",
    });
    const invalidPath = normalizeEnvironmentSource({
      id: "source:manual/path",
      kind: "user-provided",
    });
    const invalidShell = normalizeEnvironmentSource({
      id: "source:manual$(secret)",
      kind: "user-provided",
    });
    const invalidJson = normalizeEnvironmentSource({
      id: '{"source":"manual"}',
      kind: "user-provided",
    });

    expectIssueCodes(missing, ["environment_source.id.invalid"]);
    expectIssueCodes(invalidPrefix, ["environment_source.id.invalid"]);
    expectIssueCodes(invalidPath, ["environment_source.id.invalid"]);
    expectIssueCodes(invalidShell, ["environment_source.id.invalid"]);
    expectIssueCodes(invalidJson, ["environment_source.id.invalid"]);

    expect(missing.issues[0]).toEqual(
      expect.objectContaining({
        field: "id",
        metadataIssueCode: "metadata_id.input.not_string",
      }),
    );
    expect(invalidPrefix.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.prefix.invalid",
      }),
    );
    expect(invalidPath.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.input.path_separator",
      }),
    );
    expect(invalidShell.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.input.shell_metacharacter",
      }),
    );
    expect(invalidJson.issues[0]).toEqual(
      expect.objectContaining({
        metadataIssueCode: "metadata_id.input.json_like",
      }),
    );
  });

  it("does not derive source ids from labels or descriptions", () => {
    const result = normalizeEnvironmentSource({
      kind: "custom",
      label: "manual",
      description: "source:manual",
    });

    expectIssueCodes(result, ["environment_source.id.invalid"]);
  });

  it("trims optional safe labels and omits blank labels", () => {
    const labeled = normalizeEnvironmentSource({
      id: "source:manual",
      kind: "user-provided",
      label: " Manual runtime values ",
    });
    const blankLabel = normalizeEnvironmentSource({
      id: "source:unspecified",
      kind: "unspecified",
      label: "  ",
    });

    expect(labeled).toEqual({
      valid: true,
      environmentSource: {
        id: "source:manual",
        kind: "user-provided",
        label: "Manual runtime values",
      },
      issues: [],
    });
    expect(blankLabel).toEqual({
      valid: true,
      environmentSource: {
        id: "source:unspecified",
        kind: "unspecified",
      },
      issues: [],
    });
  });

  it("rejects unsafe optional labels", () => {
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        label: 7,
      }),
      ["environment_source.label.not_string"],
    );
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        label: "Manual\u0000values",
      }),
      ["environment_source.label.control_character"],
    );
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        label: '{"label":"manual"}',
      }),
      ["environment_source.label.json_like"],
    );
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        label: "x".repeat(ENVIRONMENT_SOURCE_LABEL_MAX_LENGTH + 1),
      }),
      ["environment_source.label.too_long"],
    );
  });

  it("trims optional safe descriptions and omits blank descriptions", () => {
    const described = normalizeEnvironmentSource({
      id: "source:env-file",
      kind: "environment-file",
      description: " Declared env file source metadata only. ",
    });
    const blankDescription = normalizeEnvironmentSource({
      id: "source:local",
      kind: "local-environment",
      description: "  ",
    });

    expect(described).toEqual({
      valid: true,
      environmentSource: {
        id: "source:env-file",
        kind: "environment-file",
        description: "Declared env file source metadata only.",
      },
      issues: [],
    });
    expect(blankDescription).toEqual({
      valid: true,
      environmentSource: {
        id: "source:local",
        kind: "local-environment",
      },
      issues: [],
    });
  });

  it("rejects unsafe optional descriptions", () => {
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        description: false,
      }),
      ["environment_source.description.not_string"],
    );
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        description: "Manual\u0007metadata",
      }),
      ["environment_source.description.control_character"],
    );
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        description: '{"description":"manual"}',
      }),
      ["environment_source.description.json_like"],
    );
    expectIssueCodes(
      normalizeEnvironmentSource({
        id: "source:custom",
        kind: "custom",
        description: "x".repeat(
          ENVIRONMENT_SOURCE_DESCRIPTION_MAX_LENGTH + 1,
        ),
      }),
      ["environment_source.description.too_long"],
    );
  });

  it("drops raw value fields and creates safe source summaries", () => {
    const result = normalizeEnvironmentSource({
      id: "source:manual",
      kind: "custom",
      label: "Manual",
      description: "Provided through an explicit future prompt.",
      value: "SHOULD_NOT_STORE",
      rawValues: { token: "SHOULD_NOT_STORE" },
    });

    expect(result.valid).toBe(true);
    if (!result.valid) {
      throw new Error("Expected environment source normalization to succeed.");
    }

    const source = {
      ...result.environmentSource,
      unsafeLocalNote: "SHOULD_NOT_PRINT",
    } as NormalizedEnvironmentSource & {
      readonly unsafeLocalNote: string;
    };

    expect(result.environmentSource).not.toHaveProperty("value");
    expect(result.environmentSource).not.toHaveProperty("rawValues");
    expect(createEnvironmentSourceSummary(source)).toEqual({
      id: "source:manual",
      kind: "custom",
      label: "Manual",
      description: "Provided through an explicit future prompt.",
    });
    expect(createEnvironmentSourceSummary(source)).not.toHaveProperty(
      "unsafeLocalNote",
    );
  });

  it("does not echo dangerous raw source input in messages", () => {
    const dangerousInputs = [
      '{"token":"SHOULD_NOT_APPEAR"}',
      {
        id: '{"token":"SHOULD_NOT_APPEAR"}',
        kind: "custom",
      },
      {
        id: "source:manual",
        kind: "custom",
        label: '{"token":"SHOULD_NOT_APPEAR"}',
      },
      {
        id: "source:manual",
        kind: "custom",
        description: "safe\u0000SHOULD_NOT_APPEAR",
      },
    ];

    dangerousInputs.forEach((input) => {
      const result = normalizeEnvironmentSource(input);

      expect(result.valid).toBe(false);
      result.issues.forEach((issue) => {
        expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
        expect(issue.message).not.toContain("{");
      });
    });
  });

  it("returns stable issue codes through the existing validation wrapper", () => {
    const result = validateEnvironmentSource(
      {
        id: "environment:manual",
        kind: "custom",
        label: '{"token":"hidden"}',
        description: 42,
      },
      "$.environmentSources[0]",
    );

    expect(result.valid).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "environment_source.id.invalid",
        path: "$.environmentSources[0].id",
      }),
      expect.objectContaining({
        code: "environment_source.label.json_like",
        path: "$.environmentSources[0].label",
      }),
      expect.objectContaining({
        code: "environment_source.description.not_string",
        path: "$.environmentSources[0].description",
      }),
    ]);
  });

  it("does not throw for normal validation failures", () => {
    expect(() =>
      validateEnvironmentSourceInput({
        id: "source:manual",
        kind: "unsupported",
        label: ["not a label"],
      }),
    ).not.toThrow();

    const result = validateEnvironmentSourceInput({
      id: "source:manual",
      kind: "unsupported",
      label: ["not a label"],
    });

    expectIssueCodes(result, [
      "environment_source.kind.unsupported",
      "environment_source.label.not_string",
    ]);
  });

  it("does not mutate source input", () => {
    const input = Object.freeze({
      id: " Source:Manual ",
      kind: " User-Provided ",
      label: " Manual ",
      description: " Runtime metadata ",
    });
    const before = { ...input };

    normalizeEnvironmentSource(input);

    expect(input).toEqual(before);
  });

  it("keeps environment source helpers adapter-neutral and metadata-only", () => {
    const helperSource = [
      normalizeEnvironmentSource,
      validateEnvironmentSourceInput,
      createEnvironmentSourceSummary,
    ]
      .map((helper) => helper.toString())
      .join("\n");

    expect(helperSource).not.toContain("apps/cli");
    expect(helperSource).not.toContain("packages/storage-node");
    expect(helperSource).not.toContain("node:fs");
    expect(helperSource).not.toContain("process.env");
    expect(helperSource).not.toContain("child_process");
    expect(helperSource).not.toContain("clipboard");
    expect(helperSource).not.toContain("keychain");
    expect(helperSource).not.toContain("vault");
    expect(helperSource).not.toContain("hidden config");
    expect(helperSource).not.toContain("OpenAPI");
    expect(helperSource).not.toContain("apps/desktop");
    expect(helperSource).not.toContain("fetch(");
  });
});

function expectIssueCodes(
  result: EnvironmentSourceNormalizationResult,
  codes: readonly EnvironmentSourceIssueCode[],
): void {
  expect(result.valid).toBe(false);
  expect(result.issues.map((issue) => issue.code)).toEqual(codes);
  result.issues.forEach((issue) => {
    expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
  });
}
