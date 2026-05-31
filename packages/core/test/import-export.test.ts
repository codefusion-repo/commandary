import { describe, expect, it } from "vitest";

import * as core from "@commandary/core";
import {
  COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
  CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
  applyCommandaryImportPlan,
  checkImportExportBundleCompatibility,
  createCommandaryExportBundle,
  createCommandaryExportPlan,
  createCommandaryImportPlan,
  createImportExportIssue,
  defaultImportExportLiveTraceabilityBoundary,
  defaultImportExportSafetyPolicy,
  defaultImportExportSensitivityPolicy,
  defaultImportExportStorageBoundaryPolicy,
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCommandSensitivityMetadata,
  defineCommandaryExportPlan,
  defineCommandaryImportExportBundle,
  defineCommandaryImportPlan,
  defineEnvironmentSource,
  defineExportedCommandLibraryData,
  defineImportExportLibrarySummary,
  defineSafetyClassification,
  defineSafetyMetadata,
  defineTag,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  importExportFailure,
  importExportSuccess,
  sensitiveVariableMarker,
  validateCommandaryImportExportBundle,
  validValidationResult,
  variablePromptNeeded,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandRecord,
  CommandaryImportExportBundle,
  ExportedCommandLibraryData,
  ImportExportIssue,
} from "@commandary/core";

