import type { ValidationResult } from "../validation/result.js";
import {
  COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
  CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
} from "./bundle.js";
import type {
  CommandaryImportExportBundle,
  CommandaryImportExportBundleKind,
  ImportExportBundleVersion,
  ImportExportSourceMetadata,
  ImportExportTargetMetadata,
} from "./bundle.js";
import type { ImportExportBundleCompatibility } from "./compatibility.js";
import type { ImportExportResult } from "./result.js";
import {
  partitionImportExportIssues,
} from "./result.js";
import type { ImportExportIssue } from "./result.js";

export type ImportExportPlanEntityKind =
  | "library"
  | "command"
  | "workspace"
  | "tag"
  | "environment"
  | "environment-source";

export type ImportPlanExpectedChangeKind =
  | "create"
  | "update"
  | "skip"
  | "review-required";

export type ImportPlanConflictStrategy = "block" | "skip-conflicts";

export interface ImportExportLibrarySummary {
  readonly commandCount: number;
  readonly workspaceCount: number;
  readonly tagCount: number;
  readonly environmentCount: number;
  readonly environmentSourceCount: number;
}

export interface ImportPlanExpectedChange {
  readonly kind: ImportPlanExpectedChangeKind;
  readonly entity: ImportExportPlanEntityKind;
  readonly id?: string;
  readonly message: string;
}

export interface ImportPlanConflict {
  readonly code: string;
  readonly entity: ImportExportPlanEntityKind;
  readonly incomingId: string;
  readonly existingId?: string;
  readonly message: string;
  readonly path?: string;
  readonly blocking: boolean;
}

export interface ImportPlanValidationSummary {
  readonly bundleShape: ValidationResult;
  readonly commandLibrary: ValidationResult;
  readonly targetCommandLibrary?: ValidationResult;
  readonly compatibility: ImportExportBundleCompatibility;
}

export interface ImportExportPlanningBoundary {
  readonly mutatesStorage: false;
  readonly executesCommands: false;
  readonly resolvesVariables: false;
  readonly accessesFilesystem: false;
  readonly accessesClipboard: false;
  readonly callsStorageAdapters: false;
  readonly serializesFinalFiles: false;
}

export interface CommandaryImportPlan {
  readonly kind: "commandary-import-plan";
  readonly bundleKind: CommandaryImportExportBundleKind;
  readonly bundleVersion: ImportExportBundleVersion;
  readonly source?: ImportExportSourceMetadata;
  readonly target?: ImportExportTargetMetadata;
  readonly summary: ImportExportLibrarySummary;
  readonly validation: ImportPlanValidationSummary;
  readonly conflictStrategy: ImportPlanConflictStrategy;
  readonly expectedChanges: readonly ImportPlanExpectedChange[];
  readonly conflicts: readonly ImportPlanConflict[];
  readonly issues: readonly ImportExportIssue[];
  readonly warnings: readonly ImportExportIssue[];
  readonly blockingIssues: readonly ImportExportIssue[];
  readonly boundary: ImportExportPlanningBoundary;
  readonly canApply: boolean;
}

export interface ImportPlanInput {
  readonly bundleKind?: CommandaryImportExportBundleKind;
  readonly bundleVersion?: ImportExportBundleVersion;
  readonly source?: ImportExportSourceMetadata;
  readonly target?: ImportExportTargetMetadata;
  readonly summary: ImportExportLibrarySummary;
  readonly validation: ImportPlanValidationSummary;
  readonly conflictStrategy?: ImportPlanConflictStrategy;
  readonly expectedChanges?: readonly ImportPlanExpectedChange[];
  readonly conflicts?: readonly ImportPlanConflict[];
  readonly issues?: readonly ImportExportIssue[];
}

export interface ExportPlanSensitivitySummary {
  readonly hasSensitiveMarkers: boolean;
  readonly hasSensitiveDefaults: boolean;
  readonly rawPromptedSensitiveRuntimeValuesExcluded: true;
  readonly bundleMayExposeSensitiveCommandText: true;
  readonly userWarningRequired: true;
}

