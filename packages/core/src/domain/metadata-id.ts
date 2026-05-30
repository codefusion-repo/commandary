export type MetadataIdKind =
  | "workspace"
  | "tag"
  | "environment"
  | "environment-source";

export type EnvironmentMetadataIdMode = "baseline-or-custom" | "custom";

export type MetadataIdIssueCode =
  | "metadata_id.input.blank"
  | "metadata_id.input.not_string"
  | "metadata_id.input.control_character"
  | "metadata_id.input.path_separator"
  | "metadata_id.input.shell_metacharacter"
  | "metadata_id.input.whitespace"
  | "metadata_id.input.json_like"
  | "metadata_id.input.unsupported_character"
  | "metadata_id.prefix.invalid"
  | "metadata_id.environment.baseline_collision"
  | "metadata_id.collision.normalized";

export interface MetadataIdInput {
  readonly kind: MetadataIdKind;
  readonly id: unknown;
  readonly environmentMode?: EnvironmentMetadataIdMode;
}

export interface MetadataIdIssue {
  readonly code: MetadataIdIssueCode;
  readonly kind: MetadataIdKind;
  readonly message: string;
  readonly index?: number;
  readonly normalizedId?: string;
  readonly indexes?: readonly number[];
}

export interface ValidMetadataIdNormalizationResult {
  readonly valid: true;
  readonly kind: MetadataIdKind;
  readonly normalizedId: string;
  readonly issues: readonly MetadataIdIssue[];
}

export interface InvalidMetadataIdNormalizationResult {
  readonly valid: false;
  readonly kind: MetadataIdKind;
  readonly issues: readonly MetadataIdIssue[];
}

export type MetadataIdNormalizationResult =
  | ValidMetadataIdNormalizationResult
  | InvalidMetadataIdNormalizationResult;

export type MetadataIdValidationResult = MetadataIdNormalizationResult;

export interface MetadataIdCollision {
  readonly normalizedId: string;
  readonly indexes: readonly number[];
}

export interface ValidMetadataIdCollisionResult {
  readonly valid: true;
  readonly normalizedIds: readonly string[];
  readonly collisions: readonly MetadataIdCollision[];
  readonly issues: readonly MetadataIdIssue[];
}

export interface InvalidMetadataIdCollisionResult {
  readonly valid: false;
  readonly normalizedIds: readonly string[];
  readonly collisions: readonly MetadataIdCollision[];
  readonly issues: readonly MetadataIdIssue[];
}

export type MetadataIdCollisionResult =
  | ValidMetadataIdCollisionResult
  | InvalidMetadataIdCollisionResult;

const EMPTY_METADATA_ID_ISSUES: readonly MetadataIdIssue[] = Object.freeze([]);
const EMPTY_METADATA_ID_COLLISIONS: readonly MetadataIdCollision[] =
  Object.freeze([]);

const BASELINE_ENVIRONMENT_NAMES = [
  "local",
  "development",
  "staging",
  "production",
  "test",
] as const;

export const BASELINE_ENVIRONMENT_METADATA_IDS = Object.freeze(
  BASELINE_ENVIRONMENT_NAMES.map((name) => `environment:${name}`),
);

const REQUIRED_PREFIX_BY_KIND = {
  workspace: "workspace:",
  tag: "tag:",
  environment: "environment:",
  "environment-source": "source:",
} as const satisfies Readonly<Record<MetadataIdKind, string>>;

const KIND_LABEL_BY_KIND = {
  workspace: "Workspace",
  tag: "Tag",
  environment: "Environment",
  "environment-source": "Environment source",
} as const satisfies Readonly<Record<MetadataIdKind, string>>;

