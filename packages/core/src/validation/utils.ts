import { createValidationIssue } from "./result.ts";
import type { ValidationIssue } from "./result.ts";

export type ValidationRecord = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is ValidationRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function fieldPath(path: string, field: string): string {
  return `${path}.${field}`;
}

export function indexPath(path: string, index: number): string {
  return `${path}[${index}]`;
}

export function requireRecord(
  value: unknown,
  path: string,
  code: string,
  label: string,
  issues: ValidationIssue[],
): ValidationRecord | undefined {
  if (isRecord(value)) {
    return value;
  }

  issues.push(
    createValidationIssue({
      code,
      path,
      message: `${label} must be an object.`,
    }),
  );
  return undefined;
}

export function requireNonEmptyStringField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: ValidationIssue[],
): string | undefined {
  const value = record[field];
  const valuePath = fieldPath(path, field);

  if (typeof value !== "string") {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.type`,
        path: valuePath,
        message: `${label} must be a string.`,
      }),
    );
    return undefined;
  }

  if (value.trim().length === 0) {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.required`,
        path: valuePath,
        message: `${label} must be a non-empty string.`,
      }),
    );
    return undefined;
  }

  return value;
}

export function validateOptionalStringField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: ValidationIssue[],
): void {
  const value = record[field];

  if (value !== undefined && typeof value !== "string") {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.type`,
        path: fieldPath(path, field),
        message: `${label} must be a string when present.`,
      }),
    );
  }
}

export function requireArrayField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: ValidationIssue[],
): readonly unknown[] | undefined {
  const value = record[field];

  if (!Array.isArray(value)) {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.type`,
        path: fieldPath(path, field),
        message: `${label} must be an array.`,
      }),
    );
    return undefined;
  }

  return value;
}

export function requireBooleanField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: ValidationIssue[],
): boolean | undefined {
  const value = record[field];

  if (typeof value !== "boolean") {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.type`,
        path: fieldPath(path, field),
        message: `${label} must be a boolean.`,
      }),
    );
    return undefined;
  }

  return value;
}

export function validateOptionalBooleanField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: ValidationIssue[],
): void {
  const value = record[field];

  if (value !== undefined && typeof value !== "boolean") {
    issues.push(
      createValidationIssue({
        code: `${codePrefix}.${field}.type`,
        path: fieldPath(path, field),
        message: `${label} must be a boolean when present.`,
      }),
    );
  }
}

export function isOneOf<T extends string>(
  value: unknown,
  allowedValues: readonly T[],
): value is T {
  return (
    typeof value === "string" &&
    (allowedValues as readonly string[]).includes(value)
  );
}

export function validateSupportedStringField<T extends string>(
  record: ValidationRecord,
  field: string,
  path: string,
  code: string,
  label: string,
  allowedValues: readonly T[],
  issues: ValidationIssue[],
): T | undefined {
  const value = record[field];

  if (!isOneOf(value, allowedValues)) {
    issues.push(
      createValidationIssue({
        code,
        path: fieldPath(path, field),
        message: `${label} must be one of: ${allowedValues.join(", ")}.`,
      }),
    );
    return undefined;
  }

  return value;
}
