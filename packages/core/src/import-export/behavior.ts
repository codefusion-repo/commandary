import type { CommandRecord } from "../domain/command.ts";
import type {
  BaselineEnvironmentMetadata,
  CustomEnvironmentMetadata,
  EnvironmentMetadata,
  EnvironmentSource,
} from "../domain/environment.ts";
import { defineCommandLibrary } from "../domain/library.ts";
import type { CommandLibrary } from "../domain/library.ts";
import type { SafetyMetadata } from "../domain/safety.ts";
import type { Tag } from "../domain/tag.ts";
import type { VariableDefinition } from "../domain/variable.ts";
import type { Workspace, WorkspaceAssociation } from "../domain/workspace.ts";
import { validateCommandLibrary } from "../validation/library.ts";
import { createValidationIssue, validationResultFromIssues } from "../validation/result.ts";
import type { ValidationIssue, ValidationResult } from "../validation/result.ts";
import { fieldPath, indexPath, isRecord } from "../validation/utils.ts";
import {
  COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
  CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
  defaultImportExportLiveTraceabilityBoundary,
  defaultImportExportProductIdentity,
  defaultImportExportSafetyPolicy,
  defaultImportExportSensitivityPolicy,
  defaultImportExportStorageBoundaryPolicy,
  defineCommandaryImportExportBundle,
  defineExportedCommandLibraryData,
} from "./bundle.ts";
import type {
  CommandaryImportExportBundle,
  CommandaryImportExportBundleKind,
  ExportedCommandLibraryData,
  ImportExportBundleCompatibilityMetadata,
  ImportExportBundleMetadataInput,
  ImportExportBundleSafetyPolicy,
  ImportExportBundleSensitivityPolicy,
  ImportExportBundleVersion,
  ImportExportMetadataSourceKind,
  ImportExportSourceMetadata,
  ImportExportStorageBoundaryPolicy,
  ImportExportTargetMetadata,
} from "./bundle.ts";
import { checkImportExportBundleCompatibility } from "./compatibility.ts";
import type { ImportExportBundleCompatibility } from "./compatibility.ts";
import {
  defineCommandaryExportPlan,
  defineCommandaryImportPlan,
  defineImportExportLibrarySummary,
} from "./plan.ts";
import type {
  CommandaryExportBundleResult,
  CommandaryExportPlanningResult,
  CommandaryImportPlan,
  CommandaryImportPlanningResult,
  ExportPlanSensitivitySummary,
  ImportExportLibrarySummary,
  ImportPlanConflict,
  ImportPlanConflictStrategy,
  ImportPlanExpectedChange,
  ImportPlanValidationSummary,
} from "./plan.ts";
import {
  createImportExportIssue,
  importExportFailure,
  importExportSuccess,
  isBlockingImportExportIssue,
} from "./result.ts";
import type {
  ImportExportIssue,
  ImportExportIssueCategory,
  ImportExportOperationKind,
  ImportExportResult,
} from "./result.ts";

export interface CommandaryExportPlanOptions {
  readonly source?: ImportExportSourceMetadata;
}

export interface CommandaryExportBundleOptions {
  readonly source?: ImportExportSourceMetadata;
  readonly metadata?: ImportExportBundleMetadataInput;
}

export interface CommandaryImportPlanOptions {
  readonly targetLibrary?: CommandLibrary;
  readonly target?: ImportExportTargetMetadata;
  readonly conflictStrategy?: ImportPlanConflictStrategy;
}

export interface ApplyCommandaryImportPlanInput {
  readonly plan: CommandaryImportPlan;
  readonly bundle: unknown;
  readonly targetLibrary?: CommandLibrary;
  readonly target?: ImportExportTargetMetadata;
}

export type CommandaryImportExportBundleValidationResult =
  ImportExportResult<CommandaryImportExportBundle>;

export type CommandaryImportApplyResult = ImportExportResult<CommandLibrary>;

interface BundleAnalysis {
  readonly bundle?: CommandaryImportExportBundle;
  readonly bundleShape: ValidationResult;
  readonly commandLibrary: ValidationResult;
  readonly compatibility: ImportExportBundleCompatibility;
  readonly issues: readonly ImportExportIssue[];
  readonly rawData?: unknown;
  readonly rawSource?: ImportExportSourceMetadata;
  readonly bundleVersion: ImportExportBundleVersion;
}

type EntityWithId = Readonly<{ readonly id: string }>;

const IMPORT_EXPORT_METADATA_SOURCE_KINDS = [
  "commandary-local-library",
  "commandary-adapter",
  "unknown",
] as const satisfies readonly ImportExportMetadataSourceKind[];

const FORBIDDEN_RAW_RUNTIME_VALUE_FIELDS = [
  "materializedCommandText",
  "materializedSensitiveValues",
  "providedValues",
  "rawPromptedSensitiveRuntimeValue",
  "rawPromptedSensitiveRuntimeValues",
  "resolvedValues",
  "runtimeValue",
  "runtimeValues",
] as const;

export function createCommandaryExportPlan(
  library: CommandLibrary,
  options: CommandaryExportPlanOptions = {},
): CommandaryExportPlanningResult {
  const validation = validateCommandLibrary(library);
  const sensitivity = summarizeExportSensitivity(library);
  const issues = [
    ...createExportValidationIssues(validation),
    createBundleDisclosureIssue("export-planning"),
    ...createSensitivityMarkerIssues(sensitivity, "export-planning"),
  ];
  const plan = defineCommandaryExportPlan({
    ...(options.source === undefined ? {} : { source: options.source }),
    summary: summarizeLibraryLike(library),
    sensitivity,
    issues,
  });

  return importExportSuccess(plan, issues);
}

export function createCommandaryExportBundle(
  library: CommandLibrary,
  options: CommandaryExportBundleOptions = {},
): CommandaryExportBundleResult {
  const planResult = createCommandaryExportPlan(library, {
    ...(options.source === undefined ? {} : { source: options.source }),
  });
  if (!planResult.ok) {
    return planResult;
  }

  const plan = planResult.value;

  if (!plan.canExport) {
    const error = createImportExportIssue({
      code: "import_export.export.blocked",
      message:
        "Command library export is blocked by validation issues in the export plan.",
      category: "validation",
      operation: "export-create",
      recoverable: true,
    });

    return importExportFailure(error, [...plan.issues, error]);
  }

  const metadata = createBundleMetadataInput(options);
  const bundle = defineCommandaryImportExportBundle({
    ...(metadata === undefined ? {} : { metadata }),
    data: toExportedCommandLibraryData(library),
  });

  return importExportSuccess(bundle, plan.issues);
}

