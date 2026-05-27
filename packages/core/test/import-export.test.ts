import { describe, expect, it } from "vitest";

import * as core from "@commandary/core";
import {
  COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
  CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
  checkImportExportBundleCompatibility,
  createImportExportIssue,
  defaultImportExportLiveTraceabilityBoundary,
  defaultImportExportSafetyPolicy,
  defaultImportExportSensitivityPolicy,
  defaultImportExportStorageBoundaryPolicy,
  defineCommand,
  defineCommandaryExportPlan,
  defineCommandaryImportExportBundle,
  defineCommandaryImportPlan,
  defineExportedCommandLibraryData,
  defineImportExportLibrarySummary,
  defineTag,
  defineVariable,
  defineWorkspace,
  importExportFailure,
  importExportSuccess,
  sensitiveVariableMarker,
  validValidationResult,
  variablePromptNeeded,
} from "@commandary/core";
import type {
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

  it("keeps import/export public exports independent from storage-node behavior", () => {
    const bundle = buildBundle();

    expect(core.COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND).toBe(
      COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
    );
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
