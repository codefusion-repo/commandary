import { describe, expect, it } from "vitest";

import {
  associateWorkspace,
  commandaryCoreBootstrapMarker,
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCommandSensitivityMetadata,
  defineCopyIntent,
  defineCustomEnvironment,
  defineEnvironmentSource,
  defineImportExportBundlePlaceholder,
  defineLocalStorageReference,
  defineRunIntent,
  defineSafetyClassification,
  defineSafetyMetadata,
  defineTag,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  secretReferenceVariableDefault,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";

describe("core domain model", () => {
  it("exports the shared core package marker through the package entrypoint", () => {
    expect(commandaryCoreBootstrapMarker).toBe("commandary-core");
  });

  it("constructs command records through public exports", () => {
    const workspace = defineWorkspace({
      id: "workspace:web-app",
      name: "Web App",
      context: "project repository",
    });
    const tag = defineTag({ id: "tag:test", label: "testing" });
    const environment = defineBaselineEnvironment("development");
    const environmentSource = defineEnvironmentSource({
      id: "source:manual",
      kind: "user-provided",
      label: "Manual values",
    });
    const filterVariable = defineVariable({
      name: "test_filter",
      defaultValue: literalVariableDefault("smoke"),
    });
    const tokenVariable = defineVariable({
      name: "api_token",
      sensitivity: sensitiveVariableMarker({ label: "runtime token" }),
      prompt: variablePromptNeeded({ label: "Token value" }),
    });
    const safety = defineSafetyMetadata({
      classification: defineSafetyClassification({
        riskLevel: "unclassified",
        decision: "unclassified",
      }),
    });

    const command = defineCommand({
      id: "command:test-web-app",
      title: "Run web smoke tests",
      commandTemplate: "pnpm test -- --filter {{test_filter}}",
      description: "Runs a focused local test command.",
      workspace: associateWorkspace({
        workspaceId: workspace.id,
        label: workspace.name,
      }),
      tags: [tag],
      environment,
      environmentSource,
      variables: [filterVariable, tokenVariable],
      sensitivity: defineCommandSensitivityMetadata({
        sensitiveVariableNames: [tokenVariable.name],
      }),
      safety,
    });

    expect(command).toMatchObject({
      id: "command:test-web-app",
      title: "Run web smoke tests",
      commandTemplate: "pnpm test -- --filter {{test_filter}}",
      workspace: { workspaceId: "workspace:web-app", label: "Web App" },
      environment: { kind: "baseline", name: "development" },
      environmentSource: {
        id: "source:manual",
        kind: "user-provided",
        label: "Manual values",
      },
      safety: {
        classification: {
          riskLevel: "unclassified",
          decision: "unclassified",
          warnings: [],
        },
      },
    });
    expect(command.tags).toEqual([tag]);
    expect(command.variables).toEqual([filterVariable, tokenVariable]);
    expect(command.sensitivity.sensitiveVariableNames).toEqual(["api_token"]);
  });

  it("represents workspace, tag, and environment metadata", () => {
    const workspace = defineWorkspace({
      id: "workspace:ops",
      name: "Operations",
      description: "Operational command context.",
    });
    const tag = defineTag({
      id: "tag:database",
      label: "database",
      description: "Database-related commands.",
    });
    const production = defineBaselineEnvironment("production");
    const custom = defineCustomEnvironment("qa-review", {
      description: "Project-specific review environment.",
    });

    expect(workspace).toMatchObject({
      id: "workspace:ops",
      name: "Operations",
    });
    expect(tag).toMatchObject({ id: "tag:database", label: "database" });
    expect(production).toEqual({ kind: "baseline", name: "production" });
    expect(custom).toEqual({
      kind: "custom",
      name: "qa-review",
      description: "Project-specific review environment.",
    });
  });

  it("represents variable defaults, prompt needs, and sensitivity markers", () => {
    const plainVariable = defineVariable({
      name: "service_name",
      defaultValue: literalVariableDefault("web"),
    });
    const sensitiveVariable = defineVariable({
      name: "deployment_token",
      sensitivity: sensitiveVariableMarker({ label: "provided at runtime" }),
      prompt: variablePromptNeeded({ label: "Deployment token" }),
    });
    const secretBackedVariable = defineVariable({
      name: "prod_token",
      defaultValue: secretReferenceVariableDefault({
        secretId: "secret:prod_token",
        alias: "Production token",
        vaultId: "vault:local",
        scope: "workspace:web-app",
      }),
      sensitivity: sensitiveVariableMarker({ label: "stored in local vault" }),
    });

    expect(plainVariable.defaultValue).toEqual({
      kind: "literal",
      value: "web",
    });
    expect(plainVariable.sensitivity).toEqual({ kind: "not-sensitive" });
    expect(sensitiveVariable.defaultValue).toEqual({ kind: "not-provided" });
    expect(sensitiveVariable.sensitivity).toEqual({
      kind: "sensitive",
      label: "provided at runtime",
    });
    expect(sensitiveVariable.prompt).toEqual({
      kind: "prompt-needed",
      label: "Deployment token",
    });
    expect(secretBackedVariable.defaultValue).toEqual({
      kind: "secret-reference",
      secretId: "secret:prod_token",
      alias: "Production token",
      vaultId: "vault:local",
      scope: "workspace:web-app",
    });
  });

  it("keeps copy and run intents as separate product concepts", () => {
    const environmentSource = defineEnvironmentSource({
      id: "source:local-environment",
      kind: "local-environment",
      label: "Visible local environment source",
    });

    const copyIntent = defineCopyIntent({
      commandId: "command:test-web-app",
      environmentSource,
    });
    const runIntent = defineRunIntent({
      commandId: "command:test-web-app",
      workspaceId: "workspace:web-app",
      environmentSource,
      executionContext: {
        shell: "user-selected shell",
        workingDirectory: "workspace root",
      },
    });

    expect(copyIntent).toEqual({
      kind: "copy",
      commandId: "command:test-web-app",
      environmentSource,
      materializeSensitiveValues: false,
    });
    expect(runIntent).toEqual({
      kind: "run",
      commandId: "command:test-web-app",
      workspaceId: "workspace:web-app",
      environmentSource,
      executionContext: {
        shell: "user-selected shell",
        workingDirectory: "workspace root",
      },
    });
  });

  it("composes a local command library without persistence behavior", () => {
    const workspace = defineWorkspace({
      id: "workspace:web-app",
      name: "Web App",
    });
    const tag = defineTag({ id: "tag:test", label: "testing" });
    const environment = defineBaselineEnvironment("test");
    const environmentSource = defineEnvironmentSource({
      id: "source:manual-test",
      kind: "user-provided",
      label: "Manual test values",
    });
    const command = defineCommand({
      id: "command:unit-tests",
      title: "Run unit tests",
      commandTemplate: "pnpm test",
      workspace: associateWorkspace({ workspaceId: workspace.id }),
      tags: [tag],
      environment,
      environmentSource,
    });
    const localStorage = defineLocalStorageReference({
      label: "User-owned local library",
    });
    const importExportBundle = defineImportExportBundlePlaceholder({
      description: "Portable bundle shape is intentionally deferred.",
    });

    const library = defineCommandLibrary({
      id: "library:local",
      name: "Local command library",
      commands: [command],
      workspaces: [workspace],
      tags: [tag],
      environments: [environment],
      environmentSources: [environmentSource],
      localStorage,
      importExportBundle,
    });

    expect(library.commands).toEqual([command]);
    expect(library.workspaces).toEqual([workspace]);
    expect(library.tags).toEqual([tag]);
    expect(library.environments).toEqual([environment]);
    expect(library.environmentSources).toEqual([environmentSource]);
    expect(library.localStorage).toEqual({
      kind: "local-storage-reference",
      ownership: "local-user-owned",
      label: "User-owned local library",
    });
    expect(library.importExportBundle).toEqual({
      kind: "import-export-bundle",
      format: "deferred",
      ownership: "portable-user-owned",
      includesSafetyMetadata: true,
      includesSensitivityMarkers: true,
      description: "Portable bundle shape is intentionally deferred.",
    });
  });

  it("uses sensitivity markers without fixture secrets", () => {
    const sensitiveVariable = defineVariable({
      name: "runtime_credential",
      sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
      prompt: variablePromptNeeded({ label: "Runtime credential" }),
    });

    expect(sensitiveVariable.defaultValue).toEqual({ kind: "not-provided" });
    expect(Object.keys(sensitiveVariable.defaultValue)).toEqual(["kind"]);
    expect(sensitiveVariable.sensitivity).toEqual({
      kind: "sensitive",
      label: "prompted at runtime",
    });
  });
});