describe("import/export contract", () => {
  it("constructs a versioned adapter-neutral bundle contract", () => {
    const data = buildExportedCommandLibraryData();
    const bundle = buildBundle(data);

    expect(bundle).toMatchObject({
      kind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
      metadata: {
        product: {
          productName: "Commandary",
          repositoryName: "codefusion-repo/commandary",
          contractName: "commandary-import-export-contract",
        },
        createdAt: "2026-05-27T00:00:00.000Z",
        description: "Portable command library exchange sample.",
        liveTraceability: defaultImportExportLiveTraceabilityBoundary,
      },
      sensitivityPolicy: defaultImportExportSensitivityPolicy,
      safetyPolicy: defaultImportExportSafetyPolicy,
      storageBoundary: defaultImportExportStorageBoundaryPolicy,
    });
    expect(bundle.compatibility.supportedBundleVersions).toEqual([
      CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    ]);
    expect(bundle.data).toEqual(data);
    expect("localStorage" in bundle.data).toBe(false);
    expect("importExportBundle" in bundle.data).toBe(false);
  });

  it("checks bundle compatibility as structured data", () => {
    const compatible = checkImportExportBundleCompatibility({
      kind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    });
    const futureVersion = checkImportExportBundleCompatibility({
      kind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION + 1,
    });
    const unsupportedKind = checkImportExportBundleCompatibility({
      kind: "other-bundle-kind",
      bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    });

    expect(compatible).toMatchObject({
      status: "compatible",
      issues: [],
    });
    expect(futureVersion).toMatchObject({
      status: "future-version",
      issues: [
        expect.objectContaining({
          code: "import_export.compatibility.version.future",
          category: "compatibility",
          severity: "error",
          recoverable: true,
        }),
      ],
    });
    expect(unsupportedKind).toMatchObject({
      status: "unsupported-kind",
      issues: [
        expect.objectContaining({
          code: "import_export.compatibility.kind.unsupported",
          path: "$.kind",
        }),
      ],
    });
  });

  it("represents import/export success and failure without throwing for normal invalid input", () => {
    const bundle = buildBundle();
    const warning = createWarningIssue();
    const blocking = createImportExportIssue({
      code: "import_export.validation.bundle.invalid",
      message: "Bundle did not match the import/export contract.",
      category: "validation",
      operation: "bundle-validation",
      path: "$",
      recoverable: true,
    });

    const success = importExportSuccess(bundle, [warning]);
    const failure = importExportFailure(blocking, [warning]);

    expect(success).toMatchObject({
      ok: true,
      value: bundle,
      issues: [expect.objectContaining({ severity: "warning" })],
    });
    expect(failure).toMatchObject({
      ok: false,
      error: {
        code: "import_export.validation.bundle.invalid",
        blocking: true,
      },
      issues: [expect.objectContaining({ severity: "warning" })],
    });
    expect(Object.isFrozen(success)).toBe(true);
    expect(Object.isFrozen(failure)).toBe(true);
  });

  it("excludes raw prompted sensitive runtime values by default", () => {
    const rawPromptedRuntimeValueSentinel = "runtime-value-sentinel";
    const bundle = buildBundle();
    const serializedContractData = JSON.stringify(bundle);

    expect(bundle.sensitivityPolicy).toMatchObject({
      rawPromptedSensitiveRuntimeValues: "excluded-by-default",
      sensitivityMarkers: "included",
      userWarningRequired: true,
    });
    expect(serializedContractData).toContain("runtime_value");
    expect(serializedContractData).toContain("prompted at runtime");
    expect(serializedContractData).not.toContain(rawPromptedRuntimeValueSentinel);
  });

  it("models import planning with warnings, blocking issues, conflicts, and no mutation boundary", () => {
    const compatibility = checkImportExportBundleCompatibility({
      kind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    });
    const warning = createWarningIssue();
    const blocking = createImportExportIssue({
      code: "import_export.validation.command_library.invalid",
      message: "Imported command library data failed validation.",
      category: "validation",
      operation: "import-planning",
      path: "$.data",
      recoverable: true,
    });
    const plan = defineCommandaryImportPlan({
      summary: buildSummary(),
      validation: {
        bundleShape: validValidationResult(),
        commandLibrary: validValidationResult(),
        compatibility,
      },
      expectedChanges: [
        {
          kind: "review-required",
          entity: "command",
          id: "command:deploy",
          message: "Imported command requires review before future run behavior.",
        },
      ],
      conflicts: [
        {
          code: "import_export.conflict.command.id",
          entity: "command",
          incomingId: "command:deploy",
          existingId: "command:deploy",
          message: "Incoming command id conflicts with an existing command id.",
          path: "$.data.commands[0].id",
          blocking: true,
        },
      ],
      issues: [warning, blocking],
    });

    expect(plan).toMatchObject({
      kind: "commandary-import-plan",
      bundleKind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      canApply: false,
      boundary: {
        mutatesStorage: false,
        executesCommands: false,
        resolvesVariables: false,
        accessesFilesystem: false,
        accessesClipboard: false,
        callsStorageAdapters: false,
      },
    });
    expect(plan.warnings).toEqual([
      expect.objectContaining({ code: warning.code, severity: "warning" }),
    ]);
    expect(plan.blockingIssues).toEqual([
      expect.objectContaining({ code: blocking.code, severity: "error" }),
    ]);
    expect(plan.conflicts).toEqual([
      expect.objectContaining({
        code: "import_export.conflict.command.id",
        blocking: true,
      }),
    ]);
  });

  it("models export planning with sensitivity warnings and no file serialization boundary", () => {
    const warning = createWarningIssue();
    const plan = defineCommandaryExportPlan({
      source: {
        kind: "commandary-local-library",
        label: "Local command library",
      },
      summary: buildSummary(),
      sensitivity: {
        hasSensitiveMarkers: true,
        hasSensitiveDefaults: false,
        rawPromptedSensitiveRuntimeValuesExcluded: true,
        bundleMayExposeSensitiveCommandText: true,
        userWarningRequired: true,
      },
      issues: [warning],
    });

    expect(plan).toMatchObject({
      kind: "commandary-export-plan",
      canExport: true,
      sensitivity: {
        hasSensitiveMarkers: true,
        rawPromptedSensitiveRuntimeValuesExcluded: true,
        userWarningRequired: true,
      },
      boundary: {
        accessesFilesystem: false,
        callsStorageAdapters: false,
        serializesFinalFiles: false,
      },
    });
    expect(plan.warnings).toEqual([
      expect.objectContaining({
        category: "sensitivity",
        operation: "export-planning",
      }),
    ]);
    expect(plan.blockingIssues).toEqual([]);
  });

  it("creates an export plan with structured sensitivity warnings", () => {
    const library = buildCommandLibrary();
    const result = createCommandaryExportPlan(library, {
      source: {
        kind: "commandary-local-library",
        label: "Local command library",
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.value).toMatchObject({
      kind: "commandary-export-plan",
      canExport: true,
      summary: {
        commandCount: 1,
        workspaceCount: 1,
        tagCount: 1,
        environmentCount: 1,
        environmentSourceCount: 1,
      },
      sensitivity: {
        hasSensitiveMarkers: true,
        hasSensitiveDefaults: false,
        rawPromptedSensitiveRuntimeValuesExcluded: true,
      },
    });
    expect(result.value.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "import_export.sensitivity.bundle_may_expose_metadata",
          category: "sensitivity",
        }),
        expect.objectContaining({
          code: "import_export.sensitivity.markers_included",
          category: "sensitivity",
        }),
      ]),
    );
    expect(result.value.boundary).toMatchObject({
      accessesFilesystem: false,
      callsStorageAdapters: false,
      serializesFinalFiles: false,
    });
  });

  it("creates an export bundle from valid command library data", () => {
    const library = buildCommandLibrary();
    const result = createCommandaryExportBundle(library, {
      metadata: {
        createdAt: "2026-05-27T00:00:00.000Z",
        description: "Portable export from shared core behavior.",
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.value).toMatchObject({
      kind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
      data: {
        id: library.id,
        name: library.name,
        commands: [
          expect.objectContaining({
            id: "command:deploy",
            commandTemplate: "deploy --value {{runtime_value}} --service {{service_name}}",
            environment: { kind: "baseline", name: "production" },
            environmentSource: {
              id: "source:manual",
              kind: "user-provided",
              label: "Manual values",
            },
          }),
        ],
      },
    });
    expect(result.value.data.commands[0]).not.toBe(library.commands[0]);
    expect("localStorage" in result.value.data).toBe(false);
    expect("importExportBundle" in result.value.data).toBe(false);
    expect(result.value.data.commands[0]?.safety).toEqual(
      library.commands[0]?.safety,
    );
    expect(result.value.data.commands[0]?.variables).toEqual(
      library.commands[0]?.variables,
    );
  });

  it("blocks export bundle creation for invalid command library data", () => {
    const validLibrary = buildCommandLibrary();
    const invalidCommand = {
      ...validLibrary.commands[0],
      commandTemplate: "",
    } as CommandRecord;
    const invalidLibrary = {
      ...validLibrary,
      commands: [invalidCommand],
    } as CommandLibrary;

    const planResult = createCommandaryExportPlan(invalidLibrary);
    const bundleResult = createCommandaryExportBundle(invalidLibrary);

    expect(planResult.ok).toBe(true);
    if (planResult.ok) {
      expect(planResult.value.canExport).toBe(false);
      expect(planResult.value.blockingIssues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: "import_export.validation.command_library.invalid",
          }),
        ]),
      );
    }
    expect(bundleResult).toMatchObject({
      ok: false,
      error: {
        code: "import_export.export.blocked",
        category: "validation",
      },
    });
  });

  it("validates a valid import/export bundle as untrusted input", () => {
    const bundle = createValidBehaviorBundle();
    const result = validateCommandaryImportExportBundle(bundle);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.value).toMatchObject({
      kind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      storageBoundary: defaultImportExportStorageBoundaryPolicy,
      sensitivityPolicy: {
        rawPromptedSensitiveRuntimeValues: "excluded-by-default",
      },
    });
    expect(result.value.data).toEqual(bundle.data);
  });

  it("rejects unsupported import bundle kind and version without throwing", () => {
    const bundle = createValidBehaviorBundle();
    const unsupportedKind = validateCommandaryImportExportBundle({
      ...bundle,
      kind: "not-commandary-import-export",
    });
    const futureVersion = validateCommandaryImportExportBundle({
      ...bundle,
      bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION + 1,
      compatibility: {
        ...bundle.compatibility,
        bundleVersion: CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION + 1,
      },
    });

    expect(unsupportedKind).toMatchObject({
      ok: false,
      issues: expect.arrayContaining([
        expect.objectContaining({
          code: "import_export.compatibility.kind.unsupported",
          category: "compatibility",
        }),
      ]),
    });
    expect(futureVersion).toMatchObject({
      ok: false,
      issues: expect.arrayContaining([
        expect.objectContaining({
          code: "import_export.compatibility.version.future",
          category: "compatibility",
        }),
      ]),
    });
  });

  it("creates an import plan without mutating bundle or target data", () => {
    const bundle = createValidBehaviorBundle();
    const target = buildTargetCommandLibrary();
    const beforeBundle = JSON.stringify(bundle);
    const beforeTarget = JSON.stringify(target);
    const result = createCommandaryImportPlan(bundle, { targetLibrary: target });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(JSON.stringify(bundle)).toBe(beforeBundle);
    expect(JSON.stringify(target)).toBe(beforeTarget);
    expect(result.value).toMatchObject({
      kind: "commandary-import-plan",
      canApply: true,
      conflictStrategy: "block",
      summary: {
        commandCount: 1,
        workspaceCount: 1,
        tagCount: 1,
        environmentCount: 1,
        environmentSourceCount: 1,
      },
      boundary: {
        mutatesStorage: false,
        executesCommands: false,
        resolvesVariables: false,
        accessesFilesystem: false,
        accessesClipboard: false,
        callsStorageAdapters: false,
      },
    });
    expect(result.value.expectedChanges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "review-required",
          entity: "command",
          id: "command:deploy",
        }),
      ]),
    );
    expect(result.value.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "import_export.safety.imported_commands_require_review",
          category: "safety",
        }),
      ]),
    );
  });

  it("detects duplicate incoming ids and target id conflicts", () => {
    const duplicateData = buildExportedCommandLibraryData();
    const duplicateCommand = duplicateData.commands[0];
    if (duplicateCommand === undefined) {
      throw new Error("Expected duplicate id fixture to include a command.");
    }
    const duplicateBundle = defineCommandaryImportExportBundle({
      data: defineExportedCommandLibraryData({
        ...duplicateData,
        commands: [duplicateCommand, duplicateCommand],
      }),
    });
    const duplicatePlan = createCommandaryImportPlan(duplicateBundle);
    const conflictPlan = createCommandaryImportPlan(createValidBehaviorBundle(), {
      targetLibrary: buildTargetCommandLibrary({ commandId: "command:deploy" }),
    });

    expect(duplicatePlan.ok).toBe(true);
    if (duplicatePlan.ok) {
      expect(duplicatePlan.value.canApply).toBe(false);
      expect(duplicatePlan.value.conflicts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: "import_export.conflict.incoming_command.id.duplicate",
            blocking: true,
          }),
        ]),
      );
    }

    expect(conflictPlan.ok).toBe(true);
    if (conflictPlan.ok) {
      expect(conflictPlan.value.canApply).toBe(false);
      expect(conflictPlan.value.conflicts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: "import_export.conflict.target_command.id",
            incomingId: "command:deploy",
            existingId: "command:deploy",
            blocking: true,
          }),
        ]),
      );
    }
  });

  it("applies an import plan as a pure in-memory command-library merge", () => {
    const bundle = createValidBehaviorBundle();
    const target = buildTargetCommandLibrary();
    const beforeBundle = JSON.stringify(bundle);
    const beforeTarget = JSON.stringify(target);
    const planResult = createCommandaryImportPlan(bundle, {
      targetLibrary: target,
    });

    expect(planResult.ok).toBe(true);
    if (!planResult.ok) {
      return;
    }

    const applyResult = applyCommandaryImportPlan({
      plan: planResult.value,
      bundle,
      targetLibrary: target,
    });

    expect(applyResult.ok).toBe(true);
    if (!applyResult.ok) {
      return;
    }

    expect(applyResult.value).not.toBe(target);
    expect(applyResult.value.id).toBe(target.id);
    expect(applyResult.value.commands.map((command) => command.id)).toEqual([
      "command:target-only",
      "command:deploy",
    ]);
    expect(applyResult.value.workspaces.map((workspace) => workspace.id)).toEqual([
      "workspace:target",
      "workspace:web-app",
    ]);
    expect(JSON.stringify(bundle)).toBe(beforeBundle);
    expect(JSON.stringify(target)).toBe(beforeTarget);
  });

  it("refuses to apply a blocking import plan", () => {
    const bundle = createValidBehaviorBundle();
    const planResult = createCommandaryImportPlan(bundle, {
      targetLibrary: buildTargetCommandLibrary({ commandId: "command:deploy" }),
    });

    expect(planResult.ok).toBe(true);
    if (!planResult.ok) {
      return;
    }

    const applyResult = applyCommandaryImportPlan({
      plan: planResult.value,
      bundle,
      targetLibrary: buildTargetCommandLibrary({ commandId: "command:deploy" }),
    });

    expect(applyResult).toMatchObject({
      ok: false,
      error: {
        code: "import_export.apply.plan.blocked",
      },
    });
  });

  it("excludes exported raw prompted runtime values and rejects them in imported bundles", () => {
    const rawPromptedRuntimeValueSentinel = "runtime-value-sentinel";
    const library = buildCommandLibraryWithRuntimeValueSentinel(
      rawPromptedRuntimeValueSentinel,
    );
    const exportResult = createCommandaryExportBundle(library);

    expect(exportResult.ok).toBe(true);
    if (!exportResult.ok) {
      return;
    }

    const exportedContractData = JSON.stringify(exportResult.value);
    expect(exportedContractData).not.toContain(rawPromptedRuntimeValueSentinel);

    const poisonedBundle = {
      ...exportResult.value,
      data: {
        ...exportResult.value.data,
        commands: [
          {
            ...exportResult.value.data.commands[0],
            providedValues: {
              runtime_value: rawPromptedRuntimeValueSentinel,
            },
          },
        ],
      },
    };
    const importValidation = validateCommandaryImportExportBundle(poisonedBundle);

    expect(importValidation).toMatchObject({
      ok: false,
      issues: expect.arrayContaining([
        expect.objectContaining({
          code: "import_export.validation.bundle_shape.invalid",
          validationIssues: expect.arrayContaining([
            expect.objectContaining({
              code: "import_export.bundle.raw_runtime_value.excluded",
            }),
          ]),
        }),
      ]),
    });
  });

  it("keeps import/export public exports independent from storage-node behavior", () => {
    const bundle = buildBundle();

    expect(core.COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND).toBe(
      COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
    );
    expect(typeof core.createCommandaryExportPlan).toBe("function");
    expect(typeof core.createCommandaryExportBundle).toBe("function");
    expect(typeof core.validateCommandaryImportExportBundle).toBe("function");
    expect(typeof core.createCommandaryImportPlan).toBe("function");
    expect(typeof core.applyCommandaryImportPlan).toBe("function");
    expect(bundle.kind).not.toBe("command-library-storage-snapshot");
    expect(bundle.storageBoundary).toEqual({
      storageSnapshots: "local-persistence-only",
      importExportBundles: "portable-exchange-contract",
      storageAdapterJson: "not-import-export-contract",
      adapterNeutral: true,
    });
    expect("createJsonFileCommandLibraryStorageAdapter" in core).toBe(false);
  });
});

