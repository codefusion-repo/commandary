import {
  COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
  CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION,
  SUPPORTED_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSIONS,
} from "./bundle.ts";
import type {
  CommandaryImportExportBundleKind,
  ImportExportBundleVersion,
} from "./bundle.ts";
import { createImportExportIssue } from "./result.ts";
import type { ImportExportIssue } from "./result.ts";

export type ImportExportBundleCompatibilityStatus =
  | "compatible"
  | "unsupported-kind"
  | "unsupported-version"
  | "future-version";

export interface ImportExportBundleCompatibilityInput {
  readonly kind: string;
  readonly bundleVersion: ImportExportBundleVersion;
  readonly currentBundleVersion?: ImportExportBundleVersion;
  readonly supportedBundleVersions?: readonly ImportExportBundleVersion[];
}

export interface ImportExportBundleCompatibility {
  readonly kind: string;
  readonly expectedKind: CommandaryImportExportBundleKind;
  readonly bundleVersion: ImportExportBundleVersion;
  readonly currentBundleVersion: ImportExportBundleVersion;
  readonly supportedBundleVersions: readonly ImportExportBundleVersion[];
  readonly status: ImportExportBundleCompatibilityStatus;
  readonly issues: readonly ImportExportIssue[];
}

export function checkImportExportBundleCompatibility(
  input: ImportExportBundleCompatibilityInput,
): ImportExportBundleCompatibility {
  const currentBundleVersion =
    input.currentBundleVersion ??
    CURRENT_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSION;
  const supportedBundleVersions = [
    ...(input.supportedBundleVersions ??
      SUPPORTED_COMMANDARY_IMPORT_EXPORT_BUNDLE_VERSIONS),
  ];

  if (input.kind !== COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND) {
    return freezeCompatibility({
      ...baseCompatibility(input, currentBundleVersion, supportedBundleVersions),
      status: "unsupported-kind",
      issues: [
        createImportExportIssue({
          code: "import_export.compatibility.kind.unsupported",
          message:
            "Import/export bundle kind is not supported by the Commandary import/export contract.",
          category: "compatibility",
          operation: "compatibility-check",
          path: "$.kind",
          field: "kind",
          recoverable: false,
        }),
      ],
    });
  }

  if (
    !Number.isInteger(input.bundleVersion) ||
    input.bundleVersion < 1
  ) {
    return freezeCompatibility({
      ...baseCompatibility(input, currentBundleVersion, supportedBundleVersions),
      status: "unsupported-version",
      issues: [
        createImportExportIssue({
          code: "import_export.compatibility.version.invalid",
          message:
            "Import/export bundle version must be a supported positive integer.",
          category: "compatibility",
          operation: "compatibility-check",
          path: "$.bundleVersion",
          field: "bundleVersion",
          recoverable: false,
        }),
      ],
    });
  }

  if (input.bundleVersion > currentBundleVersion) {
    return freezeCompatibility({
      ...baseCompatibility(input, currentBundleVersion, supportedBundleVersions),
      status: "future-version",
      issues: [
        createImportExportIssue({
          code: "import_export.compatibility.version.future",
          message:
            "Import/export bundle version is newer than this contract supports.",
          category: "compatibility",
          operation: "compatibility-check",
          path: "$.bundleVersion",
          field: "bundleVersion",
          recoverable: true,
        }),
      ],
    });
  }

  if (!supportedBundleVersions.includes(input.bundleVersion)) {
    return freezeCompatibility({
      ...baseCompatibility(input, currentBundleVersion, supportedBundleVersions),
      status: "unsupported-version",
      issues: [
        createImportExportIssue({
          code: "import_export.compatibility.version.unsupported",
          message:
            "Import/export bundle version is not in the supported version set.",
          category: "compatibility",
          operation: "compatibility-check",
          path: "$.bundleVersion",
          field: "bundleVersion",
          recoverable: true,
        }),
      ],
    });
  }

  return freezeCompatibility({
    ...baseCompatibility(input, currentBundleVersion, supportedBundleVersions),
    status: "compatible",
    issues: [],
  });
}

function baseCompatibility(
  input: ImportExportBundleCompatibilityInput,
  currentBundleVersion: ImportExportBundleVersion,
  supportedBundleVersions: readonly ImportExportBundleVersion[],
): Omit<ImportExportBundleCompatibility, "status" | "issues"> {
  return {
    kind: input.kind,
    expectedKind: COMMANDARY_IMPORT_EXPORT_BUNDLE_KIND,
    bundleVersion: input.bundleVersion,
    currentBundleVersion,
    supportedBundleVersions: Object.freeze([...supportedBundleVersions]),
  };
}

function freezeCompatibility(
  compatibility: ImportExportBundleCompatibility,
): ImportExportBundleCompatibility {
  return Object.freeze({
    ...compatibility,
    supportedBundleVersions: Object.freeze([
      ...compatibility.supportedBundleVersions,
    ]),
    issues: Object.freeze([...compatibility.issues]),
  });
}