export function validateCommandaryImportExportBundle(
  bundle: unknown,
): CommandaryImportExportBundleValidationResult {
  const analysis = analyzeImportExportBundle(bundle);
  const blockingIssues = analysis.issues.filter(isBlockingImportExportIssue);

  if (analysis.bundle === undefined || blockingIssues.length > 0) {
    const error = createImportExportIssue({
      code: "import_export.validation.bundle.invalid",
      message:
        "Import/export bundle does not match the Commandary portable bundle contract.",
      category: "validation",
      operation: "bundle-validation",
      path: "$",
      recoverable: true,
      validationIssues: [
        ...analysis.bundleShape.issues,
        ...analysis.commandLibrary.issues,
      ],
    });

    return importExportFailure(error, [...analysis.issues, error]);
  }

  return importExportSuccess(analysis.bundle, analysis.issues);
}

export function createCommandaryImportPlan(
  bundle: unknown,
  options: CommandaryImportPlanOptions = {},
): CommandaryImportPlanningResult {
  const analysis = analyzeImportExportBundle(bundle);
  const targetValidation =
    options.targetLibrary === undefined
      ? undefined
      : validateCommandLibrary(options.targetLibrary, "$.targetLibrary");
  const conflictStrategy = options.conflictStrategy ?? "block";
  const targetValidationIssues =
    targetValidation === undefined || targetValidation.valid
      ? []
      : [
          createImportExportIssue({
            code: "import_export.validation.target_command_library.invalid",
            message:
              "Target command library data failed validation before import planning.",
            category: "validation",
            operation: "import-planning",
            path: "$.targetLibrary",
            recoverable: true,
            validationIssues: targetValidation.issues,
          }),
        ];
  const rawDuplicateConflicts = detectDuplicateIncomingIdConflicts(
    analysis.rawData,
  );
  const targetConflicts =
    analysis.bundle === undefined || options.targetLibrary === undefined
      ? []
      : detectTargetIdConflicts(
          analysis.bundle.data,
          options.targetLibrary,
          conflictStrategy,
        );
  const conflicts = [...rawDuplicateConflicts, ...targetConflicts];
  const expectedChanges =
    analysis.bundle === undefined
      ? []
      : createExpectedImportChanges(
          analysis.bundle.data,
          targetConflicts,
          conflictStrategy,
        );
  const safetyIssues =
    analysis.bundle === undefined
      ? []
      : createImportSafetyIssues(analysis.bundle.data);
  const sensitivityIssues =
    analysis.bundle === undefined
      ? []
      : createImportSensitivityIssues(analysis.bundle.data);
  const conflictIssues = conflicts.map(importPlanConflictToIssue);
  const issues = [
    ...analysis.issues,
    ...targetValidationIssues,
    ...conflictIssues,
    ...safetyIssues,
    ...sensitivityIssues,
  ];
  const validation = createImportPlanValidationSummary({
    bundleShape: analysis.bundleShape,
    commandLibrary: analysis.commandLibrary,
    compatibility: analysis.compatibility,
    ...(targetValidation === undefined
      ? {}
      : { targetCommandLibrary: targetValidation }),
  });
  const planSource = analysis.bundle?.metadata.source ?? analysis.rawSource;
  const plan = defineCommandaryImportPlan({
    bundleVersion: analysis.bundleVersion,
    ...(planSource === undefined ? {} : { source: planSource }),
    ...(options.target === undefined ? {} : { target: options.target }),
    summary:
      analysis.bundle === undefined
        ? summarizeRawBundleData(analysis.rawData)
        : summarizeExportedCommandLibraryData(analysis.bundle.data),
    validation,
    conflictStrategy,
    expectedChanges,
    conflicts,
    issues,
  });

  return importExportSuccess(plan, issues);
}

export function applyCommandaryImportPlan(
  input: ApplyCommandaryImportPlanInput,
): CommandaryImportApplyResult {
  if (input.plan.kind !== "commandary-import-plan") {
    const error = createImportExportIssue({
      code: "import_export.apply.plan.invalid",
      message: "Import apply requires a Commandary import plan.",
      category: "operation",
      operation: "import-apply",
      recoverable: true,
    });

    return importExportFailure(error, [error]);
  }

  if (!input.plan.canApply) {
    const error = createImportExportIssue({
      code: "import_export.apply.plan.blocked",
      message: "Import apply refused a plan with blocking issues or conflicts.",
      category: "operation",
      operation: "import-apply",
      recoverable: true,
    });

    return importExportFailure(error, [...input.plan.issues, error]);
  }

  const bundleValidation = validateCommandaryImportExportBundle(input.bundle);
  if (!bundleValidation.ok) {
    const error = createImportExportIssue({
      code: "import_export.apply.bundle.invalid",
      message: "Import apply requires a valid import/export bundle.",
      category: "validation",
      operation: "import-apply",
      recoverable: true,
    });

    return importExportFailure(error, [...bundleValidation.issues, error]);
  }

  const refreshedPlanResult = createCommandaryImportPlan(bundleValidation.value, {
    ...(input.targetLibrary === undefined
      ? {}
      : { targetLibrary: input.targetLibrary }),
    ...(input.target === undefined ? {} : { target: input.target }),
    conflictStrategy: input.plan.conflictStrategy,
  });
  if (!refreshedPlanResult.ok) {
    return refreshedPlanResult;
  }

  const refreshedPlan = refreshedPlanResult.value;

  if (!refreshedPlan.canApply) {
    const error = createImportExportIssue({
      code: "import_export.apply.plan.stale_or_conflicting",
      message:
        "Import apply refused because the bundle and target no longer produce an applyable plan.",
      category: "operation",
      operation: "import-apply",
      recoverable: true,
    });

    return importExportFailure(error, [...refreshedPlan.issues, error]);
  }

  if (
    !summariesMatch(
      input.plan.summary,
      summarizeExportedCommandLibraryData(bundleValidation.value.data),
    )
  ) {
    const error = createImportExportIssue({
      code: "import_export.apply.plan_bundle_mismatch",
      message:
        "Import apply refused because the plan summary does not match the bundle data.",
      category: "operation",
      operation: "import-apply",
      recoverable: true,
    });

    return importExportFailure(error, [...input.plan.issues, error]);
  }

  const library = mergeImportedCommandLibraryData({
    incoming: bundleValidation.value.data,
    conflictStrategy: input.plan.conflictStrategy,
    ...(input.targetLibrary === undefined
      ? {}
      : { target: input.targetLibrary }),
  });

  return importExportSuccess(library, refreshedPlan.issues);
}

