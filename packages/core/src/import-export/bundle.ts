import type { CommandRecord } from "../domain/command.js";
import type {
  EnvironmentMetadata,
  EnvironmentSource,
} from "../domain/environment.js";
import type { CommandLibraryId } from "../domain/library.js";
import type { Tag } from "../domain/tag.js";
import type { Workspace } from "../domain/workspace.js";

export const COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND =
  "commandary-import-export-bundle" as const;

export const CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION = 1 as const;

export const SUPPORTED_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSIONS = [
  CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
] as const;

export type CommandaryImportExportBundleKind =
  typeof COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND;

export type ImportExportBundleVersion = number;

export type ImportExportTimestamp = string;

export interface ImportExportProductIdentity {
  readonly productName: "Commandary";
  readonly repositoryName: "codefusion-repo/commandary";
  readonly contractName: "commandary-import-export-contract";
}

export type ImportExportMetadataSourceKind =
  | "commandary-local-library"
  | "commandary-adapter"
  | "unknown";

export interface ImportExportSourceMetadata {
  readonly kind: ImportExportMetadataSourceKind;
  readonly label?: string;
  readonly productVersion?: string;
  readonly adapterId?: string;
}

export interface ImportExportTargetMetadata {
  readonly kind: ImportExportMetadataSourceKind;
  readonly label?: string;
  readonly productVersion?: string;
  readonly adapterId?: string;
}

export interface ImportExportLiveTraceabilityBoundary {
  readonly issueState: "excluded";
  readonly pullRequestState: "excluded";
  readonly branchState: "excluded";
  readonly validationOutput: "excluded";
  readonly roadmapProgress: "excluded";
  readonly pmApprovalHistory: "excluded";
  readonly releaseReadiness: "excluded";
}

export interface ImportExportBundleMetadata {
  readonly product: ImportExportProductIdentity;
  readonly source?: ImportExportSourceMetadata;
  readonly createdAt?: ImportExportTimestamp;
  readonly description?: string;
  readonly notes?: string;
  readonly liveTraceability: ImportExportLiveTraceabilityBoundary;
}

export interface ImportExportBundleMetadataInput {
  readonly source?: ImportExportSourceMetadata;
  readonly createdAt?: ImportExportTimestamp;
  readonly description?: string;
  readonly notes?: string;
}

export interface ImportExportBundleSensitivityPolicy {
  readonly commandTemplates: "included";
  readonly nonSecretDefaults: "included";
  readonly sensitivityMarkers: "included";
  readonly safetyMetadata: "included";
  readonly workspaceNamesAndLabels: "included";
  readonly environmentMetadata: "included";
  readonly rawPromptedSensitiveRuntimeValues: "excluded-by-default";
  readonly disclosure:
    "bundle-may-expose-command-text-paths-metadata-defaults-and-markers";
  readonly userWarningRequired: true;
}

export interface ImportExportBundleSafetyPolicy {
  readonly importedCommandsTrustedByDefault: false;
  readonly importPlanningRequiredBeforeApply: true;
  readonly executeDuringImport: false;
  readonly runReviewRequiredAfterImport: true;
  readonly safetyMetadata: "included";
}

export interface ImportExportStorageBoundaryPolicy {
  readonly storageSnapshots: "local-persistence-only";
  readonly importExportBundles: "portable-exchange-contract";
  readonly storageAdapterJson: "not-import-export-contract";
  readonly adapterNeutral: true;
}

export interface ImportExportBundleCompatibilityMetadata {
  readonly bundleVersion: ImportExportBundleVersion;
  readonly currentBundleVersion: ImportExportBundleVersion;
  readonly supportedBundleVersions: readonly ImportExportBundleVersion[];
}

export interface ExportedCommandLibraryData {
  readonly id: CommandLibraryId;
  readonly name: string;
  readonly description?: string;
  readonly commands: readonly CommandRecord[];
  readonly workspaces: readonly Workspace[];
  readonly tags: readonly Tag[];
  readonly environments: readonly EnvironmentMetadata[];
  readonly environmentSources: readonly EnvironmentSource[];
}

export interface ExportedCommandLibraryDataInput {
  readonly id: CommandLibraryId;
  readonly name: string;
  readonly description?: string;
  readonly commands?: readonly CommandRecord[];
  readonly workspaces?: readonly Workspace[];
  readonly tags?: readonly Tag[];
  readonly environments?: readonly EnvironmentMetadata[];
  readonly environmentSources?: readonly EnvironmentSource[];
}

export interface CommandaryImportExportBundle {
  readonly kind: CommandaryImportExportBundleKind;
  readonly bundleVersion: ImportExportBundleVersion;
  readonly metadata: ImportExportBundleMetadata;
  readonly compatibility: ImportExportBundleCompatibilityMetadata;
  readonly sensitivityPolicy: ImportExportBundleSensitivityPolicy;
  readonly safetyPolicy: ImportExportBundleSafetyPolicy;
  readonly storageBoundary: ImportExportStorageBoundaryPolicy;
  readonly data: ExportedCommandLibraryData;
}

