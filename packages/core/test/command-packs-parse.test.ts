/// <reference types="node" />

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  COMMANDARY_COMMAND_PACK_KIND,
  CURRENT_COMMAND_PACK_CONTRACT_VERSION,
  parseCommandPackJson,
  validateCommandPack,
} from "@commandary/core";
import type {
  CommandPackJsonParseResult,
  CommandPackValidationResult,
  FailedCommandPackJsonParseResult,
  SuccessfulCommandPackJsonParseResult,
} from "@commandary/core";

interface MutableCommandPackCandidate {
  kind?: unknown;
  contractVersion?: unknown;
  pack?: Record<string, unknown>;
  commands?: unknown[];
  [key: string]: unknown;
}

function buildSafetyMetadata(): Record<string, unknown> {
  return {
    classification: {
      riskLevel: "unclassified",
      decision: "unclassified",
      warnings: [],
    },
    notes: "Review before use.",
  };
}

function buildVariable(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    name: "test_filter",
    type: "text",
    description: "A non-sensitive test filter.",
    defaultValue: { kind: "literal", value: "unit" },
    sensitivity: { kind: "not-sensitive" },
    prompt: { kind: "not-needed" },
    ...overrides,
  };
}

function buildCommand(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: "run-tests",
    title: "Run tests",
    commandTemplate: "pnpm test -- --filter {{test_filter}}",
    description: "Runs a focused local test command.",
    variables: [buildVariable()],
    safety: buildSafetyMetadata(),
    ...overrides,
  };
}

function buildCommandPack(input: {
  readonly envelope?: Record<string, unknown>;
  readonly pack?: Record<string, unknown>;
  readonly commands?: unknown[];
} = {}): MutableCommandPackCandidate {
  return {
    kind: COMMANDARY_COMMAND_PACK_KIND,
    contractVersion: CURRENT_COMMAND_PACK_CONTRACT_VERSION,
    pack: {
      id: "pack:test",
      name: "Test Commands",
      version: "1.0.0",
      family: "testing",
      description: "Reviewable synthetic test command templates.",
      source: {
        kind: "built-in",
        name: "Commandary test fixtures",
      },
      compatibility: {
        contractVersion: CURRENT_COMMAND_PACK_CONTRACT_VERSION,
        requiredCapabilities: [],
        optionalCapabilities: [],
      },
      ...input.pack,
    },
    commands: input.commands ?? [buildCommand()],
    ...input.envelope,
  };
}

function toJson(value: unknown): string {
  return JSON.stringify(value);
}

function expectParseOk(
  result: CommandPackJsonParseResult,
): asserts result is SuccessfulCommandPackJsonParseResult {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error("Expected command pack JSON parse to succeed.");
  }
}

function expectParseFailure(
  result: CommandPackJsonParseResult,
): asserts result is FailedCommandPackJsonParseResult {
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("Expected command pack JSON parse to fail.");
  }
}

function expectValidationIssue(
  result: CommandPackValidationResult,
  code: string,
): void {
  expect(result.issues).toEqual(
    expect.arrayContaining([expect.objectContaining({ code })]),
  );
}