function buildBundle(
  data: ExportedCommandLibraryData = buildExportedCommandLibraryData(),
): CommandaryImportExportBundle {
  return defineCommandaryImportExportBundle({
    metadata: {
      createdAt: "2026-05-27T00:00:00.000Z",
      description: "Portable command library exchange sample.",
      source: {
        kind: "commandary-local-library",
        label: "Local command library",
      },
    },
    data,
  });
}

function createValidBehaviorBundle(): CommandaryImportExportBundle {
  const result = createCommandaryExportBundle(buildCommandLibrary(), {
    metadata: {
      createdAt: "2026-05-27T00:00:00.000Z",
      description: "Portable command library exchange sample.",
      source: {
        kind: "commandary-local-library",
        label: "Local command library",
      },
    },
  });

  if (!result.ok) {
    throw new Error("Expected behavior fixture export bundle to be valid.");
  }

  return result.value;
}

function buildCommandLibrary(): CommandLibrary {
  const workspace = defineWorkspace({
    id: "workspace:web-app",
    name: "Web App",
    context: "workspace root",
  });
  const tag = defineTag({ id: "tag:deploy", label: "deploy" });
  const environment = defineBaselineEnvironment("production");
  const environmentSource = defineEnvironmentSource({
    id: "source:manual",
    kind: "user-provided",
    label: "Manual values",
  });
  const runtimeValue = defineVariable({
    name: "runtime_value",
    sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
    prompt: variablePromptNeeded({ label: "Runtime value" }),
  });
  const serviceName = defineVariable({
    name: "service_name",
    defaultValue: literalVariableDefault("web"),
  });
  const command = defineCommand({
    id: "command:deploy",
    title: "Deploy service",
    commandTemplate: "deploy --value {{runtime_value}} --service {{service_name}}",
    tags: [tag],
    environment,
    environmentSource,
    variables: [runtimeValue, serviceName],
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: [runtimeValue.name],
    }),
    safety: defineSafetyMetadata({
      classification: defineSafetyClassification({
        riskLevel: "high",
        decision: "requires-confirmation",
        warnings: [
          {
            code: "safety.warning.production-context",
            message: "Production context requires review.",
            riskLevel: "high",
          },
        ],
      }),
    }),
  });

  return defineCommandLibrary({
    id: "library:portable",
    name: "Portable command library",
    commands: [command],
    workspaces: [workspace],
    tags: [tag],
    environments: [environment],
    environmentSources: [environmentSource],
  });
}