export interface CommandaryImportExportBundleInput {
  readonly bundleVersion?: ImportExportBundleVersion;
  readonly metadata?: ImportExportBundleMetadataInput;
  readonly compatibility?: Partial<ImportExportBundleCompatibilityMetadata>;
  readonly sensitivityPolicy?: ImportExportBundleSensitivityPolicy;
  readonly safetyPolicy?: ImportExportBundleSafetyPolicy;
  readonly storageBoundary?: ImportExportStorageBoundaryPolicy;
  readonly data: ExportedCommandLibraryData;
}

export const defaultImportExportProductIdentity = {
  productName: "Commandary",
  repositoryName: "codefusion-repo/commandary",
  contractName: "commandary-import-export-contract",
} as const satisfies ImportExportProductIdentity;

export const defaultImportExportLiveTraceabilityBoundary = {
  issueState: "excluded",
  pullRequestState: "excluded",
  branchState: "excluded",
  validationOutput: "excluded",
  roadmapProgress: "excluded",
  pmApprovalHistory: "excluded",
  releaseReadiness: "excluded",
} as const satisfies ImportExportLiveTraceabilityBoundary;

export const defaultImportExportSensitivityPolicy = {
  commandTemplates: "included",
  nonSecretDefaults: "included",
  sensitivityMarkers: "included",
  safetyMetadata: "included",
  workspaceNamesAndLabels: "included",
  environmentMetadata: "included",
  rawPromptedSensitiveRuntimeValues: "excluded-by-default",
  disclosure: "bundle-may-expose-command-text-paths-metadata-defaults-and-markers",
  userWarningRequired: true,
} as const satisfies ImportExportBundleSensitivityPolicy;

export const defaultImportExportSafetyPolicy = {
  importedCommandsTrustedByDefault: false,
  importPlanningRequiredBeforeApply: true,
  executeDuringImport: false,
  runReviewRequiredAfterImport: true,
  safetyMetadata: "included",
} as const satisfies ImportExportBundleSafetyPolicy;

export const defaultImportExportStorageBoundaryPolicy = {
  storageSnapshots: "local-persistence-only",
  importExportBundles: "portable-exchange-contract",
  storageAdapterJson: "not-import-export-contract",
  adapterNeutral: true,
} as const satisfies ImportExportStorageBoundaryPolicy;

export function defineImportExportBundleMetadata(
  input: ImportExportBundleMetadataInput = {},
): ImportExportBundleMetadata {
  return {
    product: defaultImportExportProductIdentity,
    ...(input.source === undefined ? {} : { source: input.source }),
    ...(input.createdAt === undefined ? {} : { createdAt: input.createdAt }),
    ...(input.description === undefined
      ? {}
      : { description: input.description }),
    ...(input.notes === undefined ? {} : { notes: input.notes }),
    liveTraceability: defaultImportExportLiveTraceabilityBoundary,
  };
}

export function defineExportedCommandLibraryData(
  input: ExportedCommandLibraryDataInput,
): ExportedCommandLibraryData {
  return {
    id: input.id,
    name: input.name,
    ...(input.description === undefined ? {} : { description: input.description }),
    commands: [...(input.commands ?? [])],
    workspaces: [...(input.workspaces ?? [])],
    tags: [...(input.tags ?? [])],
    environments: [...(input.environments ?? [])],
    environmentSources: [...(input.environmentSources ?? [])],
  };
}

export function defineImportExportBundleCompatibilityMetadata(
  input: Partial<ImportExportBundleCompatibilityMetadata> = {},
): ImportExportBundleCompatibilityMetadata {
  return {
    bundleVersion:
      input.bundleVersion ?? CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    currentBundleVersion:
      input.currentBundleVersion ??
      CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
    supportedBundleVersions: [
      ...(input.supportedBundleVersions ??
        SUPPORTED_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSIONS),
    ],
  };
}

export function defineCommandaryImportExportBundle(
  input: CommandaryImportExportBundleInput,
): CommandaryImportExportBundle {
  const bundleVersion =
    input.bundleVersion ?? CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION;

  return {
    kind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
    bundleVersion,
    metadata: defineImportExportBundleMetadata(input.metadata),
    compatibility: defineImportExportBundleCompatibilityMetadata({
      bundleVersion,
      ...input.compatibility,
    }),
    sensitivityPolicy:
      input.sensitivityPolicy ?? defaultImportExportSensitivityPolicy,
    safetyPolicy: input.safetyPolicy ?? defaultImportExportSafetyPolicy,
    storageBoundary:
      input.storageBoundary ?? defaultImportExportStorageBoundaryPolicy,
    data: input.data,
  };
}
