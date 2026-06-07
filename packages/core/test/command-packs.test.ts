/// <reference types="node" />

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  COMMANDARY_COMMAND_PACK_KIND,
  CURRENT_COMMAND_PACK_CONTRACT_VERSION,
  validateCommandPack,
} from "@commandary/core";
import type { CommandPackValidationResult } from "@commandary/core";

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

function issueCodes(result: CommandPackValidationResult): readonly string[] {
  return result.issues.map((issue) => issue.code);
}

function expectIssue(
  result: CommandPackValidationResult,
  code: string,
): void {
  expect(result.issues).toEqual(
    expect.arrayContaining([expect.objectContaining({ code })]),
  );
}

function expectSeverity(
  result: CommandPackValidationResult,
  code: string,
  severity: "error" | "warning",
): void {
  expect(result.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        code,
        severity,
        path: expect.any(String),
        message: expect.any(String),
      }),
    ]),
  );
}

function cloneJson<TValue>(value: TValue): TValue {
  return JSON.parse(JSON.stringify(value)) as TValue;
}

describe("command pack validation foundation", () => {
  it("accepts a valid minimal command pack", () => {
    const result = validateCommandPack(buildCommandPack());

    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("accepts a valid pack with optional review metadata", () => {
    const result = validateCommandPack(
      buildCommandPack({
        envelope: {
          tags: [{ id: "tag:test", label: "testing" }],
          workspaces: [{ id: "workspace:test", name: "Test workspace" }],
          environments: [{ kind: "baseline", name: "test" }],
          environmentSources: [
            { id: "source:manual", kind: "user-provided", label: "Manual" },
          ],
          examples: [
            {
              title: "Run unit tests",
              commandTemplate: "pnpm test -- --filter unit",
            },
          ],
          safety: buildSafetyMetadata(),
          security: { notes: "Synthetic metadata only." },
          license: "MIT",
          maintainers: [{ name: "Example maintainer" }],
          notes: "Optional metadata remains plain data.",
        },
        commands: [
          buildCommand({
            tags: [{ id: "tag:test", label: "testing" }],
            workspace: { workspaceId: "workspace:test", label: "Test" },
            environment: { kind: "baseline", name: "test" },
            environmentSource: {
              id: "source:manual",
              kind: "user-provided",
              label: "Manual",
            },
            examples: [{ commandTemplate: "pnpm test -- --filter unit" }],
            secretReferences: [
              {
                id: "deploy_token",
                alias: "DEPLOY_TOKEN",
                label: "Deployment token",
                guidance: "Map this to a future vault value.",
              },
            ],
          }),
        ],
      }),
    );

    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("requires the envelope to be a plain object", () => {
    const result = validateCommandPack(null);

    expect(result.valid).toBe(false);
    expectIssue(result, "command_pack.envelope.type");
  });

  it("rejects invalid kind and unsupported major contract version", () => {
    const invalidKind = validateCommandPack(
      buildCommandPack({ envelope: { kind: "commandary.storage-snapshot" } }),
    );
    const unsupportedVersion = validateCommandPack(
      buildCommandPack({
        envelope: { contractVersion: 2 },
        pack: {
          compatibility: {
            contractVersion: 2,
            requiredCapabilities: [],
            optionalCapabilities: [],
          },
        },
      }),
    );

    expect(invalidKind.valid).toBe(false);
    expectIssue(invalidKind, "command_pack.kind.unsupported");
    expect(unsupportedVersion.valid).toBe(false);
    expectIssue(unsupportedVersion, "command_pack.contractVersion.unsupported");
    expectIssue(
      unsupportedVersion,
      "command_pack.compatibility.contractVersion.unsupported",
    );
  });

  it("fails when pack metadata or compatibility metadata is missing", () => {
    const missingPack = buildCommandPack();
    delete missingPack.pack;
    const missingName = buildCommandPack({ pack: { name: " " } });
    const missingCompatibility = buildCommandPack({
      pack: { compatibility: undefined },
    });

    const missingPackResult = validateCommandPack(missingPack);
    const missingNameResult = validateCommandPack(missingName);
    const missingCompatibilityResult = validateCommandPack(missingCompatibility);

    expect(missingPackResult.valid).toBe(false);
    expectIssue(missingPackResult, "command_pack.pack.required");
    expect(missingNameResult.valid).toBe(false);
    expectIssue(missingNameResult, "command_pack.pack.name.required");
    expect(missingCompatibilityResult.valid).toBe(false);
    expectIssue(
      missingCompatibilityResult,
      "command_pack.pack.compatibility.type",
    );
  });

  it("errors on unknown required capabilities and warns on unknown optional capabilities", () => {
    const required = validateCommandPack(
      buildCommandPack({
        pack: {
          compatibility: {
            contractVersion: CURRENT_COMMAND_PACK_CONTRACT_VERSION,
            requiredCapabilities: ["future-runtime-capability"],
            optionalCapabilities: [],
          },
        },
      }),
    );
    const optional = validateCommandPack(
      buildCommandPack({
        pack: {
          compatibility: {
            contractVersion: CURRENT_COMMAND_PACK_CONTRACT_VERSION,
            requiredCapabilities: [],
            optionalCapabilities: ["future-review-ui"],
          },
        },
      }),
    );

    expect(required.valid).toBe(false);
    expectSeverity(
      required,
      "command_pack.compatibility.requiredCapabilities.unknown",
      "error",
    );
    expect(optional.valid).toBe(true);
    expectSeverity(
      optional,
      "command_pack.compatibility.optionalCapabilities.unknown",
      "warning",
    );
  });

  it("requires commands to be a non-empty array and catches duplicate command ids", () => {
    const notArray = validateCommandPack(
      buildCommandPack({ envelope: { commands: "run-tests" } }),
    );
    const empty = validateCommandPack(buildCommandPack({ commands: [] }));
    const duplicate = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({ id: "duplicate" }),
          buildCommand({ id: "duplicate" }),
        ],
      }),
    );

    expect(notArray.valid).toBe(false);
    expectIssue(notArray, "command_pack.commands.type");
    expect(empty.valid).toBe(false);
    expectIssue(empty, "command_pack.commands.empty");
    expect(duplicate.valid).toBe(false);
    expectIssue(duplicate, "command_pack.command.id.duplicate");
  });

  it("requires command id, title, template, description, variables, and safety metadata", () => {
    const result = validateCommandPack(
      buildCommandPack({
        commands: [
          {
            id: "",
            title: " ",
            commandTemplate: "",
            description: "",
          },
        ],
      }),
    );

    expect(result.valid).toBe(false);
    expect(issueCodes(result)).toEqual(
      expect.arrayContaining([
        "command_pack.command.id.required",
        "command_pack.command.title.required",
        "command_pack.command.commandTemplate.required",
        "command_pack.command.description.required",
        "command_pack.command.variables.type",
        "command_pack.command.safety.required",
      ]),
    );
  });

  it("treats command templates as data without executing or invoking a shell", () => {
    const result = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate:
              "node -e \"throw new Error('command pack validator executed template')\"",
            variables: [],
          }),
        ],
      }),
    );

    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("validates variable names and template references", () => {
    const invalidVariableName = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: "pnpm test -- --filter {{bad-name}}",
            variables: [buildVariable({ name: "bad-name" })],
          }),
        ],
      }),
    );
    const undefinedVariable = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: "pnpm test -- --filter {{missing_filter}}",
            variables: [],
          }),
        ],
      }),
    );
    const unusedVariable = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: "pnpm test",
            variables: [buildVariable({ name: "unused_filter" })],
          }),
        ],
      }),
    );

    expect(invalidVariableName.valid).toBe(false);
    expectIssue(
      invalidVariableName,
      "command_pack.command.variable.name.format",
    );
    expectIssue(
      invalidVariableName,
      "command_pack.command.template.placeholder.invalid",
    );
    expect(undefinedVariable.valid).toBe(false);
    expectIssue(
      undefinedVariable,
      "command_pack.command.template.variable.undefined",
    );
    expect(unusedVariable.valid).toBe(true);
    expectSeverity(
      unusedVariable,
      "command_pack.command.variable.unused",
      "warning",
    );
  });

  it("rejects sensitive variables with raw literal defaults and unmarked secret-looking variables", () => {
    const rawDefault = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: "deploy --token {{access_token}}",
            variables: [
              buildVariable({
                name: "access_token",
                defaultValue: { kind: "literal", value: "example-token-value" },
                sensitivity: { kind: "sensitive", label: "Runtime token" },
              }),
            ],
          }),
        ],
      }),
    );
    const unmarkedSensitive = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate: "deploy --token {{api_token}}",
            variables: [buildVariable({ name: "api_token" })],
          }),
        ],
      }),
    );

    expect(rawDefault.valid).toBe(false);
    expectIssue(
      rawDefault,
      "command_pack.command.variable.sensitive_default.raw_literal",
    );
    expect(unmarkedSensitive.valid).toBe(false);
    expectIssue(
      unmarkedSensitive,
      "command_pack.command.variable.sensitive_marker.required",
    );
  });

  it("rejects secret-reference placeholders and pack data containing raw secret values", () => {
    const secretReferenceRawValue = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            secretReferences: [
              {
                id: "deploy_token",
                alias: "DEPLOY_TOKEN",
                value: "ghp_example1234567890abcdef1234567890",
              },
            ],
          }),
        ],
      }),
    );
    const rawSecretInTemplate = validateCommandPack(
      buildCommandPack({
        commands: [
          buildCommand({
            commandTemplate:
              "curl -H 'Authorization: Bearer ghp_example1234567890abcdef1234567890' https://example.com",
            variables: [],
          }),
        ],
      }),
    );

    expect(secretReferenceRawValue.valid).toBe(false);
    expectIssue(
      secretReferenceRawValue,
      "command_pack.command.secret_reference.raw_value",
    );
    expectIssue(secretReferenceRawValue, "command_pack.secret.raw_value");
    expect(rawSecretInTemplate.valid).toBe(false);
    expectIssue(rawSecretInTemplate, "command_pack.secret.raw_value");
  });

  it("warns on examples with credential-bearing URLs", () => {
    const result = validateCommandPack(
      buildCommandPack({
        envelope: {
          examples: [
            {
              title: "Do not use credential-bearing URLs",
              commandTemplate: "curl https://user:pass@example.com/service",
            },
          ],
        },
      }),
    );

    expect(result.valid).toBe(true);
    expectSeverity(result, "command_pack.example.credential_url", "warning");
  });

  it("rejects storage snapshot-shaped and import/export bundle-shaped objects", () => {
    const storageSnapshot = validateCommandPack({
      kind: "command-library-storage-snapshot",
      storageVersion: 1,
      library: {},
      metadata: {},
      sensitiveDataPolicy: {},
    });
    const importExportBundle = validateCommandPack({
      kind: "commandary-import-export-bundle",
      bundleVersion: 1,
      data: {},
      sensitivityPolicy: {},
      storageBoundary: {},
    });

    expect(storageSnapshot.valid).toBe(false);
    expectIssue(
      storageSnapshot,
      "command_pack.envelope.storage_snapshot.forbidden",
    );
    expect(importExportBundle.valid).toBe(false);
    expectIssue(
      importExportBundle,
      "command_pack.envelope.import_export_bundle.forbidden",
    );
  });

  it("rejects detectable executable install, lifecycle hook, and plugin markers", () => {
    const result = validateCommandPack(
      buildCommandPack({
        envelope: {
          installScript: "pnpm install",
          lifecycleHooks: { postinstall: "node setup.js" },
          pluginModule: "./plugin.js",
        },
      }),
    );

    expect(result.valid).toBe(false);
    expect(issueCodes(result)).toEqual(
      expect.arrayContaining([
        "command_pack.forbidden.executable_install_script",
        "command_pack.forbidden.lifecycle_hook",
        "command_pack.forbidden.plugin",
      ]),
    );
  });

  it("rejects detectable backend, API, sync, OpenAPI, and marketplace markers", () => {
    const result = validateCommandPack(
      buildCommandPack({
        envelope: {
          backend: {},
          api: {},
          sync: {},
          openapi: {},
          marketplace: {},
        },
      }),
    );

    expect(result.valid).toBe(false);
    expect(issueCodes(result)).toEqual(
      expect.arrayContaining([
        "command_pack.forbidden.backend",
        "command_pack.forbidden.api",
        "command_pack.forbidden.sync",
        "command_pack.forbidden.openapi",
        "command_pack.forbidden.marketplace",
      ]),
    );
  });

  it("returns structured path, code, message, and severity issue fields", () => {
    const result = validateCommandPack(
      buildCommandPack({ envelope: { kind: "wrong-kind" } }),
    );

    expect(result.valid).toBe(false);
    expect(result.issues[0]).toEqual({
      code: expect.any(String),
      path: expect.any(String),
      message: expect.any(String),
      severity: "error",
    });
  });

  it("does not mutate candidate input", () => {
    const candidate = buildCommandPack();
    const before = cloneJson(candidate);

    validateCommandPack(candidate);

    expect(candidate).toEqual(before);
  });

  it("keeps command pack validation independent from adapters and side-effect APIs", () => {
    const commandPacksSourceUrl = new URL(
      "../src/command-packs/",
      import.meta.url,
    );
    const commandPacksSourcePath = fileURLToPath(commandPacksSourceUrl);
    const sourceText = readdirSync(commandPacksSourcePath)
      .filter((fileName) => fileName.endsWith(".ts"))
      .map((fileName) =>
        readFileSync(new URL(fileName, commandPacksSourceUrl), "utf8"),
      )
      .join("\n");

    expect(sourceText).not.toMatch(/from\s+["'][^"']*@commandary\/cli/u);
    expect(sourceText).not.toMatch(
      /from\s+["'][^"']*@commandary\/storage-node/u,
    );
    expect(sourceText).not.toMatch(/from\s+["']node:/u);
    expect(sourceText).not.toMatch(/from\s+["'](?:node:)?fs/u);
    expect(sourceText).not.toMatch(/from\s+["'](?:node:)?child_process/u);
    expect(sourceText).not.toMatch(/from\s+["'][^"']*clipboard/u);
    expect(sourceText).not.toMatch(/\bprocess\.env(?:\.|\[)/u);
  });
});
