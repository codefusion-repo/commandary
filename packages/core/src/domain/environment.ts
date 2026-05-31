import { normalizeMetadataId } from "./metadata-id.ts";

export type BaselineEnvironmentName =
  | "local"
  | "development"
  | "staging"
  | "production"
  | "test";

export type EnvironmentId = string;

export interface BaselineEnvironmentMetadata {
  readonly kind: "baseline";
  readonly id?: EnvironmentId;
  readonly name: BaselineEnvironmentName;
  readonly description?: string;
}

export interface CustomEnvironmentMetadata {
  readonly kind: "custom";
  readonly id?: EnvironmentId;
  readonly name: string;
  readonly description?: string;
}

export type EnvironmentMetadata =
  | BaselineEnvironmentMetadata
  | CustomEnvironmentMetadata;

export interface NormalizedBaselineEnvironmentMetadata {
  readonly kind: "baseline";
  readonly id: EnvironmentId;
  readonly name: BaselineEnvironmentName;
  readonly description?: string;
}

export interface NormalizedCustomEnvironmentMetadata {
  readonly kind: "custom";
  readonly id: EnvironmentId;
  readonly name: string;
  readonly description?: string;
}

export type NormalizedEnvironmentMetadata =
  | NormalizedBaselineEnvironmentMetadata
  | NormalizedCustomEnvironmentMetadata;

export type EnvironmentSourceKind =
  | "unspecified"
  | "user-provided"
  | "local-environment"
  | "environment-file"
  | "custom";

export type EnvironmentSourceId = string;

export interface EnvironmentSource {
  readonly id: EnvironmentSourceId;
  readonly kind: EnvironmentSourceKind;
  readonly label?: string;
  readonly description?: string;
}

export interface NormalizedEnvironmentSource {
  readonly id: EnvironmentSourceId;
  readonly kind: EnvironmentSourceKind;
  readonly label?: string;
  readonly description?: string;
}

export interface EnvironmentMetadataOptions {
  readonly id?: EnvironmentId;
  readonly description?: string;
}

export interface EnvironmentSourceInput {
  readonly id: EnvironmentSourceId;
  readonly kind: EnvironmentSourceKind;
  readonly label?: string;
  readonly description?: string;
}

export type EnvironmentSourceIssueCode =
  | "environment_source.input.not_object"
  | "environment_source.id.invalid"
  | "environment_source.kind.unsupported"
  | "environment_source.label.not_string"
  | "environment_source.label.control_character"
  | "environment_source.label.json_like"
  | "environment_source.label.too_long"
  | "environment_source.description.not_string"
  | "environment_source.description.control_character"
  | "environment_source.description.json_like"
  | "environment_source.description.too_long";

export type EnvironmentSourceIssueField =
  | "id"
  | "kind"
  | "label"
  | "description";

export interface EnvironmentSourceIssue {
  readonly code: EnvironmentSourceIssueCode;
  readonly message: string;
  readonly field?: EnvironmentSourceIssueField;
  readonly metadataIssueCode?: string;
}

export interface ValidEnvironmentSourceNormalizationResult {
  readonly valid: true;
  readonly environmentSource: NormalizedEnvironmentSource;
  readonly issues: readonly EnvironmentSourceIssue[];
}

export interface InvalidEnvironmentSourceNormalizationResult {
  readonly valid: false;
  readonly issues: readonly EnvironmentSourceIssue[];
}

export type EnvironmentSourceNormalizationResult =
  | ValidEnvironmentSourceNormalizationResult
  | InvalidEnvironmentSourceNormalizationResult;

export type EnvironmentSourceValidationResult =
  EnvironmentSourceNormalizationResult;

export type EnvironmentIssueCode =
  | "environment.input.not_object"
  | "environment.id.invalid"
  | "environment.kind.unsupported"
  | "environment.name.required"
  | "environment.name.not_string"
  | "environment.name.blank"
  | "environment.name.control_character"
  | "environment.name.json_like"
  | "environment.name.unsupported"
  | "environment.description.not_string"
  | "environment.description.control_character"
  | "environment.description.too_long"
  | "environment.custom.baseline_collision";

