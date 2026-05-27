import type {
  SafetyDecisionState,
  SafetyRiskLevel,
} from "../domain/safety.js";
import { validationResultFromIssues } from "./result.js";
import type { ValidationIssue, ValidationResult } from "./result.js";
import {
  fieldPath,
  indexPath,
  requireArrayField,
  requireNonEmptyStringField,
  requireRecord,
  validateOptionalStringField,
  validateSupportedStringField,
} from "./utils.js";

const SAFETY_RISK_LEVELS = [
  "unclassified",
  "low",
  "medium",
  "high",
  "critical",
] as const satisfies readonly SafetyRiskLevel[];

const SAFETY_DECISION_STATES = [
  "unclassified",
  "allowed",
  "requires-confirmation",
  "blocked",
] as const satisfies readonly SafetyDecisionState[];

export function validateSafetyMetadata(
  safety: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    safety,
    path,
    "safety.type",
    "Safety metadata",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  issues.push(
    ...validateSafetyClassification(
      record["classification"],
      fieldPath(path, "classification"),
    ).issues,
  );
  validateOptionalStringField(
    record,
    "notes",
    path,
    "safety",
    "Safety notes",
    issues,
  );

  return validationResultFromIssues(issues);
}

export function validateSafetyClassification(
  classification: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    classification,
    path,
    "safety_classification.type",
    "Safety classification",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  validateSupportedStringField(
    record,
    "riskLevel",
    path,
    "safety_classification.riskLevel.unsupported",
    "Safety risk level",
    SAFETY_RISK_LEVELS,
    issues,
  );
  validateSupportedStringField(
    record,
    "decision",
    path,
    "safety_classification.decision.unsupported",
    "Safety decision state",
    SAFETY_DECISION_STATES,
    issues,
  );

  const warnings = requireArrayField(
    record,
    "warnings",
    path,
    "safety_classification",
    "Safety warnings",
    issues,
  );
  if (warnings !== undefined) {
    warnings.forEach((warning, index) => {
      issues.push(
        ...validateSafetyWarningMetadata(
          warning,
          indexPath(fieldPath(path, "warnings"), index),
        ).issues,
      );
    });
  }

  return validationResultFromIssues(issues);
}

export function validateSafetyWarningMetadata(
  warning: unknown,
  path = "$",
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const record = requireRecord(
    warning,
    path,
    "safety_warning.type",
    "Safety warning metadata",
    issues,
  );

  if (record === undefined) {
    return validationResultFromIssues(issues);
  }

  requireNonEmptyStringField(
    record,
    "code",
    path,
    "safety_warning",
    "Safety warning code",
    issues,
  );
  requireNonEmptyStringField(
    record,
    "message",
    path,
    "safety_warning",
    "Safety warning message",
    issues,
  );
  validateSupportedStringField(
    record,
    "riskLevel",
    path,
    "safety_warning.riskLevel.unsupported",
    "Safety warning risk level",
    SAFETY_RISK_LEVELS,
    issues,
  );

  return validationResultFromIssues(issues);
}