export interface CommandaryExportPlan {
  readonly kind: "commandary-export-plan";
  readonly bundleKind: CommandaryImportExportBundleKind;
  readonly bundleVersion: ImportExportBundleVersion;
  readonly source?: ImportExportSourceMetadata;
  readonly summary: ImportExportLibrarySummary;
  readonly sensitivity: ExportPlanSensitivitySummary;
  readonly issues: readonly ImportExportIssue[];
  readonly warnings: readonly ImportExportIssue[];
  readonly blockingIssues: readonly ImportExportIssue[];
  readonly boundary: ImportExportPlanningBoundary;
  readonly canExport: boolean;
}

export interface ExportPlanInput {
  readonly bundleKind?: CommandaryImportExportBundleKind;
  readonly bundleVersion?: ImportExportBundleVersion;
  readonly source?: ImportExportSourceMetadata;
  readonly summary: ImportExportLibrarySummary;
  readonly sensitivity: ExportPlanSensitivitySummary;
  readonly issues?: readonly ImportExportIssue[];
}

export type CommandaryImportPlanningResult =
  ImportExportResult<CommandaryImportPlan>;

export type CommandaryExportPlanningResult =
  ImportExportResult<CommandaryExportPlan>;

export type CommandaryExportBundleResult =
  ImportExportResult<CommandaryImportExportBundle>;

export const importExportPlanningBoundary = {
  mutatesStorage: false,
  executesCommands: false,
  resolvesVariables: false,
  accessesFilesystem: false,
  accessesClipboard: false,
  callsStorageAdapters: false,
  serializesFinalFiles: false,
} as const satisfies ImportExportPlanningBoundary;

export function defineImportExportLibrarySummary(
  input: ImportExportLibrarySummary,
): ImportExportLibrarySummary {
  return {
    commandCount: input.commandCount,
    workspaceCount: input.workspaceCount,
    tagCount: input.tagCount,
    environmentCount: input.environmentCount,
    environmentSourceCount: input.environmentSourceCount,
  };
}

export function defineCommandaryImportPlan(
  input: ImportPlanInput,
): CommandaryImportPlan {
  const issues = [...(input.issues ?? [])];
  const conflicts = [...(input.conflicts ?? [])];
  const partitioned = partitionImportExportIssues(issues);
  const blockingConflicts = conflicts.filter((conflict) => conflict.blocking);

  return {
    kind: "commandary-import-plan",
    bundleKind: input.bundleKind ?? COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
    bundleVersion:
      input.bundleVersion ?? CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    ...(input.source === undefined ? {} : { source: input.source }),
    ...(input.target === undefined ? {} : { target: input.target }),
    summary: defineImportExportLibrarySummary(input.summary),
    validation: input.validation,
    conflictStrategy: input.conflictStrategy ?? "block",
    expectedChanges: [...(input.expectedChanges ?? [])],
    conflicts,
    issues,
    warnings: partitioned.warnings,
    blockingIssues: partitioned.blockingIssues,
    boundary: importExportPlanningBoundary,
    canApply:
      partitioned.blockingIssues.length === 0 && blockingConflicts.length === 0,
  };
}

export function defineCommandaryExportPlan(
  input: ExportPlanInput,
): CommandaryExportPlan {
  const issues = [...(input.issues ?? [])];
  const partitioned = partitionImportExportIssues(issues);

  return {
    kind: "commandary-export-plan",
    bundleKind: input.bundleKind ?? COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
    bundleVersion:
      input.bundleVersion ?? CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    ...(input.source === undefined ? {} : { source: input.source }),
    summary: defineImportExportLibrarySummary(input.summary),
    sensitivity: input.sensitivity,
    issues,
    warnings: partitioned.warnings,
    blockingIssues: partitioned.blockingIssues,
    boundary: importExportPlanningBoundary,
    canExport: partitioned.blockingIssues.length === 0,
  };
}
