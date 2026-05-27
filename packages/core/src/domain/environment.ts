export type BaselineEnvironmentName =
  | "local"
  | "development"
  | "staging"
  | "production"
  | "test";

export interface BaselineEnvironmentMetadata {
  readonly kind: "baseline";
  readonly name: BaselineEnvironmentName;
  readonly description?: string;
}

export interface CustomEnvironmentMetadata {
  readonly kind: "custom";
  readonly name: string;
  readonly description?: string;
}

export type EnvironmentMetadata =
  | BaselineEnvironmentMetadata
  | CustomEnvironmentMetadata;

export type EnvironmentSourceKind =
  | "unspecified"
  | "user-provided"
  | "local-environment"
  | "environment-file"
  | "custom";

export interface EnvironmentSource {
  readonly kind: EnvironmentSourceKind;
  readonly label?: string;
  readonly description?: string;
}

export interface EnvironmentMetadataOptions {
  readonly description?: string;
}

export interface EnvironmentSourceInput {
  readonly kind: EnvironmentSourceKind;
  readonly label?: string;
  readonly description?: string;
}

export function defineBaselineEnvironment(
  name: BaselineEnvironmentName,
  options: EnvironmentMetadataOptions = {},
): BaselineEnvironmentMetadata {
  return {
    kind: "baseline",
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
    kind: input.kind,
    ...(input.label === undefined ? {} : { label: input.label }),
    ...(input.description === undefined ? {} : { description: input.description }),
  };
}