function buildTargetCommandLibrary(
  input: { readonly commandId?: string } = {},
): CommandLibrary {
  const workspace = defineWorkspace({
    id: "workspace:target",
    name: "Target Workspace",
  });
  const tag = defineTag({ id: "tag:target", label: "target" });
  const command = defineCommand({
    id: input.commandId ?? "command:target-only",
    title: "Target command",
    commandTemplate: "pnpm test",
    tags: [tag],
  });

  return defineCommandLibrary({
    id: "library:target",
    name: "Target command library",
    commands: [command],
    workspaces: [workspace],
    tags: [tag],
  });
}

function buildCommandLibraryWithRuntimeValueSentinel(
  runtimeValueSentinel: string,
): CommandLibrary {
  const library = buildCommandLibrary();
  const commandWithRuntimeValue = {
    ...library.commands[0],
    providedValues: {
      runtime_value: runtimeValueSentinel,
    },
    materializedCommandText: `deploy --value ${runtimeValueSentinel}`,
  } as unknown as CommandRecord;

  return defineCommandLibrary({
    id: library.id,
    name: library.name,
    commands: [commandWithRuntimeValue],
    workspaces: library.workspaces,
    tags: library.tags,
    environments: library.environments,
    environmentSources: library.environmentSources,
  });
}

