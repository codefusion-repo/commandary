import { normalizeMetadataId } from "./metadata-id.ts";

export type TagId = string;

export interface Tag {
  readonly id: TagId;
  readonly label: string;
  readonly description?: string;
}

export interface TagInput {
  readonly id: TagId;
  readonly label: string;
  readonly description?: string;
}

export type TagIssueCode =
  | "tag.input.not_object"
  | "tag.id.invalid"
  | "tag.label.required"
  | "tag.label.not_string"
  | "tag.label.blank"
  | "tag.label.control_character"
  | "tag.label.json_like"
  | "tag.description.not_string"
  | "tag.description.control_character"
  | "tag.description.too_long";

export type TagIssueField = "id" | "label" | "description";

export interface TagIssue {
  readonly code: TagIssueCode;
  readonly message: string;
  readonly field?: TagIssueField;
  readonly metadataIssueCode?: string;
}

export interface ValidTagNormalizationResult {
  readonly valid: true;
  readonly tag: Tag;
  readonly issues: readonly TagIssue[];
}

export interface InvalidTagNormalizationResult {
  readonly valid: false;
  readonly issues: readonly TagIssue[];
}

export type TagNormalizationResult =
  | ValidTagNormalizationResult
  | InvalidTagNormalizationResult;

export type TagValidationResult = TagNormalizationResult;

export interface TagSummary {
  readonly id: TagId;
  readonly label: string;
  readonly description?: string;
}

export const TAG_DESCRIPTION_MAX_LENGTH = 500;

const EMPTY_TAG_ISSUES: readonly TagIssue[] = Object.freeze([]);
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;

export function defineTag(input: TagInput): Tag {
  return {
    id: input.id,
    label: input.label,
    ...(input.description === undefined ? {} : { description: input.description }),
  };
}

export function normalizeTag(input: unknown): TagNormalizationResult {
  if (!isRecord(input)) {
    return invalidTagResult([
      tagIssue(
        "tag.input.not_object",
        "Tag input must be an object.",
      ),
    ]);
  }

  const issues: TagIssue[] = [];
  const normalizedId = normalizeTagId(input["id"], issues);
  const normalizedLabel = normalizeTagLabel(input["label"], issues);
  const normalizedDescription = normalizeOptionalTagDescription(
    input["description"],
  );

  issues.push(...normalizedDescription.issues);

  if (
    normalizedId === undefined ||
    normalizedLabel === undefined ||
    issues.length > 0
  ) {
    return invalidTagResult(issues);
  }

  return Object.freeze({
    valid: true,
    tag: Object.freeze({
      id: normalizedId,
      label: normalizedLabel,
      ...(normalizedDescription.value === undefined
        ? {}
        : { description: normalizedDescription.value }),
    }),
    issues: EMPTY_TAG_ISSUES,
  });
}

export function validateTagInput(input: unknown): TagValidationResult {
  return normalizeTag(input);
}

export function createTagSummary(tag: Tag): TagSummary {
  return Object.freeze({
    id: tag.id,
    label: tag.label,
    ...(tag.description === undefined ? {} : { description: tag.description }),
  });
}

function normalizeTagId(
  value: unknown,
  issues: TagIssue[],
): TagId | undefined {
  const result = normalizeMetadataId({ kind: "tag", id: value });

  if (!result.valid) {
    const metadataIssue = result.issues[0];

    issues.push(
      tagIssue(
        "tag.id.invalid",
        "Tag id must be a valid tag metadata id.",
        "id",
        metadataIssue?.code,
      ),
    );
    return undefined;
  }

  return result.normalizedId;
}

function normalizeTagLabel(
  value: unknown,
  issues: TagIssue[],
): string | undefined {
  if (value === undefined) {
    issues.push(
      tagIssue(
        "tag.label.required",
        "Tag label is required.",
        "label",
      ),
    );
    return undefined;
  }

  if (typeof value !== "string") {
    issues.push(
      tagIssue(
        "tag.label.not_string",
        "Tag label must be a string.",
        "label",
      ),
    );
    return undefined;
  }

  const normalizedLabel = value.trim();

  if (normalizedLabel.length === 0) {
    issues.push(
      tagIssue(
        "tag.label.blank",
        "Tag label must not be blank after trimming.",
        "label",
      ),
    );
    return undefined;
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedLabel)) {
    issues.push(
      tagIssue(
        "tag.label.control_character",
        "Tag label must not contain control characters.",
        "label",
      ),
    );
    return undefined;
  }

  if (looksJsonLike(normalizedLabel)) {
    issues.push(
      tagIssue(
        "tag.label.json_like",
        "Tag label must not look like a raw JSON structure.",
        "label",
      ),
    );
    return undefined;
  }

  return normalizedLabel;
}

function normalizeOptionalTagDescription(value: unknown): {
  readonly value?: string;
  readonly issues: readonly TagIssue[];
} {
  if (value === undefined) {
    return { issues: EMPTY_TAG_ISSUES };
  }

  if (typeof value !== "string") {
    return {
      issues: [
        tagIssue(
          "tag.description.not_string",
          "Tag description must be a string when present.",
          "description",
        ),
      ],
    };
  }

  const normalizedDescription = value.trim();

  if (normalizedDescription.length === 0) {
    return { issues: EMPTY_TAG_ISSUES };
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedDescription)) {
    return {
      issues: [
        tagIssue(
          "tag.description.control_character",
          "Tag description must not contain control characters.",
          "description",
        ),
      ],
    };
  }

  if (normalizedDescription.length > TAG_DESCRIPTION_MAX_LENGTH) {
    return {
      issues: [
        tagIssue(
          "tag.description.too_long",
          "Tag description must stay within the bounded length.",
          "description",
        ),
      ],
    };
  }

  return {
    value: normalizedDescription,
    issues: EMPTY_TAG_ISSUES,
  };
}

function invalidTagResult(
  issues: readonly TagIssue[],
): InvalidTagNormalizationResult {
  return Object.freeze({
    valid: false,
    issues: Object.freeze([...issues]),
  });
}

function tagIssue(
  code: TagIssueCode,
  message: string,
  field?: TagIssueField,
  metadataIssueCode?: string,
): TagIssue {
  return Object.freeze({
    code,
    message,
    ...(field === undefined ? {} : { field }),
    ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
  });
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function looksJsonLike(value: string): boolean {
  return (
    (value.startsWith("{") && value.endsWith("}")) ||
    (value.startsWith("[") && value.endsWith("]"))
  );
}