describe("command pack JSON parse foundation", () => {
  it("parses and validates a valid minimal command pack JSON string", () => {
    const candidate = buildCommandPack();
    const result = parseCommandPackJson(toJson(candidate));

    expectParseOk(result);
    expect(result.candidate).toEqual(candidate);
    expect(result.validation.valid).toBe(true);
    expect(result.validation.issues).toEqual([]);
    expect(result.issues).toEqual([]);
  });

  it("keeps parse success separate from validation warnings", () => {
    const result = parseCommandPackJson(
      toJson(
        buildCommandPack({
          commands: [
            buildCommand({
              commandTemplate: "pnpm test",
              variables: [buildVariable({ name: "unused_filter" })],
            }),
          ],
        }),
      ),
    );

    expectParseOk(result);
    expect(result.validation.valid).toBe(true);
    expect(result.validation.issues).toEqual([
      expect.objectContaining({
        code: "command_pack.command.variable.unused",
        path: "$.commands[0].variables[0].name",
        severity: "warning",
      }),
    ]);
  });

  it("parses valid JSON that is not a command pack and returns validation failure", () => {
    const result = parseCommandPackJson(toJson({ hello: "world" }));

    expectParseOk(result);
    expect(result.validation.valid).toBe(false);
    expectValidationIssue(result.validation, "command_pack.kind.unsupported");
    expectValidationIssue(result.validation, "command_pack.pack.required");
  });

  it("fails malformed JSON with a structured parse issue", () => {
    const rawJsonSentinel = "RAW_JSON_SENTINEL_SHOULD_NOT_ECHO";
    const malformedJson = `{"kind":"commandary.command-pack","note":"${rawJsonSentinel}",`;
    const result = parseCommandPackJson(malformedJson);

    expectParseFailure(result);
    expect(result.issues).toEqual([
      {
        code: "command_pack_json_parse.json.malformed",
        path: "$",
        message: "Command pack JSON text must be well-formed JSON.",
        severity: "error",
      },
    ]);
    expect(result.issues[0]?.message).not.toContain(rawJsonSentinel);
    expect(result.issues[0]?.message).not.toContain(malformedJson);
  });

  it("rejects blank JSON text with a structured parse issue", () => {
    const result = parseCommandPackJson(" \n\t ");

    expectParseFailure(result);
    expect(result.issues).toEqual([
      {
        code: "command_pack_json_parse.input.blank",
        path: "$",
        message: "Command pack JSON text must be non-empty.",
        severity: "error",
      },
    ]);
  });

  it("rejects non-string input at the runtime boundary", () => {
    const result = parseCommandPackJson(42 as unknown as string);

    expectParseFailure(result);
    expect(result.issues).toEqual([
      {
        code: "command_pack_json_parse.input.type",
        path: "$",
        message: "Command pack JSON input must be a string.",
        severity: "error",
      },
    ]);
  });

  it("parses storage snapshot-shaped JSON and validation rejects it as a command pack", () => {
    const result = parseCommandPackJson(
      toJson({
        kind: "command-library-storage-snapshot",
        storageVersion: 1,
        library: {},
        metadata: {},
        sensitiveDataPolicy: {},
      }),
    );

    expectParseOk(result);
    expect(result.validation.valid).toBe(false);
    expectValidationIssue(
      result.validation,
      "command_pack.envelope.storage_snapshot.forbidden",
    );
  });

  it("parses import/export bundle-shaped JSON and validation rejects it as a command pack", () => {
    const result = parseCommandPackJson(
      toJson({
        kind: "commandary-import-export-bundle",
        bundleVersion: 1,
        data: {},
        sensitivityPolicy: {},
        storageBoundary: {},
      }),
    );

    expectParseOk(result);
    expect(result.validation.valid).toBe(false);
    expectValidationIssue(
      result.validation,
      "command_pack.envelope.import_export_bundle.forbidden",
    );
  });

  it("passes secret-looking JSON values to validation for policy issues", () => {
    const result = parseCommandPackJson(
      toJson(
        buildCommandPack({
          commands: [
            buildCommand({
              commandTemplate:
                "deploy --token=synthetic_secret_value_for_validation_only",
              variables: [],
            }),
          ],
        }),
      ),
    );

    expectParseOk(result);
    expect(result.validation.valid).toBe(false);
    expectValidationIssue(result.validation, "command_pack.secret.raw_value");
  });

  it("treats command template JSON text as data and does not execute it", () => {
    const result = parseCommandPackJson(
      toJson(
        buildCommandPack({
          commands: [
            buildCommand({
              commandTemplate:
                "node -e \"throw new Error('command pack parser executed template')\"",
              variables: [],
            }),
          ],
        }),
      ),
    );

    expectParseOk(result);
    expect(result.validation.valid).toBe(true);
    expect(result.validation.issues).toEqual([]);
  });

  it("distinguishes parse failure from validation failure", () => {
    const parseFailure = parseCommandPackJson("{");
    const validationFailure = parseCommandPackJson(toJson({ kind: "other" }));

    expectParseFailure(parseFailure);
    expect("validation" in parseFailure).toBe(false);
    expect("candidate" in parseFailure).toBe(false);

    expectParseOk(validationFailure);
    expect(validationFailure.validation.valid).toBe(false);
    expect(validationFailure.candidate).toEqual({ kind: "other" });
  });

  it("preserves validation issue paths, codes, messages, and severity", () => {
    const candidate = buildCommandPack({
      commands: [
        buildCommand({
          title: "",
          commandTemplate: "pnpm test -- --filter {{missing_filter}}",
          variables: [],
        }),
      ],
    });
    const jsonText = toJson(candidate);
    const expectedValidation = validateCommandPack(JSON.parse(jsonText));
    const result = parseCommandPackJson(jsonText);

    expectParseOk(result);
    expect(result.validation).toEqual(expectedValidation);
    expect(result.validation.issues).toEqual(
      expect.arrayContaining([
        {
          code: "command_pack.command.title.required",
          path: "$.commands[0].title",
          message: "Command title must be a non-empty string.",
          severity: "error",
        },
        {
          code: "command_pack.command.template.variable.undefined",
          path: "$.commands[0].commandTemplate",
          message:
            "Command template references a variable that is not defined by the command.",
          severity: "error",
        },
      ]),
    );
  });

  it("does not mutate the parsed candidate while validating it", () => {
    const candidate = buildCommandPack({
      envelope: { notes: "Parser returns ordinary JSON data." },
    });
    const jsonText = toJson(candidate);
    const result = parseCommandPackJson(jsonText);

    expectParseOk(result);
    expect(result.candidate).toEqual(JSON.parse(jsonText));
    expect(toJson(result.candidate)).toBe(jsonText);
  });

  it("keeps command pack JSON parsing independent from adapters and side-effect APIs", () => {
    const parseSourceText = readFileSync(
      new URL("../src/command-packs/parse.ts", import.meta.url),
      "utf8",
    );

    expect(parseSourceText).not.toMatch(/from\s+["'][^"']*@commandary\/cli/u);
    expect(parseSourceText).not.toMatch(
      /from\s+["'][^"']*@commandary\/storage-node/u,
    );
    expect(parseSourceText).not.toMatch(
      /from\s+["'](?:node:)?(?:fs|child_process|http|https|net|tls|dns)/u,
    );
    expect(parseSourceText).not.toMatch(
      /from\s+["'][^"']*(?:clipboard|network|fetch)/u,
    );
    expect(parseSourceText).not.toMatch(/\bchild_process\b/u);
    expect(parseSourceText).not.toMatch(/\bprocess\.env(?:\.|\[)/u);
    expect(parseSourceText).not.toMatch(/\bfetch\s*\(/u);
  });
});