export type EnvironmentIssueField = "id" | "kind" | "name" | "description";

export interface EnvironmentIssue {
  readonly code: EnvironmentIssueCode;
  readonly message: string;
  readonly field?: EnvironmentIssueField;
  readonly metadataIssueCode?: string;
}

export interface ValidEnvironmentMetadataNormalizationResult {
  readonly valid: true;
  readonly environment: NormalizedEnvironmentMetadata;
  readonly productionLike: ProductionLikeEnvironmentResult;
  readonly issues: readonly EnvironmentIssue[];
}

export interface InvalidEnvironmentMetadataNormalizationResult {
  readonly valid: false;
  readonly issues: readonly EnvironmentIssue[];
}

export type EnvironmentMetadataNormalizationResult =
  | ValidEnvironmentMetadataNormalizationResult
  | InvalidEnvironmentMetadataNormalizationResult;

export type EnvironmentMetadataValidationResult =
  EnvironmentMetadataNormalizationResult;

export type ProductionLikeEnvironmentSignalCode =
  | "environment.production_like.baseline_production"
  | "environment.production_like.id"
  | "environment.production_like.name";

export type ProductionLikeEnvironmentSignalSource =
  | "id"
  | "kind"
  | "name";

export interface ProductionLikeEnvironmentSignal {
  readonly code: ProductionLikeEnvironmentSignalCode;
  readonly source: ProductionLikeEnvironmentSignalSource;
  readonly message: string;
}

export interface ProductionLikeEnvironmentResult {
  readonly productionLike: boolean;
  readonly signals: readonly ProductionLikeEnvironmentSignal[];
  readonly message: string;
}

export interface EnvironmentMetadataSummary {
  readonly id: EnvironmentId;
  readonly kind: NormalizedEnvironmentMetadata["kind"];
  readonly name: string;
  readonly description?: string;
  readonly productionLike: boolean;
}

export interface EnvironmentSourceSummary {
  readonly id: EnvironmentSourceId;
  readonly kind: EnvironmentSourceKind;
  readonly label?: string;
  readonly description?: string;
}

export const ENVIRONMENT_DESCRIPTION_MAX_LENGTH = 500;
export const ENVIRONMENT_SOURCE_LABEL_MAX_LENGTH = 120;
export const ENVIRONMENT_SOURCE_DESCRIPTION_MAX_LENGTH = 500;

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

const EMPTY_ENVIRONMENT_ISSUES: readonly EnvironmentIssue[] = Object.freeze([]);
const EMPTY_ENVIRONMENT_SOURCE_ISSUES: readonly EnvironmentSourceIssue[] =
  Object.freeze([]);
const EMPTY_PRODUCTION_LIKE_SIGNALS: readonly ProductionLikeEnvironmentSignal[] =
  Object.freeze([]);

const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/u;
const PRODUCTION_LIKE_TOKENS = [
  "prod",
  "production",
  "live",
  "release",
] as const;

export function defineBaselineEnvironment(
  name: BaselineEnvironmentName,
  options: EnvironmentMetadataOptions = {},
): BaselineEnvironmentMetadata {
  return {
    kind: "baseline",
    ...(options.id === undefined ? {} : { id: options.id }),
    name,
    ...(options.description === undefined
      ? {}
      : { description: options.description }),
  };
}

export function defineCustomEnvironment(
  name: string,
  options: EnvironmentMetadataOptions = {},
): CustomEnvironmentMetadata {
  return {
    kind: "custom",
    ...(options.id === undefined ? {} : { id: options.id }),
    name,
    ...(options.description === undefined
      ? {}
      : { description: options.description }),
  };
}

export function defineEnvironmentSource(
  input: EnvironmentSourceInput,
): EnvironmentSource {
  return {
    id: input.id,
    kind: input.kind,
    ...(input.label === undefined ? {} : { label: input.label }),
    ...(input.description === undefined ? {} : { description: input.description }),
  };
}