function analyzeImportExportBundle(bundle: unknown): BundleAnalysis {
  const shapeIssues: ValidationIssue[] = [];
  const record = requireRecordForBundle(bundle, "$", "Bundle", shapeIssues);
  const kind = readStringField(record, "kind");
  const bundleVersion = readIntegerField(record, "bundleVersion");
  const rawData = record?.["data"];

  if (record !== undefined) {
    validateLiteralField(
      record,
      "kind",
      COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
      "$",
      "import_export.bundle.kind.unsupported",
      "Bundle kind",
      shapeIssues,
    );
    validatePositiveIntegerField(
      record,
      "bundleVersion",
      "$",
      "import_export.bundle.bundleVersion.type",
      "Bundle version",
      shapeIssues,
    );
    validateBundleMetadata(record["metadata"], "$.metadata", shapeIssues);
    validateBundleCompatibilityMetadata(
      record["compatibility"],
      "$.compatibility",
      bundleVersion,
      shapeIssues,
    );
    validateSensitivityPolicy(
      record["sensitivityPolicy"],
      "$.sensitivityPolicy",
      shapeIssues,
    );
    validateSafetyPolicy(record["safetyPolicy"], "$.safetyPolicy", shapeIssues);
    validateStorageBoundary(
      record["storageBoundary"],
      "$.storageBoundary",
      shapeIssues,
    );
    collectRawRuntimeValueIssues(bundle, "$", shapeIssues, new WeakSet<object>());
  }

  const commandLibrary = rawData === undefined
    ? validationResultFromIssues([
        createValidationIssue({
          code: "import_export.bundle.data.required",
          path: "$.data",
          message: "Import/export bundle data must be present.",
        }),
      ])
    : validateCommandLibrary(rawData, "$.data");
  const compatibility = checkImportExportBundleCompatibility({
    kind: kind ?? "",
    bundleVersion: bundleVersion ?? 0,
  });
  const bundleShape = validationResultFromIssues(shapeIssues);
  const issues = createBundleAnalysisIssues({
    bundleShape,
    commandLibrary,
    compatibility,
  });
  const canCreateBundle =
    record !== undefined &&
    bundleShape.valid &&
    commandLibrary.valid &&
    compatibility.status === "compatible";

  const rawSource = record === undefined
    ? undefined
    : readSourceMetadata(record["metadata"]);
  const metadataInput = record === undefined
    ? undefined
    : readBundleMetadataInput(record["metadata"]);
  const compatibilityInput = record === undefined
    ? undefined
    : readCompatibilityMetadataInput(record["compatibility"]);
  const sanitizedBundle =
    canCreateBundle && record !== undefined
      ? defineCommandaryImportExportBundle({
          bundleVersion:
            bundleVersion ?? CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
          ...(metadataInput === undefined ? {} : { metadata: metadataInput }),
          ...(compatibilityInput === undefined
            ? {}
            : { compatibility: compatibilityInput }),
          data: toExportedCommandLibraryData(
            record["data"] as ExportedCommandLibraryData,
          ),
        })
      : undefined;

  return {
    ...(sanitizedBundle === undefined ? {} : { bundle: sanitizedBundle }),
    bundleShape,
    commandLibrary,
    compatibility,
    issues,
    ...(rawData === undefined ? {} : { rawData }),
    ...(rawSource === undefined ? {} : { rawSource }),
    bundleVersion: bundleVersion ?? CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
  };
}

function createBundleAnalysisIssues(input: {
  readonly bundleShape: ValidationResult;
  readonly commandLibrary: ValidationResult;
  readonly compatibility: ImportExportBundleCompatibility;
}): readonly ImportExportIssue[] {
  const issues: ImportExportIssue[] = [];

  if (!input.bundleShape.valid) {
    issues.push(
      createImportExportIssue({
        code: "import_export.validation.bundle_shape.invalid",
        message: "Import/export bundle shape failed contract validation.",
        category: "validation",
        operation: "bundle-validation",
        path: "$",
        recoverable: true,
        validationIssues: input.bundleShape.issues,
      }),
    );
  }

  if (!input.commandLibrary.valid) {
    issues.push(
      createImportExportIssue({
        code: "import_export.validation.command_library.invalid",
        message: "Imported command library payload failed validation.",
        category: "validation",
        operation: "bundle-validation",
        path: "$.data",
        recoverable: true,
        validationIssues: input.commandLibrary.issues,
      }),
    );
  }

  issues.push(...input.compatibility.issues);

  return Object.freeze(issues);
}

function createExportValidationIssues(
  validation: ValidationResult,
): readonly ImportExportIssue[] {
  if (validation.valid) {
    return [];
  }

  return [
    createImportExportIssue({
      code: "import_export.validation.command_library.invalid",
      message: "Command library data failed validation before export.",
      category: "validation",
      operation: "export-planning",
      path: "$",
      recoverable: true,
      validationIssues: validation.issues,
    }),
  ];
}

function createBundleDisclosureIssue(
  operation: ImportExportOperationKind,
): ImportExportIssue {
  return createImportExportIssue({
    code: "import_export.sensitivity.bundle_may_expose_metadata",
    message:
      "Import/export bundles can expose command text, paths, metadata, non-secret defaults, safety metadata, and sensitivity markers.",
    severity: "warning",
    category: "sensitivity",
    operation,
    recoverable: true,
    blocking: false,
  });
}

function createSensitivityMarkerIssues(
  sensitivity: ExportPlanSensitivitySummary,
  operation: ImportExportOperationKind,
): readonly ImportExportIssue[] {
  const issues: ImportExportIssue[] = [];

  if (sensitivity.hasSensitiveMarkers) {
    issues.push(
      createImportExportIssue({
        code: "import_export.sensitivity.markers_included",
        message:
          "Export includes sensitivity markers so adapters should surface the bundle sensitivity boundary.",
        severity: "warning",
        category: "sensitivity",
        operation,
        recoverable: true,
        blocking: false,
      }),
    );
  }

  if (sensitivity.hasSensitiveDefaults) {
    issues.push(
      createImportExportIssue({
        code: "import_export.sensitivity.sensitive_literal_defaults_present",
        message:
          "Export includes literal defaults on variables marked sensitive; Commandary does not classify whether those defaults are real secrets.",
        severity: "warning",
        category: "sensitivity",
        operation,
        recoverable: true,
        blocking: false,
      }),
    );
  }

  return Object.freeze(issues);
}

