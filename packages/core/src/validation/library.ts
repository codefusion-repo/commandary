import { createValidationIssue, validationResultFromIssues } from "./result.ts";
import type { ValidationIssue, ValidationResult } from "./result.ts";
import { validateCommandRecord } from "./command.ts";
import {
  validateEnvironmentMetadata,
  validateEnvironmentSource,
} from "./environment.ts";
import { validateImportExportBundlePlaceholder } from "./import-export.ts";
import { validateLocalStorageReference } from "./storage.ts";
import { validateTag } from "./tag.ts";
import { validateWorkspace } from "./workspace.ts";
import {
  fieldPath,
  indexPath,
  isRecord,
  requireArrayField,
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
} from "./utils.ts";

// Structural validation for stored libraries, including older definitions.
// Validate the selected command with validateCommandRecord before use.
export function validateCommandLibrary(
  library: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    library,
    path,
    "command_library.type",
    "Command library",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  requireNonEmptyStringField(
    record,
    "id",
    path,
    "command_library",
    "Command library id",
    issues,
  );
  requireNonEmptyStringField(
    record,
    "name",
    path,
    "command_library",
    "Command library name",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "command_library",
    "Command library description",
    issues,
  );

  validateArrayItems(
    record,
    "commands",
    path,
    "Command library commands",
    "command_library",
    (item, itemPath) =>
      validateCommandRecord(item, itemPath, {
        validateCliManagedVariables: false,
      }),
    issues,
  );
  validateArrayItems(
    record,
    "workspaces",
    path,
    "Command library workspaces",
    "command_library",
    validateWorkspace,
    issues,
  );
  validateArrayItems(
    record,
    "tags",
    path,
    "Command library tags",
    "command_library",
    validateTag,
    issues,
  );
  validateArrayItems(
    record,
    "environments",
    path,
    "Command library environments",
    "command_library",
    validateEnvironmentMetadata,
    issues,
  );
  validateArrayItems(
    record,
    "environmentSources",
    path,
    "Command library environment sources",
    "command_library",
    validateEnvironmentSource,
    issues,
  );

  if (record["localStorage"] !== undefined) {
    issues.push(
      ...validateLocalStorageReference(
        record["localStorage"],
        fieldPath(path, "localStorage"),
      ).issues,
    );
  }

  if (record["importExportBundle"] !== undefined) {
    issues.push(
      ...validateImportExportBundlePlaceholder(
        record["importExportBundle"],
        fieldPath(path, "importExportBundle"),
      ).issues,
    );
  }

  issues.push(
    ...validateDuplicateIds(
      record,
      "commands",
      path,
      "command_library.commands.id.duplicate",
      "Command ids must be unique within a command library.",
    ),
  );
  issues.push(
    ...validateDuplicateIds(
      record,
      "workspaces",
      path,
      "command_library.workspaces.id.duplicate",
      "Workspace ids must be unique within a command library.",
    ),
  );
  issues.push(
    ...validateDuplicateIds(
      record,
      "tags",
      path,
      "command_library.tags.id.duplicate",
      "Tag ids must be unique within a command library.",
    ),
  );

  return validationResultFromIssues(issues);
}

function validateArrayItems(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  label: string,
  codePrefix: string,
  validator: (item: unknown, path: string) => ValidationResult,
  issues: ValidationIssue[],
): void {
  const items = requireArrayField(record, field, path, codePrefix, label, issues);

  if (items === undefined) {
    return;
  }

  items.forEach((item, index) => {
    issues.push(
      ...validator(item, indexPath(fieldPath(path, field), index)).issues,
    );
  });
}

function validateDuplicateIds(
  record: Readonly<Record<string, unknown>>,
  field: string,
  path: string,
  code: string,
  message: string,
): readonly ValidationIssue[] {
  const items = record[field];
  if (!Array.isArray(items)) {
    return [];
  }

  const seenIds = new Map<string, number>();
  const issues: ValidationIssue[] = [];

  items.forEach((item, index) => {
    if (!isRecord(item) || typeof item["id"] !== "string") {
      return;
    }

    const firstIndex = seenIds.get(item["id"]);
    if (firstIndex === undefined) {
      seenIds.set(item["id"], index);
      return;
    }

    issues.push(
      createValidationIssue({
        code,
        path: fieldPath(indexPath(fieldPath(path, field), index), "id"),
        message: `${message} Duplicate id first appeared at index ${firstIndex}.`,
      }),
    );
  });

  return issues;
}