export function normalizeEnvironmentSource(
  input: unknown,
): EnvironmentSourceNormalizationResult {
  if (!isRecord(input)) {
    return invalidEnvironmentSourceResult([
      environmentSourceIssue(
        "environment_source.input.not_object",
        "Environment source input must be an object.",
      ),
    ]);
  }

  const issues: EnvironmentSourceIssue[] = [];
  const normalizedId = normalizeEnvironmentSourceId(input["id"], issues);
  const normalizedKind = normalizeEnvironmentSourceKind(input["kind"], issues);
  const normalizedLabel = normalizeOptionalEnvironmentSourceText({
    value: input["label"],
    field: "label",
    maxLength: ENVIRONMENT_SOURCE_LABEL_MAX_LENGTH,
  });
  const normalizedDescription = normalizeOptionalEnvironmentSourceText({
    value: input["description"],
    field: "description",
    maxLength: ENVIRONMENT_SOURCE_DESCRIPTION_MAX_LENGTH,
  });

  issues.push(...normalizedLabel.issues, ...normalizedDescription.issues);

  if (
    normalizedId === undefined ||
    normalizedKind === undefined ||
    issues.length > 0
  ) {
    return invalidEnvironmentSourceResult(issues);
  }

  return Object.freeze({
    valid: true,
    environmentSource: Object.freeze({
      id: normalizedId,
      kind: normalizedKind,
      ...(normalizedLabel.value === undefined
        ? {}
        : { label: normalizedLabel.value }),
      ...(normalizedDescription.value === undefined
        ? {}
        : { description: normalizedDescription.value }),
    }),
    issues: EMPTY_ENVIRONMENT_SOURCE_ISSUES,
  });
}

export function validateEnvironmentSourceInput(
  input: unknown,
): EnvironmentSourceValidationResult {
  return normalizeEnvironmentSource(input);
}

export function createEnvironmentSourceSummary(
  source: NormalizedEnvironmentSource,
): EnvironmentSourceSummary {
  return Object.freeze({
    id: source.id,
    kind: source.kind,
    ...(source.label === undefined ? {} : { label: source.label }),
    ...(source.description === undefined
      ? {}
      : { description: source.description }),
  });
}

export function normalizeEnvironmentMetadata(
  input: unknown,
): EnvironmentMetadataNormalizationResult {
  if (!isRecord(input)) {
    return invalidEnvironmentResult([
      environmentIssue(
        "environment.input.not_object",
        "Environment metadata input must be an object.",
      ),
    ]);
  }

  const kind = input["kind"];

  if (kind === "baseline") {
    return normalizeBaselineEnvironmentMetadata(input);
  }

  if (kind === "custom") {
    return normalizeCustomEnvironmentMetadata(input);
  }

  return invalidEnvironmentResult([
    environmentIssue(
      "environment.kind.unsupported",
      "Environment kind must be either baseline or custom.",
      "kind",
    ),
  ]);
}

export function validateEnvironmentMetadataInput(
  input: unknown,
): EnvironmentMetadataValidationResult {
  return normalizeEnvironmentMetadata(input);
}

export function detectProductionLikeEnvironmentMetadata(
  environment: EnvironmentMetadata | unknown,
): ProductionLikeEnvironmentResult {
  const signals: ProductionLikeEnvironmentSignal[] = [];

  if (typeof environment === "string") {
    collectProductionLikeSignal(environment, "id", signals);
    return productionLikeEnvironmentResult(signals);
  }

  if (!isRecord(environment)) {
    return productionLikeEnvironmentResult(signals);
  }

  if (
    environment["kind"] === "baseline" &&
    normalizeBaselineEnvironmentNameValue(environment["name"]) === "production"
  ) {
    signals.push(
      productionLikeSignal(
        "environment.production_like.baseline_production",
        "kind",
        "Baseline production environment metadata is production-like advisory context.",
      ),
    );
  }

  collectProductionLikeSignal(environment["id"], "id", signals);
  collectProductionLikeSignal(environment["name"], "name", signals);

  return productionLikeEnvironmentResult(signals);
}