function createImportSafetyIssues(
  data: ExportedCommandLibraryData,
): readonly ImportExportIssue[] {
  if (data.commands.length === 0) {
    return [];
  }

  return [
    createImportExportIssue({
      code: "import_export.safety.imported_commands_require_review",
      message:
        "Imported commands are untrusted and require review before future run behavior.",
      severity: "warning",
      category: "safety",
      operation: "import-planning",
      recoverable: true,
      blocking: false,
    }),
  ];
}

function createImportSensitivityIssues(
  data: ExportedCommandLibraryData,
): readonly ImportExportIssue[] {
  const sensitivity = summarizeExportSensitivity(data);
  return Object.freeze([
    createBundleDisclosureIssue("import-planning"),
    ...createSensitivityMarkerIssues(sensitivity, "import-planning"),
  ]);
}

function importPlanConflictToIssue(conflict: ImportPlanConflict): ImportExportIssue {
  return createImportExportIssue({
    code: conflict.code,
    message: conflict.message,
    severity: conflict.blocking ? "error" : "warning",
    category: "conflict",
    operation: "import-planning",
    ...(conflict.path === undefined ? {} : { path: conflict.path }),
    recoverable: true,
    blocking: conflict.blocking,
  });
}

function createImportPlanValidationSummary(input: {
  readonly bundleShape: ValidationResult;
  readonly commandLibrary: ValidationResult;
  readonly targetCommandLibrary?: ValidationResult;
  readonly compatibility: ImportExportBundleCompatibility;
}): ImportPlanValidationSummary {
  return {
    bundleShape: input.bundleShape,
    commandLibrary: input.commandLibrary,
    ...(input.targetCommandLibrary === undefined
      ? {}
      : { targetCommandLibrary: input.targetCommandLibrary }),
    compatibility: input.compatibility,
  };
}

function detectDuplicateIncomingIdConflicts(
  rawData: unknown,
): readonly ImportPlanConflict[] {
  if (!isRecord(rawData)) {
    return [];
  }

  return Object.freeze([
    ...detectDuplicateIdsInRawArray(
      rawData["commands"],
      "command",
      "$.data.commands",
    ),
    ...detectDuplicateIdsInRawArray(
      rawData["workspaces"],
      "workspace",
      "$.data.workspaces",
    ),
    ...detectDuplicateIdsInRawArray(rawData["tags"], "tag", "$.data.tags"),
  ]);
}

function detectDuplicateIdsInRawArray(
  value: unknown,
  entity: "command" | "workspace" | "tag",
  path: string,
): readonly ImportPlanConflict[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const seenIds = new Map<string, number>();
  const conflicts: ImportPlanConflict[] = [];

  value.forEach((item, index) => {
    if (!isRecord(item) || typeof item["id"] !== "string") {
      return;
    }

    const firstIndex = seenIds.get(item["id"]);
    if (firstIndex === undefined) {
      seenIds.set(item["id"], index);
      return;
    }

    conflicts.push({
      code: `import_export.conflict.incoming_${entity}.id.duplicate`,
      entity,
      incomingId: item["id"],
      message: `Incoming ${entity} id is duplicated within the import bundle.`,
      path: fieldPath(indexPath(path, index), "id"),
      blocking: true,
    });
  });

  return Object.freeze(conflicts);
}

function detectTargetIdConflicts(
  incoming: ExportedCommandLibraryData,
  target: CommandLibrary,
  conflictStrategy: ImportPlanConflictStrategy,
): readonly ImportPlanConflict[] {
  return Object.freeze([
    ...detectEntityTargetConflicts(
      incoming.commands,
      target.commands,
      "command",
      "$.data.commands",
      conflictStrategy,
    ),
    ...detectEntityTargetConflicts(
      incoming.workspaces,
      target.workspaces,
      "workspace",
      "$.data.workspaces",
      conflictStrategy,
    ),
    ...detectEntityTargetConflicts(
      incoming.tags,
      target.tags,
      "tag",
      "$.data.tags",
      conflictStrategy,
    ),
  ]);
}

function detectEntityTargetConflicts(
  incoming: readonly EntityWithId[],
  existing: readonly EntityWithId[],
  entity: "command" | "workspace" | "tag",
  path: string,
  conflictStrategy: ImportPlanConflictStrategy,
): readonly ImportPlanConflict[] {
  const existingIds = new Set(existing.map((item) => item.id));

  return Object.freeze(
    incoming.flatMap((item, index) => {
      if (!existingIds.has(item.id)) {
        return [];
      }

      return [
        {
          code: `import_export.conflict.target_${entity}.id`,
          entity,
          incomingId: item.id,
          existingId: item.id,
          message:
            conflictStrategy === "skip-conflicts"
              ? `Incoming ${entity} id conflicts with the target and will be skipped.`
              : `Incoming ${entity} id conflicts with an existing target ${entity} id.`,
          path: fieldPath(indexPath(path, index), "id"),
          blocking: conflictStrategy === "block",
        } satisfies ImportPlanConflict,
      ];
    }),
  );
}

function createExpectedImportChanges(
  data: ExportedCommandLibraryData,
  targetConflicts: readonly ImportPlanConflict[],
  conflictStrategy: ImportPlanConflictStrategy,
): readonly ImportPlanExpectedChange[] {
  const skipped = new Set(
    conflictStrategy === "skip-conflicts"
      ? targetConflicts.map((conflict) =>
          `${conflict.entity}:${conflict.incomingId}`,
        )
      : [],
  );
  const changes: ImportPlanExpectedChange[] = [];

  data.workspaces.forEach((workspace) => {
    changes.push(
      expectedCreateOrSkipChange(
        "workspace",
        workspace.id,
        skipped.has(`workspace:${workspace.id}`),
      ),
    );
  });
  data.tags.forEach((tag) => {
    changes.push(
      expectedCreateOrSkipChange(
        "tag",
        tag.id,
        skipped.has(`tag:${tag.id}`),
      ),
    );
  });
  data.environments.forEach((environment) => {
    changes.push({
      kind: "create",
      entity: "environment",
      id: environmentKey(environment),
      message: "Environment metadata is expected to be imported.",
    });
  });
  data.environmentSources.forEach((environmentSource, index) => {
    changes.push({
      kind: "create",
      entity: "environment-source",
      id: environmentSourceKey(environmentSource, index),
      message: "Environment source metadata is expected to be imported.",
    });
  });
  data.commands.forEach((command) => {
    const skipCommand = skipped.has(`command:${command.id}`);
    changes.push(expectedCreateOrSkipChange("command", command.id, skipCommand));
    if (!skipCommand) {
      changes.push({
        kind: "review-required",
        entity: "command",
        id: command.id,
        message: "Imported command requires review before future run behavior.",
      });
    }
  });

  return Object.freeze(changes);
}

