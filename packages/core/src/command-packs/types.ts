import type { CommandSensitivityMetadata } from "../domain/command.ts";
import type {
  EnvironmentMetadata,
  EnvironmentSource,
} from "../domain/environment.ts";
import type { SafetyMetadata } from "../domain/safety.ts";
import type { Tag } from "../domain/tag.ts";
import type { VariableDefinition } from "../domain/variable.ts";
import type { Workspace, WorkspaceAssociation } from "../domain/workspace.ts";

export const COMMANDARY_COMMAND_PACK_KIND = "commandary.command-pack" as const;

export const CURRENT_COMMAND_PACK_CONTRACT_VERSION = 1 as const;

export const SUPPORTED_COMMAND_PACK_CONTRACT_VERSIONS = [
  CURRENT_COMMAND_PACK_CONTRACT_VERSION,
] as const;

export const COMMAND_PACK_SOURCE_KINDS = [
  "built-in",
  "local-file",
  "internal-organization",
  "third-party",
  "unknown",
] as const;

export const KNOWN_COMMAND_PACK_CAPABILITIES = [
  "command-templates",
  "variables",
  "safety-metadata",
  "source-metadata",
  "compatibility-metadata",
  "tags",
  "workspaces",
  "environments",
  "environment-sources",
  "examples",
  "options",
  "non-sensitive-defaults",
  "sensitive-markers",
  "secret-reference-placeholders",
] as const;

export type CommandPackKind = typeof COMMANDARY_COMMAND_PACK_KIND;

export type CommandPackContractVersion = number;

export type CommandPackSourceKind = (typeof COMMAND_PACK_SOURCE_KINDS)[number];

export type KnownCommandPackCapability =
  (typeof KNOWN_COMMAND_PACK_CAPABILITIES)[number];

export type CommandPackCapability = string;

export type CommandPackValidationSeverity = "error" | "warning";

export type CommandPackValidationIssueCode = `command_pack.${string}`;

export interface CommandPackValidationIssue {
  readonly code: CommandPackValidationIssueCode;
  readonly path: string;
  readonly message: string;
  readonly severity: CommandPackValidationSeverity;
}

export interface CommandPackValidationIssueInput {
  readonly code: CommandPackValidationIssueCode;
  readonly path: string;
  readonly message: string;
  readonly severity?: CommandPackValidationSeverity;
}

export interface ValidCommandPackValidationResult {
  readonly valid: true;
  readonly issues: readonly CommandPackValidationIssue[];
}

export interface InvalidCommandPackValidationResult {
  readonly valid: false;
  readonly issues: readonly CommandPackValidationIssue[];
}

export type CommandPackValidationResult =
  | ValidCommandPackValidationResult
  | InvalidCommandPackValidationResult;

export type CommandPackJsonParseIssueCode =
  | "command_pack_json_parse.input.type"
  | "command_pack_json_parse.input.blank"
  | "command_pack_json_parse.json.malformed";

export type CommandPackJsonParseIssueSeverity = "error";

export interface CommandPackJsonParseIssue {
  readonly code: CommandPackJsonParseIssueCode;
  readonly path: string;
  readonly message: string;
  readonly severity: CommandPackJsonParseIssueSeverity;
}

export interface CommandPackJsonParseIssueInput {
  readonly code: CommandPackJsonParseIssueCode;
  readonly path: string;
  readonly message: string;
}

export interface SuccessfulCommandPackJsonParseResult {
  readonly ok: true;
  readonly candidate: unknown;
  readonly validation: CommandPackValidationResult;
  readonly issues: readonly CommandPackJsonParseIssue[];
}

export interface FailedCommandPackJsonParseResult {
  readonly ok: false;
  readonly issues: readonly CommandPackJsonParseIssue[];
}

export type CommandPackJsonParseResult =
  | SuccessfulCommandPackJsonParseResult
  | FailedCommandPackJsonParseResult;

export type CommandPackPlainDataValue =
  | null
  | boolean
  | number
  | string
  | readonly CommandPackPlainDataValue[]
  | { readonly [key: string]: CommandPackPlainDataValue };

export interface CommandPackSourceMetadata {
  readonly kind: CommandPackSourceKind;
  readonly name?: string;
  readonly publisher?: string;
  readonly url?: string;
  readonly repository?: string;
  readonly revision?: string;
  readonly digest?: string;
  readonly signature?: string;
  readonly license?: string;
  readonly maintainer?: string;
  readonly notes?: string;
}

export interface CommandPackCompatibilityMetadata {
  readonly contractVersion: CommandPackContractVersion;
  readonly requiredCapabilities: readonly CommandPackCapability[];
  readonly optionalCapabilities: readonly CommandPackCapability[];
  readonly minCommandaryVersion?: string;
  readonly maxTestedCommandaryVersion?: string;
  readonly platform?: string;
  readonly adapters?: readonly string[];
  readonly notes?: string;
}

export interface CommandPackMetadata {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly family: string;
  readonly description: string;
  readonly source: CommandPackSourceMetadata;
  readonly compatibility: CommandPackCompatibilityMetadata;
}

export interface CommandPackSecretReferencePlaceholder {
  readonly id: string;
  readonly alias?: string;
  readonly label?: string;
  readonly scope?: string;
  readonly guidance?: string;
}

export type CommandPackOptionDefinition = {
  readonly [key: string]: CommandPackPlainDataValue;
};

export type CommandPackExample = {
  readonly [key: string]: CommandPackPlainDataValue;
};

export interface CommandPackCommandEntry {
  readonly id: string;
  readonly title: string;
  readonly commandTemplate: string;
  readonly description: string;
  readonly variables: readonly VariableDefinition[];
  readonly safety: SafetyMetadata;
  readonly options?: readonly CommandPackOptionDefinition[];
  readonly defaults?: { readonly [key: string]: CommandPackPlainDataValue };
  readonly sensitivity?: CommandSensitivityMetadata;
  readonly sensitiveMarkers?: CommandPackPlainDataValue;
  readonly secretReferences?: readonly CommandPackSecretReferencePlaceholder[];
  readonly secretReferencePlaceholders?: readonly CommandPackSecretReferencePlaceholder[];
  readonly tags?: readonly Tag[];
  readonly workspace?: WorkspaceAssociation;
  readonly environment?: EnvironmentMetadata;
  readonly environmentSource?: EnvironmentSource;
  readonly examples?: readonly CommandPackExample[];
  readonly notes?: string;
}

export interface CommandPackEnvelope {
  readonly kind: CommandPackKind;
  readonly contractVersion: CommandPackContractVersion;
  readonly pack: CommandPackMetadata;
  readonly commands: readonly CommandPackCommandEntry[];
  readonly tags?: readonly Tag[];
  readonly workspaces?: readonly Workspace[];
  readonly environments?: readonly EnvironmentMetadata[];
  readonly environmentSources?: readonly EnvironmentSource[];
  readonly examples?: readonly CommandPackExample[];
  readonly safety?: SafetyMetadata;
  readonly security?: CommandPackPlainDataValue;
  readonly license?: string;
  readonly maintainers?: readonly CommandPackPlainDataValue[];
  readonly notes?: string;
}