export function createEnvironmentMetadataSummary(
  environment: NormalizedEnvironmentMetadata,
): EnvironmentMetadataSummary {
  const productionLike =
    detectProductionLikeEnvironmentMetadata(environment).productionLike;

  return Object.freeze({
    id: environment.id,
    kind: environment.kind,
    name: environment.name,
    ...(environment.description === undefined
      ? {}
      : { description: environment.description }),
    productionLike,
  });
}

function normalizeEnvironmentSourceId(
  value: unknown,
  issues: EnvironmentSourceIssue[],
): EnvironmentSourceId | undefined {
  const result = normalizeMetadataId({ kind: "environment-source", id: value });

  if (!result.valid) {
    const metadataIssue = result.issues[0];

    issues.push(
      environmentSourceIssue(
        "environment_source.id.invalid",
        "Environment source id must be a valid environment source metadata id.",
        "id",
        metadataIssue?.code,
      ),
    );
    return undefined;
  }

  return result.normalizedId;
}

function normalizeEnvironmentSourceKind(
  value: unknown,
  issues: EnvironmentSourceIssue[],
): EnvironmentSourceKind | undefined {
  if (typeof value !== "string") {
    issues.push(
      environmentSourceIssue(
        "environment_source.kind.unsupported",
        "Environment source kind must be one of the supported metadata kinds.",
        "kind",
      ),
    );
    return undefined;
  }

  const normalizedKind = value.trim().toLowerCase();

  if (
    !(ENVIRONMENT_SOURCE_KINDS as readonly string[]).includes(normalizedKind)
  ) {
    issues.push(
      environmentSourceIssue(
        "environment_source.kind.unsupported",
        "Environment source kind must be one of the supported metadata kinds.",
        "kind",
      ),
    );
    return undefined;
  }

  return normalizedKind as EnvironmentSourceKind;
}

function normalizeOptionalEnvironmentSourceText(input: {
  readonly value: unknown;
  readonly field: "label" | "description";
  readonly maxLength: number;
}): {
  readonly value?: string;
  readonly issues: readonly EnvironmentSourceIssue[];
} {
  if (input.value === undefined) {
    return { issues: EMPTY_ENVIRONMENT_SOURCE_ISSUES };
  }

  if (typeof input.value !== "string") {
    return {
      issues: [
        environmentSourceIssue(
          input.field === "label"
            ? "environment_source.label.not_string"
            : "environment_source.description.not_string",
          input.field === "label"
            ? "Environment source label must be a non-sensitive string when present."
            : "Environment source description must be a non-sensitive string when present.",
          input.field,
        ),
      ],
    };
  }

  const normalizedValue = input.value.trim();

  if (normalizedValue.length === 0) {
    return { issues: EMPTY_ENVIRONMENT_SOURCE_ISSUES };
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedValue)) {
    return {
      issues: [
        environmentSourceIssue(
          input.field === "label"
            ? "environment_source.label.control_character"
            : "environment_source.description.control_character",
          input.field === "label"
            ? "Environment source label must not contain control characters."
            : "Environment source description must not contain control characters.",
          input.field,
        ),
      ],
    };
  }

  if (looksJsonLike(normalizedValue)) {
    return {
      issues: [
        environmentSourceIssue(
          input.field === "label"
            ? "environment_source.label.json_like"
            : "environment_source.description.json_like",
          input.field === "label"
            ? "Environment source label must not look like a raw JSON structure."
            : "Environment source description must not look like a raw JSON structure.",
          input.field,
        ),
      ],
    };
  }

  if (normalizedValue.length > input.maxLength) {
    return {
      issues: [
        environmentSourceIssue(
          input.field === "label"
            ? "environment_source.label.too_long"
            : "environment_source.description.too_long",
          input.field === "label"
            ? "Environment source label must stay within the bounded length."
            : "Environment source description must stay within the bounded length.",
          input.field,
        ),
      ],
    };
  }

  return {
    value: normalizedValue,
    issues: EMPTY_ENVIRONMENT_SOURCE_ISSUES,
  };
}