function expectedCreateOrSkipChange(
  entity: "command" | "workspace" | "tag",
  id: string,
  skipped: boolean,
): ImportPlanExpectedChange {
  return {
    kind: skipped ? "skip" : "create",
    entity,
    id,
    message: skipped
      ? `Incoming ${entity} is expected to be skipped because of conflict strategy.`
      : `Incoming ${entity} is expected to be created in memory.`,
  };
}

function mergeImportedCommandLibraryData(input: {
  readonly incoming: ExportedCommandLibraryData;
  readonly target?: CommandLibrary;
  readonly conflictStrategy: ImportPlanConflictStrategy;
}): CommandLibrary {
  if (input.target === undefined) {
    return defineCommandLibrary({
      id: input.incoming.id,
      name: input.incoming.name,
      ...(input.incoming.description === undefined
        ? {}
        : { description: input.incoming.description }),
      commands: input.incoming.commands.map(copyCommandRecord),
      workspaces: input.incoming.workspaces.map(copyWorkspace),
      tags: input.incoming.tags.map(copyTag),
      environments: input.incoming.environments.map(copyEnvironmentMetadata),
      environmentSources:
        input.incoming.environmentSources.map(copyEnvironmentSource),
    });
  }

  const skippedIds = input.conflictStrategy === "skip-conflicts"
    ? {
        commandIds: new Set(input.target.commands.map((command) => command.id)),
        workspaceIds: new Set(
          input.target.workspaces.map((workspace) => workspace.id),
        ),
        tagIds: new Set(input.target.tags.map((tag) => tag.id)),
      }
    : {
        commandIds: new Set<string>(),
        workspaceIds: new Set<string>(),
        tagIds: new Set<string>(),
      };

  return defineCommandLibrary({
    id: input.target.id,
    name: input.target.name,
    ...(input.target.description === undefined
      ? {}
      : { description: input.target.description }),
    commands: [
      ...input.target.commands.map(copyCommandRecord),
      ...input.incoming.commands
        .filter((command) => !skippedIds.commandIds.has(command.id))
        .map(copyCommandRecord),
    ],
    workspaces: [
      ...input.target.workspaces.map(copyWorkspace),
      ...input.incoming.workspaces
        .filter((workspace) => !skippedIds.workspaceIds.has(workspace.id))
        .map(copyWorkspace),
    ],
    tags: [
      ...input.target.tags.map(copyTag),
      ...input.incoming.tags
        .filter((tag) => !skippedIds.tagIds.has(tag.id))
        .map(copyTag),
    ],
    environments: [
      ...input.target.environments.map(copyEnvironmentMetadata),
      ...input.incoming.environments.map(copyEnvironmentMetadata),
    ],
    environmentSources: [
      ...input.target.environmentSources.map(copyEnvironmentSource),
      ...input.incoming.environmentSources.map(copyEnvironmentSource),
    ],
    ...(input.target.localStorage === undefined
      ? {}
      : { localStorage: input.target.localStorage }),
    ...(input.target.importExportBundle === undefined
      ? {}
      : { importExportBundle: input.target.importExportBundle }),
  });
}

function createBundleMetadataInput(
  options: CommandaryExportBundleOptions,
): ImportExportBundleMetadataInput | undefined {
  if (options.metadata === undefined && options.source === undefined) {
    return undefined;
  }

  return {
    ...(options.metadata?.source === undefined && options.source !== undefined
      ? { source: options.source }
      : {}),
    ...(options.metadata?.source === undefined
      ? {}
      : { source: options.metadata.source }),
    ...(options.metadata?.createdAt === undefined
      ? {}
      : { createdAt: options.metadata.createdAt }),
    ...(options.metadata?.description === undefined
      ? {}
      : { description: options.metadata.description }),
    ...(options.metadata?.notes === undefined
      ? {}
      : { notes: options.metadata.notes }),
  };
}

function toExportedCommandLibraryData(
  library: CommandLibrary | ExportedCommandLibraryData,
): ExportedCommandLibraryData {
  return defineExportedCommandLibraryData({
    id: library.id,
    name: library.name,
    ...(library.description === undefined
      ? {}
      : { description: library.description }),
    commands: library.commands.map(copyCommandRecord),
    workspaces: library.workspaces.map(copyWorkspace),
    tags: library.tags.map(copyTag),
    environments: library.environments.map(copyEnvironmentMetadata),
    environmentSources: library.environmentSources.map(copyEnvironmentSource),
  });
}

function copyCommandRecord(command: CommandRecord): CommandRecord {
  return {
    id: command.id,
    title: command.title,
    commandTemplate: command.commandTemplate,
    ...(command.description === undefined
      ? {}
      : { description: command.description }),
    ...(command.workspace === undefined
      ? {}
      : { workspace: copyWorkspaceAssociation(command.workspace) }),
    tags: command.tags.map(copyTag),
    ...(command.environment === undefined
      ? {}
      : { environment: copyEnvironmentMetadata(command.environment) }),
    ...(command.environmentSource === undefined
      ? {}
      : { environmentSource: copyEnvironmentSource(command.environmentSource) }),
    variables: command.variables.map(copyVariableDefinition),
    sensitivity: {
      sensitiveVariableNames: [...command.sensitivity.sensitiveVariableNames],
      ...(command.sensitivity.notes === undefined
        ? {}
        : { notes: command.sensitivity.notes }),
    },
    safety: copySafetyMetadata(command.safety),
  };
}

function copyWorkspace(workspace: Workspace): Workspace {
  return {
    id: workspace.id,
    name: workspace.name,
    ...(workspace.description === undefined
      ? {}
      : { description: workspace.description }),
    ...(workspace.context === undefined ? {} : { context: workspace.context }),
  };
}

function copyWorkspaceAssociation(
  workspace: WorkspaceAssociation,
): WorkspaceAssociation {
  return {
    workspaceId: workspace.workspaceId,
    ...(workspace.label === undefined ? {} : { label: workspace.label }),
  };
}

