import type {
  BaselineEnvironmentName,
  EnvironmentSourceKind,
} from "../domain/environment.js";
import { createValidationIssue, validationResultFromIssues } from "./result.js";
import type { ValidationIssue, ValidationResult } from "./result.js";
import {
  fieldPath,
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
  validateSupportedStringField,
} from "./utils.js";

const BASELINE_ENVIRONMENT_NAMES = [
  "local",
  "development",
  "staging",
  "production",
  "test",
] as const satisfies readonly BaselineEnvironmentName[];

const ENVIRONMENT_SOURCE_KINDS = [
  "unspecified",
  "user-provided",
  "local-environment",
  "environment-file",
  "custom",
] as const satisfies readonly EnvironmentSourceKind[];

export function validateEnvironmentMetadata(
  environment: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    environment,
    path,
    "environment.type",
    "Environment metadata",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  const kind = record["kind"];

  if (kind === "baseline") {
    validateSupportedStringField(
      record,
      "name",
      path,
      "environment.name.unsupported",
      "Baseline environment name",
      BASELINE_ENVIRONMENT_NAMES,
      issues,
    );
  } else if (kind === "custom") {
    requireNonEmptyStringField(
      record,
      "name",
      path,
      "environment",
      "Custom environment name",
      issues,
    );
  } else {
    issues.push(
      createValidationIssue({
        code: "environment.kind.unsupported",
        path: fieldPath(path, "kind"),
        message: "Environment kind must be either baseline or custom.",
      }),
    );
  }

  validateOptionalStringField(
    record,
    "description",
    path,
    "environment",
    "Environment description",
    issues,
  );

  return validationResultFromIssues(issues);
}

export function validateEnvironmentSource(
  environmentSource: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    environmentSource,
    path,
    "environment_source.type",
    "Environment source",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  validateSupportedStringField(
    record,
    "kind",
    path,
    "environment_source.kind.unsupported",
    "Environment source kind",
    ENVIRONMENT_SOURCE_KINDS,
    issues,
  );
  validateOptionalStringField(
    record,
    "label",
    path,
    "environment_source",
    "Environment source label",
    issues,
  );
  validateOptionalStringField(
    record,
    "description",
    path,
    "environment_source",
    "Environment source description",
    issues,
  );

  return validationResultFromIssues(issues);
}