function normalizeBaselineEnvironmentMetadata(
  input: Readonly<Record<string, unknown>>,
): EnvironmentMetadataNormalizationResult {
  const issues: EnvironmentIssue[] = [];
  const normalizedName = normalizeBaselineEnvironmentName(input["name"], issues);
  const normalizedDescription = normalizeOptionalEnvironmentDescription(
    input["description"],
  );

  issues.push(...normalizedDescription.issues);

  if (normalizedName === undefined) {
    return invalidEnvironmentResult(issues);
  }

  const normalizedId = normalizeBaselineEnvironmentId(
    input["id"],
    normalizedName,
    issues,
  );

  if (normalizedId === undefined || issues.length > 0) {
    return invalidEnvironmentResult(issues);
  }

  const environment = Object.freeze({
    kind: "baseline" as const,
    id: normalizedId,
    name: normalizedName,
    ...(normalizedDescription.value === undefined
      ? {}
      : { description: normalizedDescription.value }),
  });

  return Object.freeze({
    valid: true,
    environment,
    productionLike: detectProductionLikeEnvironmentMetadata(environment),
    issues: EMPTY_ENVIRONMENT_ISSUES,
  });
}

function normalizeCustomEnvironmentMetadata(
  input: Readonly<Record<string, unknown>>,
): EnvironmentMetadataNormalizationResult {
  const issues: EnvironmentIssue[] = [];
  const normalizedName = normalizeCustomEnvironmentName(input["name"], issues);
  const normalizedDescription = normalizeOptionalEnvironmentDescription(
    input["description"],
  );

  issues.push(...normalizedDescription.issues);

  if (normalizedName === undefined) {
    return invalidEnvironmentResult(issues);
  }

  const normalizedId = normalizeCustomEnvironmentId(
    input["id"],
    normalizedName,
    issues,
  );

  if (normalizedId === undefined || issues.length > 0) {
    return invalidEnvironmentResult(issues);
  }

  const environment = Object.freeze({
    kind: "custom" as const,
    id: normalizedId,
    name: normalizedName,
    ...(normalizedDescription.value === undefined
      ? {}
      : { description: normalizedDescription.value }),
  });

  return Object.freeze({
    valid: true,
    environment,
    productionLike: detectProductionLikeEnvironmentMetadata(environment),
    issues: EMPTY_ENVIRONMENT_ISSUES,
  });
}

function normalizeBaselineEnvironmentName(
  value: unknown,
  issues: EnvironmentIssue[],
): BaselineEnvironmentName | undefined {
  const normalizedName = normalizeEnvironmentNameValue(value, issues);

  if (normalizedName === undefined) {
    return undefined;
  }

  const baselineName = normalizeBaselineEnvironmentNameValue(normalizedName);

  if (baselineName === undefined) {
    issues.push(
      environmentIssue(
        "environment.name.unsupported",
        "Baseline environment name must be one of: local, development, staging, production, test.",
        "name",
      ),
    );
    return undefined;
  }

  return baselineName;
}

function normalizeCustomEnvironmentName(
  value: unknown,
  issues: EnvironmentIssue[],
): string | undefined {
  const normalizedName = normalizeEnvironmentNameValue(value, issues);

  if (normalizedName === undefined) {
    return undefined;
  }

  if (normalizeBaselineEnvironmentNameValue(normalizedName) !== undefined) {
    issues.push(
      environmentIssue(
        "environment.custom.baseline_collision",
        "Custom environment metadata must not collide with a baseline environment.",
        "name",
      ),
    );
    return undefined;
  }

  return normalizedName;
}