function copyTag(tag: Tag): Tag {
  return {
    id: tag.id,
    label: tag.label,
    ...(tag.description === undefined ? {} : { description: tag.description }),
  };
}

function copyEnvironmentMetadata(
  environment: EnvironmentMetadata,
): EnvironmentMetadata {
  if (environment.kind === "baseline") {
    return {
      kind: "baseline",
      name: environment.name,
      ...copyDescription(environment),
    } satisfies BaselineEnvironmentMetadata;
  }

  return {
    kind: "custom",
    name: environment.name,
    ...copyDescription(environment),
  } satisfies CustomEnvironmentMetadata;
}

function copyDescription(
  input: Readonly<{ readonly description?: string }>,
): Readonly<{ readonly description?: string }> {
  return input.description === undefined ? {} : { description: input.description };
}

function copyEnvironmentSource(
  environmentSource: EnvironmentSource,
): EnvironmentSource {
  return {
    id: environmentSource.id,
    kind: environmentSource.kind,
    ...(environmentSource.label === undefined
      ? {}
      : { label: environmentSource.label }),
    ...(environmentSource.description === undefined
      ? {}
      : { description: environmentSource.description }),
  };
}

function copyVariableDefinition(variable: VariableDefinition): VariableDefinition {
  return {
    name: variable.name,
    type: variable.type,
    ...(variable.label === undefined ? {} : { label: variable.label }),
    ...(variable.description === undefined
      ? {}
      : { description: variable.description }),
    defaultValue:
      variable.defaultValue.kind === "literal"
        ? { kind: "literal", value: variable.defaultValue.value }
        : { kind: "not-provided" },
    sensitivity:
      variable.sensitivity.kind === "sensitive"
        ? {
            kind: "sensitive",
            ...(variable.sensitivity.label === undefined
              ? {}
              : { label: variable.sensitivity.label }),
          }
        : { kind: "not-sensitive" },
    prompt:
      variable.prompt.kind === "prompt-needed"
        ? {
            kind: "prompt-needed",
            ...(variable.prompt.label === undefined
              ? {}
              : { label: variable.prompt.label }),
          }
        : { kind: "not-needed" },
  };
}

function copySafetyMetadata(safety: SafetyMetadata): SafetyMetadata {
  return {
    classification: {
      riskLevel: safety.classification.riskLevel,
      decision: safety.classification.decision,
      warnings: safety.classification.warnings.map((warning) => ({
        code: warning.code,
        message: warning.message,
        riskLevel: warning.riskLevel,
      })),
    },
    ...(safety.notes === undefined ? {} : { notes: safety.notes }),
  };
}

function summarizeLibraryLike(library: unknown): ImportExportLibrarySummary {
  if (!isRecord(library)) {
    return emptySummary();
  }

  return defineImportExportLibrarySummary({
    commandCount: readArrayLength(library, "commands"),
    workspaceCount: readArrayLength(library, "workspaces"),
    tagCount: readArrayLength(library, "tags"),
    environmentCount: readArrayLength(library, "environments"),
    environmentSourceCount: readArrayLength(library, "environmentSources"),
  });
}

function summarizeExportedCommandLibraryData(
  data: ExportedCommandLibraryData,
): ImportExportLibrarySummary {
  return defineImportExportLibrarySummary({
    commandCount: data.commands.length,
    workspaceCount: data.workspaces.length,
    tagCount: data.tags.length,
    environmentCount: data.environments.length,
    environmentSourceCount: data.environmentSources.length,
  });
}

function summarizeRawBundleData(rawData: unknown): ImportExportLibrarySummary {
  if (!isRecord(rawData)) {
    return emptySummary();
  }

  return defineImportExportLibrarySummary({
    commandCount: readArrayLength(rawData, "commands"),
    workspaceCount: readArrayLength(rawData, "workspaces"),
    tagCount: readArrayLength(rawData, "tags"),
    environmentCount: readArrayLength(rawData, "environments"),
    environmentSourceCount: readArrayLength(rawData, "environmentSources"),
  });
}

function emptySummary(): ImportExportLibrarySummary {
  return defineImportExportLibrarySummary({
    commandCount: 0,
    workspaceCount: 0,
    tagCount: 0,
    environmentCount: 0,
    environmentSourceCount: 0,
  });
}

function summarizeExportSensitivity(
  library: unknown,
): ExportPlanSensitivitySummary {
  const commands = isRecord(library) && Array.isArray(library["commands"])
    ? library["commands"]
    : [];
  let hasSensitiveMarkers = false;
  let hasSensitiveDefaults = false;

  commands.forEach((command) => {
    const sensitivity = summarizeCommandSensitivity(command);
    hasSensitiveMarkers = hasSensitiveMarkers || sensitivity.hasMarkers;
    hasSensitiveDefaults = hasSensitiveDefaults || sensitivity.hasDefaults;
  });

  return {
    hasSensitiveMarkers,
    hasSensitiveDefaults,
    rawPromptedSensitiveRuntimeValuesExcluded: true,
    bundleMayExposeSensitiveCommandText: true,
    userWarningRequired: true,
  };
}

function summarizeCommandSensitivity(command: unknown): {
  readonly hasMarkers: boolean;
  readonly hasDefaults: boolean;
} {
  if (!isRecord(command)) {
    return { hasMarkers: false, hasDefaults: false };
  }

  const explicitSensitiveNames = new Set<string>();
  const sensitivity = command["sensitivity"];

  if (isRecord(sensitivity) && Array.isArray(sensitivity["sensitiveVariableNames"])) {
    sensitivity["sensitiveVariableNames"].forEach((name) => {
      if (typeof name === "string") {
        explicitSensitiveNames.add(name);
      }
    });
  }

  const variables = Array.isArray(command["variables"]) ? command["variables"] : [];
  let hasVariableMarker = false;
  let hasSensitiveDefault = false;

  variables.forEach((variable) => {
    if (!isRecord(variable) || typeof variable["name"] !== "string") {
      return;
    }

    const sensitivityMarker = variable["sensitivity"];
    const variableMarkedSensitive =
      (isRecord(sensitivityMarker) && sensitivityMarker["kind"] === "sensitive") ||
      explicitSensitiveNames.has(variable["name"]);

    if (variableMarkedSensitive) {
      hasVariableMarker = true;
    }

    const defaultValue = variable["defaultValue"];
    if (
      variableMarkedSensitive &&
      isRecord(defaultValue) &&
      defaultValue["kind"] === "literal"
    ) {
      hasSensitiveDefault = true;
    }
  });

  return {
    hasMarkers: explicitSensitiveNames.size > 0 || hasVariableMarker,
    hasDefaults: hasSensitiveDefault,
  };
}

