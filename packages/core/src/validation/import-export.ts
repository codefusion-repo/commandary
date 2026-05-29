import { validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import {
  requireBooleanField,
  requireRecord,
  validateOptionalStringField,
  validateSupportedStringField,
} from "./utils.ts";

const IMPORT_EXPORT_KINDS = ["import-export-bundle"] as const;
const IMPORT_EXPORT_FORMATS = ["deferred"] as const;
const IMPORT_EXPORT_OWNERSHIPS = ["portable-user-owned"] as const;

export function validateImportExportBundlePlaceholder(
  bundle: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    bundle,
    path,
    "import_export.type",
    "Import/export bundle placeholder",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  validateSupportedStringField(
    record,
    "kind",
    path,
    "import_export.kind.unsupported",
    "Import/export bundle kind",
    IMPORT_EXPORT_KINDS,
    issues,
  );
  validateSupportedStringField(
    record,
    "format",
    path,
    "import_export.format.unsupported",
    "Import/export bundle format",
    IMPORT_EXPORT_FORMATS,
    issues,
  );
  validateSupportedStringField(
    record,
    "ownership",
    path,
    "import_export.ownership.unsupported",
    "Import/export bundle ownership",
    IMPORT_EXPORT_OWNERSHIPS,
    issues,
  );
  requireBooleanField(
    record,
    "includesSafetyMetadata",
    path,
    "import_export",
    "Import/export includes safety metadata marker",
    issues,
  );
  requireBooleanField(
    record,
    "includesSensitivityMarkers",
    path,
    "import_export",
    "Import/export includes sensitivity markers marker",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "import_export",
    "Import/export description",
    issues,
  );

  return validationResultFromIssues(issues);
}