function normalizeEnvironmentNameValue(
  value: unknown,
  issues: EnvironmentIssue[],
): string | undefined {
  if (value === undefined) {
    issues.push(
      environmentIssue(
        "environment.name.required",
        "Environment name is required.",
        "name",
      ),
    );
    return undefined;
  }

  if (typeof value !== "string") {
    issues.push(
      environmentIssue(
        "environment.name.not_string",
        "Environment name must be a string.",
        "name",
      ),
    );
    return undefined;
  }

  const normalizedName = value.trim();

  if (normalizedName.length === 0) {
    issues.push(
      environmentIssue(
        "environment.name.blank",
        "Environment name must not be blank after trimming.",
        "name",
      ),
    );
    return undefined;
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedName)) {
    issues.push(
      environmentIssue(
        "environment.name.control_character",
        "Environment name must not contain control characters.",
        "name",
      ),
    );
    return undefined;
  }

  if (looksJsonLike(normalizedName)) {
    issues.push(
      environmentIssue(
        "environment.name.json_like",
        "Environment name must not look like a raw JSON structure.",
        "name",
      ),
    );
    return undefined;
  }

  return normalizedName;
}

function normalizeBaselineEnvironmentId(
  value: unknown,
  normalizedName: BaselineEnvironmentName,
  issues: EnvironmentIssue[],
): EnvironmentId | undefined {
  const expectedId = `environment:${normalizedName}`;

  if (value === undefined) {
    return expectedId;
  }

  const result = normalizeMetadataId({ kind: "environment", id: value });

  if (!result.valid) {
    addEnvironmentIdIssue(issues, result.issues[0]?.code);
    return undefined;
  }

  if (result.normalizedId !== expectedId) {
    addEnvironmentIdIssue(issues);
    return undefined;
  }

  return result.normalizedId;
}

function normalizeCustomEnvironmentId(
  value: unknown,
  normalizedName: string,
  issues: EnvironmentIssue[],
): EnvironmentId | undefined {
  const idCandidate =
    value === undefined ? `environment:${normalizedName.toLowerCase()}` : value;
  const result = normalizeMetadataId({
    kind: "environment",
    id: idCandidate,
    environmentMode: "custom",
  });

  if (!result.valid) {
    const metadataIssue = result.issues[0];

    if (metadataIssue?.code === "metadata_id.environment.baseline_collision") {
      issues.push(
        environmentIssue(
          "environment.custom.baseline_collision",
          "Custom environment metadata must not collide with a baseline environment.",
          "id",
          metadataIssue.code,
        ),
      );
      return undefined;
    }

    addEnvironmentIdIssue(issues, metadataIssue?.code);
    return undefined;
  }

  return result.normalizedId;
}

function addEnvironmentIdIssue(
  issues: EnvironmentIssue[],
  metadataIssueCode?: string,
): void {
  issues.push(
    environmentIssue(
      "environment.id.invalid",
      "Environment id must be a valid environment metadata id.",
      "id",
      metadataIssueCode,
    ),
  );
}

function normalizeOptionalEnvironmentDescription(value: unknown): {
  readonly value?: string;
  readonly issues: readonly EnvironmentIssue[];
} {
  if (value === undefined) {
    return { issues: EMPTY_ENVIRONMENT_ISSUES };
  }

  if (typeof value !== "string") {
    return {
      issues: [
        environmentIssue(
          "environment.description.not_string",
          "Environment description must be a string when present.",
          "description",
        ),
      ],
    };
  }

  const normalizedDescription = value.trim();

  if (normalizedDescription.length === 0) {
    return { issues: EMPTY_ENVIRONMENT_ISSUES };
  }

  if (CONTROL_CHARACTER_PATTERN.test(normalizedDescription)) {
    return {
      issues: [
        environmentIssue(
          "environment.description.control_character",
          "Environment description must not contain control characters.",
          "description",
        ),
      ],
    };
  }

  if (normalizedDescription.length > ENVIRONMENT_DESCRIPTION_MAX_LENGTH) {
    return {
      issues: [
        environmentIssue(
          "environment.description.too_long",
          "Environment description must stay within the bounded length.",
          "description",
        ),
      ],
    };
  }

  return {
    value: normalizedDescription,
    issues: EMPTY_ENVIRONMENT_ISSUES,
  };
}