const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;
const PATH_SEPARATOR_PATTERN = /[\\/]/u;
const SHELL_METACHARACTER_PATTERN = /[|&;<>()[\]$`'"*!?#~]/u;
const WHITESPACE_PATTERN = /\s/u;
const SAFE_ID_SEGMENTS_PATTERN = /^[a-z0-9_-]+(?::[a-z0-9_-]+)*$/u;

export function normalizeMetadataId(
  input: MetadataIdInput,
): MetadataIdNormalizationResult {
  const kind = input.kind;

  if (typeof input.id !== "string") {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.not_string",
      "Metadata id input must be a string.",
    );
  }

  const trimmedId = input.id.trim();

  if (trimmedId.length === 0) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.blank",
      "Metadata id must not be blank after trimming.",
    );
  }

  if (CONTROL_CHARACTER_PATTERN.test(trimmedId)) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.control_character",
      "Metadata id must not contain control characters.",
    );
  }

  if (looksJsonLike(trimmedId)) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.json_like",
      "Metadata id must not look like a raw JSON structure.",
    );
  }

  if (PATH_SEPARATOR_PATTERN.test(trimmedId)) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.path_separator",
      "Metadata id must not contain path separators.",
    );
  }

  if (SHELL_METACHARACTER_PATTERN.test(trimmedId)) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.shell_metacharacter",
      "Metadata id must not contain shell metacharacters.",
    );
  }

  if (WHITESPACE_PATTERN.test(trimmedId)) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.whitespace",
      "Metadata id must not contain whitespace.",
    );
  }

  const normalizedCandidate = trimmedId.toLowerCase();
  const canonicalId = canonicalizeMetadataId(input, normalizedCandidate);

  if (canonicalId === undefined) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.prefix.invalid",
      prefixInvalidMessage(kind),
    );
  }

  if (
    input.environmentMode === "custom" &&
    isBaselineEnvironmentId(canonicalId)
  ) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.environment.baseline_collision",
      "Custom environment id must not collide with a baseline environment id.",
    );
  }

  const prefix = REQUIRED_PREFIX_BY_KIND[kind];
  const unprefixedId = canonicalId.slice(prefix.length);

  if (!SAFE_ID_SEGMENTS_PATTERN.test(unprefixedId)) {
    return invalidMetadataIdResult(
      kind,
      "metadata_id.input.unsupported_character",
      [
        "Metadata id must use ASCII letters, numbers, dashes, underscores,",
        "and colons after normalization.",
      ].join(" "),
    );
  }

  return Object.freeze({
    valid: true,
    kind,
    normalizedId: canonicalId,
    issues: EMPTY_METADATA_ID_ISSUES,
  });
}

export function validateMetadataId(
  input: MetadataIdInput,
): MetadataIdValidationResult {
  return normalizeMetadataId(input);
}

export function detectMetadataIdCollisions(
  inputs: readonly MetadataIdInput[],
): MetadataIdCollisionResult {
  const normalizedIds: string[] = [];
  const issues: MetadataIdIssue[] = [];
  const normalizedIndex = new Map<string, number[]>();

  inputs.forEach((input, index) => {
    const result = normalizeMetadataId(input);

    if (!result.valid) {
      issues.push(
        ...result.issues.map((issue) =>
          freezeMetadataIdIssue({ ...issue, index }),
        ),
      );
      return;
    }

    normalizedIds.push(result.normalizedId);

    const indexes = normalizedIndex.get(result.normalizedId) ?? [];
    indexes.push(index);
    normalizedIndex.set(result.normalizedId, indexes);
  });

  const collisions = [...normalizedIndex.entries()]
    .filter(([, indexes]) => indexes.length > 1)
    .map(([normalizedId, indexes]) =>
      Object.freeze({
        normalizedId,
        indexes: Object.freeze([...indexes]),
      }),
    );

  issues.push(
    ...collisions.map((collision) => {
      const firstCollisionIndex = collision.indexes[0] ?? 0;

      return freezeMetadataIdIssue({
        code: "metadata_id.collision.normalized",
        kind: inputs[firstCollisionIndex]?.kind ?? "workspace",
        message: "Metadata ids must be unique after normalization.",
        normalizedId: collision.normalizedId,
        indexes: collision.indexes,
      });
    }),
  );

  if (issues.length > 0) {
    return Object.freeze({
      valid: false,
      normalizedIds: Object.freeze([...normalizedIds]),
      collisions: Object.freeze(collisions),
      issues: Object.freeze(issues),
    });
  }

  return Object.freeze({
    valid: true,
    normalizedIds: Object.freeze([...normalizedIds]),
    collisions: EMPTY_METADATA_ID_COLLISIONS,
    issues: EMPTY_METADATA_ID_ISSUES,
  });
}

function canonicalizeMetadataId(
  input: MetadataIdInput,
  normalizedCandidate: string,
): string | undefined {
  if (
    input.kind === "environment" &&
    isBaselineEnvironmentName(normalizedCandidate)
  ) {
    return `environment:${normalizedCandidate}`;
  }

  const requiredPrefix = REQUIRED_PREFIX_BY_KIND[input.kind];

  if (!normalizedCandidate.startsWith(requiredPrefix)) {
    return undefined;
  }

  if (normalizedCandidate.length === requiredPrefix.length) {
    return undefined;
  }

  return normalizedCandidate;
}

function invalidMetadataIdResult(
  kind: MetadataIdKind,
  code: MetadataIdIssueCode,
  message: string,
): InvalidMetadataIdNormalizationResult {
  return Object.freeze({
    valid: false,
    kind,
    issues: Object.freeze([
      freezeMetadataIdIssue({
        code,
        kind,
        message,
      }),
    ]),
  });
}

function freezeMetadataIdIssue(issue: MetadataIdIssue): MetadataIdIssue {
  return Object.freeze({
    code: issue.code,
    kind: issue.kind,
    message: issue.message,
    ...(issue.index === undefined ? {} : { index: issue.index }),
    ...(issue.normalizedId === undefined
      ? {}
      : { normalizedId: issue.normalizedId }),
    ...(issue.indexes === undefined
      ? {}
      : { indexes: Object.freeze([...issue.indexes]) }),
  });
}

function prefixInvalidMessage(kind: MetadataIdKind): string {
  const requiredPrefix = REQUIRED_PREFIX_BY_KIND[kind];
  const label = KIND_LABEL_BY_KIND[kind];

  if (kind === "environment") {
    return [
      `${label} metadata id must start with "${requiredPrefix}"`,
      "unless it is a baseline environment name.",
    ].join(" ");
  }

  return `${label} metadata id must start with "${requiredPrefix}".`;
}

function looksJsonLike(value: string): boolean {
  return (
    (value.startsWith("{") && value.endsWith("}")) ||
    (value.startsWith("[") && value.endsWith("]"))
  );
}

function isBaselineEnvironmentName(
  value: string,
): value is (typeof BASELINE_ENVIRONMENT_NAMES)[number] {
  return (BASELINE_ENVIRONMENT_NAMES as readonly string[]).includes(value);
}

function isBaselineEnvironmentId(value: string): boolean {
  return (BASELINE_ENVIRONMENT_METADATA_IDS as readonly string[]).includes(
    value,
  );
}