function readArrayLength(record: Readonly<Record<string, unknown>>, field: string): number {
  const value = record[field];
  return Array.isArray(value) ? value.length : 0;
}

function summariesMatch(
  left: ImportExportLibrarySummary,
  right: ImportExportLibrarySummary,
): boolean {
  return (
    left.commandCount === right.commandCount &&
    left.workspaceCount === right.workspaceCount &&
    left.tagCount === right.tagCount &&
    left.environmentCount === right.environmentCount &&
    left.environmentSourceCount === right.environmentSourceCount
  );
}

function validateBundleMetadata(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecordForBundle(value, path, "Bundle metadata", issues);
  if (record === undefined) {
    return;
  }

  validateProductIdentity(record["product"], fieldPath(path, "product"), issues);
  validateSourceMetadata(record["source"], fieldPath(path, "source"), issues, true);
  validateOptionalStringField(record, "createdAt", path, "Bundle creation timestamp", issues);
  validateOptionalStringField(record, "description", path, "Bundle description", issues);
  validateOptionalStringField(record, "notes", path, "Bundle notes", issues);
  validateLiveTraceabilityBoundary(
    record["liveTraceability"],
    fieldPath(path, "liveTraceability"),
    issues,
  );
}

function validateProductIdentity(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecordForBundle(value, path, "Product identity", issues);
  if (record === undefined) {
    return;
  }

  validateLiteralField(
    record,
    "productName",
    defaultImportExportProductIdentity.productName,
    path,
    "import_export.bundle.metadata.product.productName.unsupported",
    "Product name",
    issues,
  );
  validateLiteralField(
    record,
    "repositoryName",
    defaultImportExportProductIdentity.repositoryName,
    path,
    "import_export.bundle.metadata.product.repositoryName.unsupported",
    "Repository name",
    issues,
  );
  validateLiteralField(
    record,
    "contractName",
    defaultImportExportProductIdentity.contractName,
    path,
    "import_export.bundle.metadata.product.contractName.unsupported",
    "Contract name",
    issues,
  );
}

function validateSourceMetadata(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  optional: boolean,
): void {
  if (value === undefined && optional) {
    return;
  }

  const record = requireRecordForBundle(value, path, "Source metadata", issues);
  if (record === undefined) {
    return;
  }

  validateOneOfStringField(
    record,
    "kind",
    IMPORT_EXPORT_METADATA_SOURCE_KINDS,
    path,
    "import_export.bundle.metadata.source.kind.unsupported",
    "Source metadata kind",
    issues,
  );
  validateOptionalStringField(record, "label", path, "Source metadata label", issues);
  validateOptionalStringField(
    record,
    "productVersion",
    path,
    "Source metadata product version",
    issues,
  );
  validateOptionalStringField(
    record,
    "adapterId",
    path,
    "Source metadata adapter id",
    issues,
  );
}

function validateLiveTraceabilityBoundary(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecordForBundle(
    value,
    path,
    "Live traceability boundary",
    issues,
  );
  if (record === undefined) {
    return;
  }

  Object.entries(defaultImportExportLiveTraceabilityBoundary).forEach(
    ([field, expected]) => {
      validateLiteralField(
        record,
        field,
        expected,
        path,
        `import_export.bundle.metadata.liveTraceability.${field}.unsupported`,
        `Live traceability ${field}`,
        issues,
      );
    },
  );
}

function validateBundleCompatibilityMetadata(
  value: unknown,
  path: string,
  topLevelBundleVersion: number | undefined,
  issues: ValidationIssue[],
): void {
  const record = requireRecordForBundle(
    value,
    path,
    "Bundle compatibility metadata",
    issues,
  );
  if (record === undefined) {
    return;
  }

  const compatibilityBundleVersion = validatePositiveIntegerField(
    record,
    "bundleVersion",
    path,
    "import_export.bundle.compatibility.bundleVersion.type",
    "Compatibility bundle version",
    issues,
  );
  validatePositiveIntegerField(
    record,
    "currentBundleVersion",
    path,
    "import_export.bundle.compatibility.currentBundleVersion.type",
    "Current bundle version",
    issues,
  );

  const supportedBundleVersions = record["supportedBundleVersions"];
  if (!Array.isArray(supportedBundleVersions)) {
    issues.push(
      createValidationIssue({
        code: "import_export.bundle.compatibility.supportedBundleVersions.type",
        path: fieldPath(path, "supportedBundleVersions"),
        message: "Supported bundle versions must be an array.",
      }),
    );
  } else {
    supportedBundleVersions.forEach((version, index) => {
      if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
        issues.push(
          createValidationIssue({
            code: "import_export.bundle.compatibility.supportedBundleVersions.item.type",
            path: indexPath(fieldPath(path, "supportedBundleVersions"), index),
            message: "Supported bundle version entries must be positive integers.",
          }),
        );
      }
    });
  }

  if (
    topLevelBundleVersion !== undefined &&
    compatibilityBundleVersion !== undefined &&
    compatibilityBundleVersion !== topLevelBundleVersion
  ) {
    issues.push(
      createValidationIssue({
        code: "import_export.bundle.compatibility.bundleVersion.mismatch",
        path: fieldPath(path, "bundleVersion"),
        message:
          "Compatibility bundle version must match the top-level bundle version.",
      }),
    );
  }
}

function validateSensitivityPolicy(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  validatePolicyFields(
    value,
    path,
    "Sensitivity policy",
    defaultImportExportSensitivityPolicy,
    "import_export.bundle.sensitivityPolicy",
    issues,
  );
}

function validateSafetyPolicy(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  validatePolicyFields(
    value,
    path,
    "Safety policy",
    defaultImportExportSafetyPolicy,
    "import_export.bundle.safetyPolicy",
    issues,
  );
}

function validateStorageBoundary(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  validatePolicyFields(
    value,
    path,
    "Storage boundary policy",
    defaultImportExportStorageBoundaryPolicy,
    "import_export.bundle.storageBoundary",
    issues,
  );
}