function collectProductionLikeSignal(
  value: unknown,
  source: ProductionLikeEnvironmentSignalSource,
  signals: ProductionLikeEnvironmentSignal[],
): void {
  if (typeof value !== "string") {
    return;
  }

  if (!containsProductionLikeTerm(value)) {
    return;
  }

  signals.push(
    productionLikeSignal(
      source === "id"
        ? "environment.production_like.id"
        : "environment.production_like.name",
      source,
      "Environment metadata contains a production-like advisory signal.",
    ),
  );
}

function containsProductionLikeTerm(value: string): boolean {
  const normalizedValue = value.trim().toLowerCase();

  if (normalizedValue.length === 0) {
    return false;
  }

  const unprefixedValue = normalizedValue.startsWith("environment:")
    ? normalizedValue.slice("environment:".length)
    : normalizedValue;

  if (
    (PRODUCTION_LIKE_TOKENS as readonly string[]).includes(unprefixedValue)
  ) {
    return true;
  }

  return unprefixedValue
    .split(/[-_:\s]+/u)
    .some((token) =>
      (PRODUCTION_LIKE_TOKENS as readonly string[]).includes(token),
    );
}

function productionLikeEnvironmentResult(
  signals: readonly ProductionLikeEnvironmentSignal[],
): ProductionLikeEnvironmentResult {
  const uniqueSignals = uniqueProductionLikeSignals(signals);
  const productionLike = uniqueSignals.length > 0;

  return Object.freeze({
    productionLike,
    signals: productionLike
      ? Object.freeze(uniqueSignals)
      : EMPTY_PRODUCTION_LIKE_SIGNALS,
    message: productionLike
      ? "Production-like environment metadata is advisory safety context only."
      : "No production-like environment metadata signal was detected.",
  });
}

function uniqueProductionLikeSignals(
  signals: readonly ProductionLikeEnvironmentSignal[],
): readonly ProductionLikeEnvironmentSignal[] {
  const seen = new Set<string>();
  const uniqueSignals: ProductionLikeEnvironmentSignal[] = [];

  signals.forEach((signal) => {
    const key = `${signal.code}:${signal.source}`;

    if (seen.has(key)) {
      return;
    }

    seen.add(key);
    uniqueSignals.push(signal);
  });

  return uniqueSignals;
}

function productionLikeSignal(
  code: ProductionLikeEnvironmentSignalCode,
  source: ProductionLikeEnvironmentSignalSource,
  message: string,
): ProductionLikeEnvironmentSignal {
  return Object.freeze({
    code,
    source,
    message,
  });
}

function invalidEnvironmentResult(
  issues: readonly EnvironmentIssue[],
): InvalidEnvironmentMetadataNormalizationResult {
  return Object.freeze({
    valid: false,
    issues: Object.freeze([...issues]),
  });
}

function invalidEnvironmentSourceResult(
  issues: readonly EnvironmentSourceIssue[],
): InvalidEnvironmentSourceNormalizationResult {
  return Object.freeze({
    valid: false,
    issues: Object.freeze([...issues]),
  });
}

function environmentIssue(
  code: EnvironmentIssueCode,
  message: string,
  field?: EnvironmentIssueField,
  metadataIssueCode?: string,
): EnvironmentIssue {
  return Object.freeze({
    code,
    message,
    ...(field === undefined ? {} : { field }),
    ...(metadataIssueCode === undefined ? {} : { metadataIssueCode }),
  });
}

function environmentSourceIssue(
  code: EnvironmentSourceIssueCode,
  message: string,
  field?: EnvironmentSourceIssueField,
  metadataIssueCode?: string,
): EnvironmentSourceIssue {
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

function normalizeBaselineEnvironmentNameValue(
  value: unknown,
): BaselineEnvironmentName | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalizedValue = value.trim().toLowerCase();

  if (
    (BASELINE_ENVIRONMENT_NAMES as readonly string[]).includes(normalizedValue)
  ) {
    return normalizedValue as BaselineEnvironmentName;
  }

  return undefined;
}

function looksJsonLike(value: string): boolean {
  return (
    (value.startsWith("{") && value.endsWith("}")) ||
    (value.startsWith("[") && value.endsWith("]"))
  );
}