function buildExportedCommandLibraryData(): ExportedCommandLibraryData {
  const workspace = defineWorkspace({
    id: "workspace:web-app",
    name: "Web App",
  });
  const tag = defineTag({ id: "tag:deploy", label: "deploy" });
  const runtimeValue = defineVariable({
    name: "runtime_value",
    sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
    prompt: variablePromptNeeded({ label: "Runtime value" }),
  });
  const command = defineCommand({
    id: "command:deploy",
    title: "Deploy service",
    commandTemplate: "deploy --value {{runtime_value}}",
    tags: [tag],
    variables: [runtimeValue],
  });

  return defineExportedCommandLibraryData({
    id: "library:portable",
    name: "Portable command library",
    commands: [command],
    workspaces: [workspace],
    tags: [tag],
  });
}

function buildSummary() {
  return defineImportExportLibrarySummary({
    commandCount: 1,
    workspaceCount: 1,
    tagCount: 1,
    environmentCount: 0,
    environmentSourceCount: 0,
  });
}

function createWarningIssue(): ImportExportIssue {
  return createImportExportIssue({
    code: "import_export.sensitivity.bundle_may_expose_metadata",
    message:
      "Exported bundles can expose command text, paths, metadata, defaults, and markers.",
    severity: "warning",
    category: "sensitivity",
    operation: "export-planning",
    recoverable: true,
    blocking: false,
  });
}