function validatePolicyFields(
  value: unknown,
  path: string,
  label: string,
  expected:
    | ImportExportBundleSensitivityPolicy
    | ImportExportBundleSafetyPolicy
    | ImportExportStorageBoundaryPolicy,
  codePrefix: string,
  issues: ValidationIssue[],
): void {
  const record = requireRecordForBundle(value, path, label, issues);
  if (record === undefined) {
    return;
  }

  Object.entries(expected).forEach(([field, expectedValue]) => {
    validateLiteralValueField(
      record,
      field,
      expectedValue,
      path,
      `${codePrefix}.${field}.unsupported`,
      `${label} ${field}`,
      issues,
    );
  });
}

function collectRawRuntimeValueIssues(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  seen: WeakSet<object>,
): void {
  if (typeof value !== "object" || value === null) {
    return;
  }

  if (seen.has(value)) {
    return;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectRawRuntimeValueIssues(item, indexPath(path, index), issues, seen);
    });
    return;
  }

  Object.entries(value as Readonly<Record<string, unknown>>).forEach(
    ([field, fieldValue]) => {
      const currentPath = fieldPath(path, field);
      if (
        currentPath !== "$.sensitivityPolicy.rawPromptedSensitiveRuntimeValues" &&
        (FORBIDDEN_RAW_RUNTIME_VALUE_FIELDS as readonly string[]).includes(field)
      ) {
        issues.push(
          createValidationIssue({
            code: "import_export.bundle.raw_runtime_value.excluded",
            path: currentPath,
            message:
              "Raw prompted or materialized runtime values are not permitted in Commandary import/export bundles.",
          }),
        );
      }

      collectRawRuntimeValueIssues(fieldValue, currentPath, issues, seen);
    },
  );
}

function readBundleMetadataInput(
  value: unknown,
): ImportExportBundleMetadataInput | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  return {
    ...readOptionalSource(value["source"]),
    ...readOptionalStringAsObject(value, "createdAt"),
    ...readOptionalStringAsObject(value, "description"),
    ...readOptionalStringAsObject(value, "notes"),
  };
}

function readSourceMetadata(value: unknown): ImportExportSourceMetadata | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  return readOptionalSource(value["source"]).source;
}

function readOptionalSource(
  value: unknown,
): Readonly<{ readonly source?: ImportExportSourceMetadata }> {
  if (!isRecord(value)) {
    return {};
  }

  const kind = value["kind"];
  if (
    typeof kind !== "string" ||
    !(IMPORT_EXPORT_METADATA_SOURCE_KINDS as readonly string[]).includes(kind)
  ) {
    return {};
  }

  return {
    source: {
      kind: kind as ImportExportMetadataSourceKind,
      ...readOptionalStringAsObject(value, "label"),
      ...readOptionalStringAsObject(value, "productVersion"),
      ...readOptionalStringAsObject(value, "adapterId"),
    },
  };
}

function readCompatibilityMetadataInput(
  value: unknown,
): Partial<ImportExportBundleCompatibilityMetadata> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const bundleVersion = readIntegerField(value, "bundleVersion");
  const currentBundleVersion = readIntegerField(value, "currentBundleVersion");
  const supportedBundleVersions = Array.isArray(value["supportedBundleVersions"])
    ? value["supportedBundleVersions"].filter(
        (version): version is number =>
          typeof version === "number" && Number.isInteger(version),
      )
    : undefined;

  return {
    ...(bundleVersion === undefined ? {} : { bundleVersion }),
    ...(currentBundleVersion === undefined ? {} : { currentBundleVersion }),
    ...(supportedBundleVersions === undefined
      ? {}
      : { supportedBundleVersions }),
  };
}

function readOptionalStringAsObject(
  record: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, string>> {
  const value = record[field];
  return typeof value === "string" ? { [field]: value } : {};
}

function environmentKey(environment: EnvironmentMetadata): string {
  return `${environment.kind}:${environment.name}`;
}

function environmentSourceKey(
  environmentSource: EnvironmentSource,
  index: number,
): string {
  return `${environmentSource.kind}:${environmentSource.label ?? index}`;
}

function requireRecordForBundle(
  value: unknown,
  path: string,
  label: string,
  issues: ValidationIssue[],
): Readonly<Record<string, unknown>> | undefined {
  if (isRecord(value)) {
    return value;
  }

  issues.push(
    createValidationIssue({
      code: "import_export.bundle.object.required",
      path,
      message: `${label} must be an object.`,
    }),
  );

  return undefined;
}

function validateLiteralField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  expectedValue: string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): void {
  validateLiteralValueField(record, field, expectedValue, path, code, label, issues);
}

function validateLiteralValueField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  expectedValue: boolean | number | string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): void {
  if (record[field] === expectedValue) {
    return;
  }

  issues.push(
    createValidationIssue({
      code,
      path: fieldPath(path, field),
      message: `${label} must match the Commandary import/export contract.`,
    }),
  );
}

function validatePositiveIntegerField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): number | undefined {
  const value = record[field];

  if (typeof value === "number" && Number.isInteger(value) && value >= 1) {
    return value;
  }

  issues.push(
    createValidationIssue({
      code,
      path: fieldPath(path, field),
      message: `${label} must be a positive integer.`,
    }),
  );

  return undefined;
}

function validateOptionalStringField(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  label: string,
  issues: ValidationIssue[],
): void {
  const value = record[field];
  if (value !== undefined && typeof value !== "string") {
    issues.push(
      createValidationIssue({
        code: `import_export.bundle.${field}.type`,
        path: fieldPath(path, field),
        message: `${label} must be a string when present.`,
      }),
    );
  }
}

function validateOneOfStringField<TValue extends string>(
  record: Readonly<Record<string, unknown>>,
  field: string,
  allowedValues: readonly TValue[],
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): TValue | undefined {
  const value = record[field];

  if (
    typeof value === "string" &&
    (allowedValues as readonly string[]).includes(value)
  ) {
    return value as TValue;
  }

  issues.push(
    createValidationIssue({
      code,
      path: fieldPath(path, field),
      message: `${label} must be one of: ${allowedValues.join(", ")}.`,
    }),
  );

  return undefined;
}

function readStringField(
  record: Readonly<Record<string, unknown>> | undefined,
  field: string,
): string | undefined {
  const value = record?.[field];
  return typeof value === "string" ? value : undefined;
}

function readIntegerField(
  record: Readonly<Record<string, unknown>> | undefined,
  field: string,
): number | undefined {
  const value = record?.[field];
  return typeof value === "number" && Number.isInteger(value)
    ? value
    : undefined;
}
