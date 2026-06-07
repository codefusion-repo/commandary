import { validateCommandSensitivityMetadata } from "../validation/command.ts";
import {
  validateEnvironmentMetadata,
  validateEnvironmentSource,
} from "../validation/environment.ts";
import type { ValidationIssue } from "../validation/result.ts";
import { validateSafetyMetadata } from "../validation/safety.ts";
import { validateTag } from "../validation/tag.ts";
import {
  fieldPath,
  indexPath,
  isRecord,
  requireArrayField,
  requireNonEmptyStringField,
  validateOptionalStringField,
} from "../validation/utils.ts";
import type { ValidationRecord } from "../validation/utils.ts";
import {
  isValidVariableName,
  validateVariableDefinition,
} from "../validation/variable.ts";
import {
  validateWorkspace,
  validateWorkspaceAssociation,
} from "../validation/workspace.ts";
import { extractCommandTemplatePlaceholders } from "../variables/resolve.ts";
import {
  COMMANDARY_COMMAND_PACK_KIND,
  COMMAND_PACK_SOURCE_KINDS,
  CURRENT_COMMAND_PACK_CONTRACT_VERSION,
  KNOWN_COMMAND_PACK_CAPABILITIES,
  SUPPORTED_COMMAND_PACK_CONTRACT_VERSIONS,
} from "./types.ts";
import type {
  CommandPackValidationIssue,
  CommandPackValidationIssueCode,
  CommandPackValidationIssueInput,
  CommandPackValidationResult,
  CommandPackValidationSeverity,
} from "./types.ts";

interface CommandVariableEntry {
  readonly path: string;
  readonly record: ValidationRecord;
  readonly name?: string;
}

interface CommandVariableAnalysis {
  readonly entries: readonly CommandVariableEntry[];
  readonly definedVariableNames: ReadonlyMap<string, number>;
}

interface ForbiddenFieldMarker {
  readonly normalizedFieldName: string;
  readonly code: CommandPackValidationIssueCode;
  readonly message: string;
}

const EMPTY_COMMAND_PACK_VALIDATION_ISSUES: readonly CommandPackValidationIssue[] =
  Object.freeze([]);

const COMMAND_PACK_VALIDATION_SUCCESS = Object.freeze({
  valid: true,
  issues: EMPTY_COMMAND_PACK_VALIDATION_ISSUES,
} satisfies CommandPackValidationResult);

const KNOWN_CAPABILITY_SET = new Set<string>(KNOWN_COMMAND_PACK_CAPABILITIES);
const SUPPORTED_CONTRACT_VERSION_SET = new Set<number>(
  SUPPORTED_COMMAND_PACK_CONTRACT_VERSIONS,
);

const FORBIDDEN_CAPABILITY_MARKERS = [
  "api",
  "backend",
  "child-process",
  "child_process",
  "clipboard",
  "docs-api",
  "filesystem",
  "marketplace",
  "openapi",
  "plugin",
  "registry",
  "shell-hook",
  "storage-snapshot",
  "sync",
] as const;

const FORBIDDEN_FIELD_MARKERS: readonly ForbiddenFieldMarker[] = [
  {
    normalizedFieldName: "installscript",
    code: "command_pack.forbidden.executable_install_script",
    message: "Command packs must not declare executable install scripts.",
  },
  {
    normalizedFieldName: "installscripts",
    code: "command_pack.forbidden.executable_install_script",
    message: "Command packs must not declare executable install scripts.",
  },
  {
    normalizedFieldName: "scripts",
    code: "command_pack.forbidden.executable_install_script",
    message: "Command packs must not contain executable script declarations.",
  },
  {
    normalizedFieldName: "preinstall",
    code: "command_pack.forbidden.lifecycle_hook",
    message: "Command packs must not declare lifecycle hooks.",
  },
  {
    normalizedFieldName: "postinstall",
    code: "command_pack.forbidden.lifecycle_hook",
    message: "Command packs must not declare lifecycle hooks.",
  },
  {
    normalizedFieldName: "lifecyclehook",
    code: "command_pack.forbidden.lifecycle_hook",
    message: "Command packs must not declare lifecycle hooks.",
  },
  {
    normalizedFieldName: "lifecyclehooks",
    code: "command_pack.forbidden.lifecycle_hook",
    message: "Command packs must not declare lifecycle hooks.",
  },
  {
    normalizedFieldName: "hook",
    code: "command_pack.forbidden.lifecycle_hook",
    message: "Command packs must not declare hooks with hidden behavior.",
  },
  {
    normalizedFieldName: "hooks",
    code: "command_pack.forbidden.lifecycle_hook",
    message: "Command packs must not declare hooks with hidden behavior.",
  },
  {
    normalizedFieldName: "plugin",
    code: "command_pack.forbidden.plugin",
    message: "Command packs must not declare plugin behavior.",
  },
  {
    normalizedFieldName: "plugins",
    code: "command_pack.forbidden.plugin",
    message: "Command packs must not declare plugin behavior.",
  },
  {
    normalizedFieldName: "pluginmodule",
    code: "command_pack.forbidden.plugin",
    message: "Command packs must not declare plugin modules.",
  },
  {
    normalizedFieldName: "plugincode",
    code: "command_pack.forbidden.plugin",
    message: "Command packs must not contain plugin code.",
  },
  {
    normalizedFieldName: "backend",
    code: "command_pack.forbidden.backend",
    message: "Command packs must not declare backend behavior.",
  },
  {
    normalizedFieldName: "backendapi",
    code: "command_pack.forbidden.backend",
    message: "Command packs must not declare backend API behavior.",
  },
  {
    normalizedFieldName: "api",
    code: "command_pack.forbidden.api",
    message: "Command packs must not declare API behavior.",
  },
  {
    normalizedFieldName: "apicontract",
    code: "command_pack.forbidden.api",
    message: "Command packs must not declare API contracts.",
  },
  {
    normalizedFieldName: "apicontracts",
    code: "command_pack.forbidden.api",
    message: "Command packs must not declare API contracts.",
  },
  {
    normalizedFieldName: "sync",
    code: "command_pack.forbidden.sync",
    message: "Command packs must not declare sync behavior.",
  },
  {
    normalizedFieldName: "syncbehavior",
    code: "command_pack.forbidden.sync",
    message: "Command packs must not declare sync behavior.",
  },
  {
    normalizedFieldName: "marketplace",
    code: "command_pack.forbidden.marketplace",
    message: "Command packs must not declare marketplace behavior.",
  },
  {
    normalizedFieldName: "packregistry",
    code: "command_pack.forbidden.marketplace",
    message: "Command packs must not declare registry behavior.",
  },
  {
    normalizedFieldName: "openapi",
    code: "command_pack.forbidden.openapi",
    message: "Command packs must not include OpenAPI contracts.",
  },
  {
    normalizedFieldName: "openapicontract",
    code: "command_pack.forbidden.openapi",
    message: "Command packs must not include OpenAPI contracts.",
  },
  {
    normalizedFieldName: "storagesnapshot",
    code: "command_pack.forbidden.storage_snapshot",
    message: "Command packs must not contain storage snapshot declarations.",
  },
  {
    normalizedFieldName: "storagesnapshots",
    code: "command_pack.forbidden.storage_snapshot",
    message: "Command packs must not contain storage snapshot declarations.",
  },
  {
    normalizedFieldName: "shellhook",
    code: "command_pack.forbidden.shell_hook",
    message: "Command packs must not declare shell hooks.",
  },
  {
    normalizedFieldName: "shellhooks",
    code: "command_pack.forbidden.shell_hook",
    message: "Command packs must not declare shell hooks.",
  },
  {
    normalizedFieldName: "hiddensideeffect",
    code: "command_pack.forbidden.hidden_side_effect",
    message: "Command packs must not declare hidden side effects.",
  },
  {
    normalizedFieldName: "hiddensideeffects",
    code: "command_pack.forbidden.hidden_side_effect",
    message: "Command packs must not declare hidden side effects.",
  },
  {
    normalizedFieldName: "sideeffects",
    code: "command_pack.forbidden.hidden_side_effect",
    message: "Command packs must not declare hidden side effects.",
  },
  {
    normalizedFieldName: "childprocess",
    code: "command_pack.forbidden.shell_hook",
    message: "Command packs must not declare child process behavior.",
  },
  {
    normalizedFieldName: "processenv",
    code: "command_pack.forbidden.hidden_side_effect",
    message: "Command packs must not declare hidden process.env behavior.",
  },
];

const SECRET_REFERENCE_RAW_VALUE_FIELDS = new Set([
  "apikey",
  "encryptedsecret",
  "encryptedvalue",
  "environmentvalue",
  "externalsecretresponse",
  "keychainvalue",
  "password",
  "payload",
  "rawsecretvalue",
  "rawvalue",
  "secretpayload",
  "secretvalue",
  "token",
  "value",
  "vaultpayload",
]);

const SECRET_NAME_PATTERN =
  /(?:api[_-]?key|connection[_-]?string|credential|password|private[_-]?key|secret|token)/iu;

const CREDENTIAL_BEARING_URL_PATTERN =
  /\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^@\s]+@/iu;

const PRIVATE_LOCAL_PATH_PATTERN = /(?:^|\s)(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)/u;

const PRODUCTION_ENDPOINT_PATTERN =
  /\bhttps?:\/\/(?:[a-z0-9-]+\.)*(?:prod|production)[a-z0-9.-]*\.[a-z]{2,}/iu;

const RAW_SECRET_VALUE_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/u,
  /\bghp_[A-Za-z0-9_]{20,}\b/u,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/u,
  /\bsk-[A-Za-z0-9_-]{20,}\b/u,
  /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/u,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/u,
  /\b(?:token|secret|password|api[_-]?key|credential)\s*[:=]\s*["']?[A-Za-z0-9_./+=-]{12,}/iu,
  /\b(?:mongodb(?:\+srv)?|mysql|postgres|postgresql):\/\/[^/\s:@]+:[^@\s]+@/iu,
] as const;

export function validateCommandPack(
  candidate: unknown,
): CommandPackValidationResult {
  const issues: CommandPackValidationIssue[] = [];

  if (!isPlainDataRecord(candidate)) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.envelope.type",
        path: "$",
        message: "Command pack candidate must be a plain data object.",
      }),
    );
    return commandPackValidationResultFromIssues(issues);
  }

  validatePlainDataValue(candidate, "$", issues);
  detectStorageSnapshotShape(candidate, "$", issues);
  detectImportExportBundleShape(candidate, "$", issues);
  detectForbiddenBehaviorMarkers(candidate, "$", issues);
  detectRawSensitiveValues(candidate, "$", issues);

  validateEnvelopeKind(candidate, "$", issues);
  const envelopeContractVersion = validateContractVersion(
    candidate["contractVersion"],
    fieldPath("$", "contractVersion"),
    "command_pack.contractVersion",
    issues,
  );

  const pack = requirePlainDataObjectField(
    candidate,
    "pack",
    "$",
    "command_pack.pack",
    "Command pack metadata",
    issues,
  );
  if (pack !== undefined) {
    validatePackMetadata(
      pack,
      fieldPath("$", "pack"),
      envelopeContractVersion,
      issues,
    );
  }

  validateCommandEntries(candidate, "$", issues);
  validateOptionalEnvelopeMetadata(candidate, "$", issues);

  return commandPackValidationResultFromIssues(issues);
}

function validateEnvelopeKind(
  record: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  if (record["kind"] !== COMMANDARY_COMMAND_PACK_KIND) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.kind.unsupported",
        path: fieldPath(path, "kind"),
        message: "Command pack kind must be commandary.command-pack.",
      }),
    );
  }
}

function validatePackMetadata(
  pack: ValidationRecord,
  path: string,
  envelopeContractVersion: number | undefined,
  issues: CommandPackValidationIssue[],
): void {
  requireNonEmptyStringField(
    pack,
    "id",
    path,
    "command_pack.pack",
    "Command pack id",
    issues,
  );
  requireNonEmptyStringField(
    pack,
    "name",
    path,
    "command_pack.pack",
    "Command pack name",
    issues,
  );
  requireNonEmptyStringField(
    pack,
    "version",
    path,
    "command_pack.pack",
    "Command pack version",
    issues,
  );
  requireNonEmptyStringField(
    pack,
    "family",
    path,
    "command_pack.pack",
    "Command pack family",
    issues,
  );
  requireNonEmptyStringField(
    pack,
    "description",
    path,
    "command_pack.pack",
    "Command pack description",
    issues,
  );

  const source = requirePlainDataObjectField(
    pack,
    "source",
    path,
    "command_pack.pack.source",
    "Command pack source metadata",
    issues,
  );
  if (source !== undefined) {
    validateSourceMetadata(source, fieldPath(path, "source"), issues);
  }

  const compatibility = requirePlainDataObjectField(
    pack,
    "compatibility",
    path,
    "command_pack.pack.compatibility",
    "Command pack compatibility metadata",
    issues,
  );
  if (compatibility !== undefined) {
    validateCompatibilityMetadata(
      compatibility,
      fieldPath(path, "compatibility"),
      envelopeContractVersion,
      issues,
    );
  }
}

function validateSourceMetadata(
  source: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  const kind = requireNonEmptyStringField(
    source,
    "kind",
    path,
    "command_pack.source",
    "Command pack source kind",
    issues,
  );

  if (
    kind !== undefined &&
    !(COMMAND_PACK_SOURCE_KINDS as readonly string[]).includes(kind)
  ) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.source.kind.unsupported",
        path: fieldPath(path, "kind"),
        message:
          "Command pack source kind must be built-in, local-file, internal-organization, third-party, or unknown.",
      }),
    );
  }

  if (kind === "unknown") {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.source.unknown",
        path: fieldPath(path, "kind"),
        message: "Unknown command pack source metadata requires review.",
        severity: "warning",
      }),
    );
  }

  [
    "name",
    "publisher",
    "url",
    "repository",
    "revision",
    "digest",
    "signature",
    "license",
    "maintainer",
    "notes",
  ].forEach((field) => {
    validateOptionalStringField(
      source,
      field,
      path,
      "command_pack.source",
      `Command pack source ${field}`,
      issues,
    );
  });

  if (
    kind !== undefined &&
    kind !== "built-in" &&
    !hasAnyNonBlankStringField(source, [
      "name",
      "publisher",
      "url",
      "repository",
      "revision",
      "digest",
      "signature",
      "maintainer",
    ])
  ) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.source.provenance.sparse",
        path,
        message:
          "Non-built-in command pack source metadata should include reviewable provenance.",
        severity: "warning",
      }),
    );
  }
}

function validateCompatibilityMetadata(
  compatibility: ValidationRecord,
  path: string,
  envelopeContractVersion: number | undefined,
  issues: CommandPackValidationIssue[],
): void {
  const compatibilityContractVersion = validateContractVersion(
    compatibility["contractVersion"],
    fieldPath(path, "contractVersion"),
    "command_pack.compatibility.contractVersion",
    issues,
  );

  if (
    envelopeContractVersion !== undefined &&
    compatibilityContractVersion !== undefined &&
    envelopeContractVersion !== compatibilityContractVersion
  ) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.compatibility.contractVersion.mismatch",
        path: fieldPath(path, "contractVersion"),
        message:
          "Compatibility contract version must match the command pack envelope contract version.",
      }),
    );
  }

  const requiredCapabilities = requireArrayField(
    compatibility,
    "requiredCapabilities",
    path,
    "command_pack.compatibility",
    "Required command pack capabilities",
    issues,
  );
  if (requiredCapabilities !== undefined) {
    validateCapabilities(
      requiredCapabilities,
      fieldPath(path, "requiredCapabilities"),
      "required",
      issues,
    );
  }

  const optionalCapabilities = requireArrayField(
    compatibility,
    "optionalCapabilities",
    path,
    "command_pack.compatibility",
    "Optional command pack capabilities",
    issues,
  );
  if (optionalCapabilities !== undefined) {
    validateCapabilities(
      optionalCapabilities,
      fieldPath(path, "optionalCapabilities"),
      "optional",
      issues,
    );
  }

  validateOptionalStringField(
    compatibility,
    "minCommandaryVersion",
    path,
    "command_pack.compatibility",
    "Minimum Commandary version",
    issues,
  );
  validateOptionalStringField(
    compatibility,
    "maxTestedCommandaryVersion",
    path,
    "command_pack.compatibility",
    "Maximum tested Commandary version",
    issues,
  );
  validateOptionalStringField(
    compatibility,
    "platform",
    path,
    "command_pack.compatibility",
    "Command pack platform",
    issues,
  );
  validateOptionalStringField(
    compatibility,
    "notes",
    path,
    "command_pack.compatibility",
    "Command pack compatibility notes",
    issues,
  );

  if (compatibility["adapters"] !== undefined) {
    validateStringArrayField(
      compatibility,
      "adapters",
      path,
      "command_pack.compatibility.adapters",
      "Command pack adapter compatibility",
      issues,
    );
  }
}

function validateCapabilities(
  capabilities: readonly unknown[],
  path: string,
  capabilityKind: "required" | "optional",
  issues: CommandPackValidationIssue[],
): void {
  capabilities.forEach((capability, index) => {
    const capabilityPath = indexPath(path, index);
    if (typeof capability !== "string") {
      issues.push(
        createCommandPackValidationIssue({
          code: `command_pack.compatibility.${capabilityKind}Capabilities.item.type`,
          path: capabilityPath,
          message: "Command pack capability must be a string.",
        }),
      );
      return;
    }

    const normalizedCapability = capability.trim();
    if (normalizedCapability.length === 0) {
      issues.push(
        createCommandPackValidationIssue({
          code: `command_pack.compatibility.${capabilityKind}Capabilities.item.required`,
          path: capabilityPath,
          message: "Command pack capability must be non-empty.",
        }),
      );
      return;
    }

    if (isForbiddenCapability(normalizedCapability)) {
      issues.push(
        createCommandPackValidationIssue({
          code: "command_pack.compatibility.capability.forbidden",
          path: capabilityPath,
          message:
            "Command pack capabilities must not declare forbidden runtime, adapter, API, sync, plugin, marketplace, or storage behavior.",
        }),
      );
      return;
    }

    if (KNOWN_CAPABILITY_SET.has(normalizedCapability)) {
      return;
    }

    issues.push(
      createCommandPackValidationIssue({
        code:
          capabilityKind === "required"
            ? "command_pack.compatibility.requiredCapabilities.unknown"
            : "command_pack.compatibility.optionalCapabilities.unknown",
        path: capabilityPath,
        message:
          capabilityKind === "required"
            ? "Unknown required command pack capability is not supported."
            : "Unknown optional command pack capability requires review.",
        severity: capabilityKind === "required" ? "error" : "warning",
      }),
    );
  });
}

function validateCommandEntries(
  envelope: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  const commands = requireArrayField(
    envelope,
    "commands",
    path,
    "command_pack",
    "Command pack commands",
    issues,
  );
  if (commands === undefined) {
    return;
  }

  if (commands.length === 0) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.commands.empty",
        path: fieldPath(path, "commands"),
        message: "Command pack commands must include at least one command.",
      }),
    );
  }

  const seenCommandIds = new Map<string, number>();

  commands.forEach((command, index) => {
    const commandPath = indexPath(fieldPath(path, "commands"), index);
    validateCommandEntry(command, commandPath, issues);

    if (!isRecord(command) || typeof command["id"] !== "string") {
      return;
    }

    const commandId = command["id"];
    if (commandId.trim().length === 0) {
      return;
    }

    const firstIndex = seenCommandIds.get(commandId);
    if (firstIndex === undefined) {
      seenCommandIds.set(commandId, index);
      return;
    }

    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.command.id.duplicate",
        path: fieldPath(commandPath, "id"),
        message: `Command ids must be unique within a pack. Duplicate id first appeared at index ${firstIndex}.`,
      }),
    );
  });
}

function validateCommandEntry(
  command: unknown,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  const record = requirePlainDataObject(
    command,
    path,
    "command_pack.command.type",
    "Command pack command entry",
    issues,
  );
  if (record === undefined) {
    return;
  }

  requireNonEmptyStringField(
    record,
    "id",
    path,
    "command_pack.command",
    "Command id",
    issues,
  );
  requireNonEmptyStringField(
    record,
    "title",
    path,
    "command_pack.command",
    "Command title",
    issues,
  );
  const commandTemplate = requireNonEmptyStringField(
    record,
    "commandTemplate",
    path,
    "command_pack.command",
    "Command template",
    issues,
  );
  requireNonEmptyStringField(
    record,
    "description",
    path,
    "command_pack.command",
    "Command description",
    issues,
  );

  const variableAnalysis = validateCommandVariables(record, path, issues);
  const commandSensitiveVariableNames = validateCommandSensitivity(
    record,
    path,
    variableAnalysis.definedVariableNames,
    issues,
  );
  const sensitiveVariableNames = new Set(commandSensitiveVariableNames);
  variableAnalysis.entries.forEach((entry) => {
    if (isSensitiveVariableRecord(entry.record)) {
      const name = entry.name;
      if (name !== undefined) {
        sensitiveVariableNames.add(name);
      }
    }
  });

  validateSensitiveVariableRules(
    variableAnalysis.entries,
    sensitiveVariableNames,
    issues,
  );

  if (commandTemplate !== undefined) {
    validateCommandTemplateVariables(
      commandTemplate,
      path,
      variableAnalysis.definedVariableNames,
      issues,
    );
  }

  validateCommandSafety(record, path, issues);
  validateOptionalCommandMetadata(record, path, issues);
}

function validateCommandVariables(
  command: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): CommandVariableAnalysis {
  const variableEntries: CommandVariableEntry[] = [];
  const definedVariableNames = new Map<string, number>();
  const variables = requireArrayField(
    command,
    "variables",
    path,
    "command_pack.command",
    "Command variables",
    issues,
  );

  if (variables === undefined) {
    return freezeVariableAnalysis(variableEntries, definedVariableNames);
  }

  variables.forEach((variable, index) => {
    const variablePath = indexPath(fieldPath(path, "variables"), index);
    const variableRecord = requirePlainDataObject(
      variable,
      variablePath,
      "command_pack.command.variable.type",
      "Command variable definition",
      issues,
    );
    if (variableRecord === undefined) {
      return;
    }

    appendNestedValidationIssues(
      validateVariableDefinition(variable, variablePath, {
        requireExplicitType: false,
      }).issues,
      "command_pack.command",
      issues,
    );

    const name = readValidVariableName(variableRecord);
    variableEntries.push({
      path: variablePath,
      record: variableRecord,
      ...(name === undefined ? {} : { name }),
    });

    if (name === undefined) {
      return;
    }

    const firstIndex = definedVariableNames.get(name);
    if (firstIndex === undefined) {
      definedVariableNames.set(name, index);
      return;
    }

    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.command.variable.name.duplicate",
        path: fieldPath(variablePath, "name"),
        message: `Variable names must be unique within a command. Duplicate variable first appeared at index ${firstIndex}.`,
      }),
    );
  });

  return freezeVariableAnalysis(variableEntries, definedVariableNames);
}

function validateCommandSensitivity(
  command: ValidationRecord,
  path: string,
  definedVariableNames: ReadonlyMap<string, number>,
  issues: CommandPackValidationIssue[],
): ReadonlySet<string> {
  if (command["sensitivity"] === undefined) {
    return Object.freeze(new Set<string>());
  }

  appendNestedValidationIssues(
    validateCommandSensitivityMetadata(
      command["sensitivity"],
      fieldPath(path, "sensitivity"),
      new Set(definedVariableNames.keys()),
    ).issues,
    "command_pack.command",
    issues,
  );

  const sensitiveVariableNames = new Set<string>();
  const sensitivity = command["sensitivity"];
  if (!isRecord(sensitivity) || !Array.isArray(sensitivity["sensitiveVariableNames"])) {
    return Object.freeze(sensitiveVariableNames);
  }

  sensitivity["sensitiveVariableNames"].forEach((name) => {
    if (typeof name === "string" && isValidVariableName(name)) {
      sensitiveVariableNames.add(name);
    }
  });

  return Object.freeze(sensitiveVariableNames);
}

function validateSensitiveVariableRules(
  variableEntries: readonly CommandVariableEntry[],
  sensitiveVariableNames: ReadonlySet<string>,
  issues: CommandPackValidationIssue[],
): void {
  variableEntries.forEach((entry) => {
    const name = entry.name;
    const sensitive = name !== undefined && sensitiveVariableNames.has(name);

    if (
      sensitive &&
      isRecord(entry.record["defaultValue"]) &&
      entry.record["defaultValue"]["kind"] === "literal"
    ) {
      issues.push(
        createCommandPackValidationIssue({
          code: "command_pack.command.variable.sensitive_default.raw_literal",
          path: fieldPath(entry.path, "defaultValue"),
          message:
            "Sensitive command pack variables must not use raw literal defaults.",
        }),
      );
    }

    if (
      name !== undefined &&
      !sensitive &&
      (SECRET_NAME_PATTERN.test(name) ||
        (typeof entry.record["description"] === "string" &&
          SECRET_NAME_PATTERN.test(entry.record["description"])))
    ) {
      issues.push(
        createCommandPackValidationIssue({
          code: "command_pack.command.variable.sensitive_marker.required",
          path: fieldPath(entry.path, "sensitivity"),
          message:
            "Secret-looking command pack variables must be marked sensitive.",
        }),
      );
    }
  });
}

function validateCommandTemplateVariables(
  commandTemplate: string,
  path: string,
  definedVariableNames: ReadonlyMap<string, number>,
  issues: CommandPackValidationIssue[],
): void {
  const commandTemplatePath = fieldPath(path, "commandTemplate");
  const extraction = extractCommandTemplatePlaceholders(
    commandTemplate,
    commandTemplatePath,
  );
  const referencedVariableNames = new Set<string>();

  extraction.issues.forEach((issue) => {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.command.template.placeholder.invalid",
        path: issue.path,
        message: issue.message,
      }),
    );
  });

  extraction.placeholders.forEach((placeholder) => {
    if (placeholder.kind !== "placeholder") {
      return;
    }

    referencedVariableNames.add(placeholder.variableName);
    if (!definedVariableNames.has(placeholder.variableName)) {
      issues.push(
        createCommandPackValidationIssue({
          code: "command_pack.command.template.variable.undefined",
          path: commandTemplatePath,
          message:
            "Command template references a variable that is not defined by the command.",
        }),
      );
    }
  });

  definedVariableNames.forEach((index, variableName) => {
    if (referencedVariableNames.has(variableName)) {
      return;
    }

    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.command.variable.unused",
        path: fieldPath(indexPath(fieldPath(path, "variables"), index), "name"),
        message:
          "Command pack variable is defined but not referenced by the command template.",
        severity: "warning",
      }),
    );
  });
}

function validateCommandSafety(
  command: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  if (!hasOwnField(command, "safety")) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.command.safety.required",
        path: fieldPath(path, "safety"),
        message: "Command pack command safety metadata is required.",
      }),
    );
    return;
  }

  appendNestedValidationIssues(
    validateSafetyMetadata(command["safety"], fieldPath(path, "safety")).issues,
    "command_pack.command",
    issues,
  );
}

function validateOptionalCommandMetadata(
  command: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  validateOptionalArrayItems(
    command,
    "tags",
    path,
    "Command pack command tags",
    "command_pack.command",
    validateTag,
    issues,
  );

  if (command["workspace"] !== undefined) {
    appendNestedValidationIssues(
      validateWorkspaceAssociation(
        command["workspace"],
        fieldPath(path, "workspace"),
      ).issues,
      "command_pack.command",
      issues,
    );
  }

  if (command["environment"] !== undefined) {
    appendNestedValidationIssues(
      validateEnvironmentMetadata(
        command["environment"],
        fieldPath(path, "environment"),
      ).issues,
      "command_pack.command",
      issues,
    );
  }

  if (command["environmentSource"] !== undefined) {
    appendNestedValidationIssues(
      validateEnvironmentSource(
        command["environmentSource"],
        fieldPath(path, "environmentSource"),
      ).issues,
      "command_pack.command",
      issues,
    );
  }

  validateSecretReferencePlaceholders(
    command,
    "secretReferences",
    path,
    issues,
  );
  validateSecretReferencePlaceholders(
    command,
    "secretReferencePlaceholders",
    path,
    issues,
  );

  if (command["examples"] !== undefined) {
    validatePlainDataArrayField(
      command,
      "examples",
      path,
      "command_pack.command.examples",
      "Command examples",
      issues,
    );
  }
}

function validateSecretReferencePlaceholders(
  command: ValidationRecord,
  field: string,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  if (command[field] === undefined) {
    return;
  }

  const placeholders = requireArrayField(
    command,
    field,
    path,
    "command_pack.command",
    "Secret-reference placeholders",
    issues,
  );
  if (placeholders === undefined) {
    return;
  }

  placeholders.forEach((placeholder, index) => {
    const placeholderPath = indexPath(fieldPath(path, field), index);
    const placeholderRecord = requirePlainDataObject(
      placeholder,
      placeholderPath,
      "command_pack.command.secret_reference.type",
      "Secret-reference placeholder",
      issues,
    );
    if (placeholderRecord === undefined) {
      return;
    }

    requireNonEmptyStringField(
      placeholderRecord,
      "id",
      placeholderPath,
      "command_pack.command.secret_reference",
      "Secret-reference placeholder id",
      issues,
    );

    ["alias", "label", "scope", "guidance"].forEach((optionalField) => {
      validateOptionalStringField(
        placeholderRecord,
        optionalField,
        placeholderPath,
        "command_pack.command.secret_reference",
        `Secret-reference placeholder ${optionalField}`,
        issues,
      );
    });

    Object.keys(placeholderRecord).forEach((placeholderField) => {
      if (
        SECRET_REFERENCE_RAW_VALUE_FIELDS.has(
          normalizeMarkerFieldName(placeholderField),
        )
      ) {
        issues.push(
          createCommandPackValidationIssue({
            code: "command_pack.command.secret_reference.raw_value",
            path: fieldPath(placeholderPath, placeholderField),
            message:
              "Secret-reference placeholders must not contain raw, encrypted, vault, keychain, environment, or external secret payload values.",
          }),
        );
      }
    });
  });
}

function validateOptionalEnvelopeMetadata(
  envelope: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  validateOptionalArrayItems(
    envelope,
    "tags",
    path,
    "Command pack tags",
    "command_pack",
    validateTag,
    issues,
  );
  validateOptionalArrayItems(
    envelope,
    "workspaces",
    path,
    "Command pack workspaces",
    "command_pack",
    validateWorkspace,
    issues,
  );
  validateOptionalArrayItems(
    envelope,
    "environments",
    path,
    "Command pack environments",
    "command_pack",
    validateEnvironmentMetadata,
    issues,
  );
  validateOptionalArrayItems(
    envelope,
    "environmentSources",
    path,
    "Command pack environment sources",
    "command_pack",
    validateEnvironmentSource,
    issues,
  );

  if (envelope["examples"] !== undefined) {
    validatePlainDataArrayField(
      envelope,
      "examples",
      path,
      "command_pack.examples",
      "Command pack examples",
      issues,
    );
  }

  if (envelope["safety"] !== undefined) {
    appendNestedValidationIssues(
      validateSafetyMetadata(envelope["safety"], fieldPath(path, "safety"))
        .issues,
      "command_pack",
      issues,
    );
  }

  validateOptionalStringField(
    envelope,
    "license",
    path,
    "command_pack",
    "Command pack license",
    issues,
  );
  validateOptionalStringField(
    envelope,
    "notes",
    path,
    "command_pack",
    "Command pack notes",
    issues,
  );
}

function validateContractVersion(
  value: unknown,
  path: string,
  codePrefix: string,
  issues: CommandPackValidationIssue[],
): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    issues.push(
      createCommandPackValidationIssue({
        code: toCommandPackIssueCode(`${codePrefix}.type`),
        path,
        message:
          "Command pack contract version must be a supported positive integer.",
      }),
    );
    return undefined;
  }

  if (!SUPPORTED_CONTRACT_VERSION_SET.has(value)) {
    issues.push(
      createCommandPackValidationIssue({
        code: toCommandPackIssueCode(`${codePrefix}.unsupported`),
        path,
        message:
          "Command pack contract version is not supported by this shared core validator.",
      }),
    );
  }

  return value;
}

function validateOptionalArrayItems(
  record: ValidationRecord,
  field: string,
  path: string,
  label: string,
  codePrefix: string,
  validator: (item: unknown, path: string) => { readonly issues: readonly ValidationIssue[] },
  issues: CommandPackValidationIssue[],
): void {
  if (record[field] === undefined) {
    return;
  }

  const items = requireArrayField(record, field, path, codePrefix, label, issues);
  if (items === undefined) {
    return;
  }

  items.forEach((item, index) => {
    appendNestedValidationIssues(
      validator(item, indexPath(fieldPath(path, field), index)).issues,
      codePrefix,
      issues,
    );
  });
}

function validatePlainDataArrayField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: CommandPackValidationIssue[],
): void {
  const value = record[field];
  if (!Array.isArray(value)) {
    issues.push(
      createCommandPackValidationIssue({
        code: toCommandPackIssueCode(`${codePrefix}.type`),
        path: fieldPath(path, field),
        message: `${label} must be an array when present.`,
      }),
    );
    return;
  }

  value.forEach((item, index) => {
    const itemPath = indexPath(fieldPath(path, field), index);
    if (!isPlainDataRecord(item)) {
      issues.push(
        createCommandPackValidationIssue({
          code: toCommandPackIssueCode(`${codePrefix}.item.type`),
          path: itemPath,
          message: `${label} entries must be plain data objects.`,
        }),
      );
    }
  });
}

function validateStringArrayField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: CommandPackValidationIssue[],
): void {
  const values = requireArrayField(record, field, path, codePrefix, label, issues);
  if (values === undefined) {
    return;
  }

  values.forEach((value, index) => {
    if (typeof value !== "string" || value.trim().length === 0) {
      issues.push(
        createCommandPackValidationIssue({
          code: toCommandPackIssueCode(`${codePrefix}.item.type`),
          path: indexPath(fieldPath(path, field), index),
          message: `${label} entries must be non-empty strings.`,
        }),
      );
    }
  });
}

function appendNestedValidationIssues(
  nestedIssues: readonly ValidationIssue[],
  codePrefix: string,
  issues: CommandPackValidationIssue[],
): void {
  nestedIssues.forEach((issue) => {
    issues.push(
      createCommandPackValidationIssue({
        code: toCommandPackIssueCode(`${codePrefix}.${issue.code}`),
        path: issue.path,
        message: issue.message,
        severity: issue.severity,
      }),
    );
  });
}

function detectStorageSnapshotShape(
  record: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  if (
    record["kind"] === "command-library-storage-snapshot" ||
    (hasOwnField(record, "storageVersion") &&
      hasOwnField(record, "library") &&
      hasOwnField(record, "sensitiveDataPolicy"))
  ) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.envelope.storage_snapshot.forbidden",
        path,
        message:
          "Command library storage snapshots are not command pack artifacts.",
      }),
    );
  }
}

function detectImportExportBundleShape(
  record: ValidationRecord,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  if (
    record["kind"] === "commandary-import-export-bundle" ||
    record["kind"] === "import-export-bundle" ||
    (hasOwnField(record, "bundleVersion") &&
      hasOwnField(record, "data") &&
      hasOwnField(record, "sensitivityPolicy") &&
      hasOwnField(record, "storageBoundary"))
  ) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.envelope.import_export_bundle.forbidden",
        path,
        message:
          "Commandary import/export bundles are not command pack artifacts.",
      }),
    );
  }
}

function detectForbiddenBehaviorMarkers(
  value: unknown,
  path: string,
  issues: CommandPackValidationIssue[],
  seen: WeakSet<object> = new WeakSet<object>(),
): void {
  if (value === null || typeof value !== "object") {
    return;
  }

  if (seen.has(value)) {
    return;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      detectForbiddenBehaviorMarkers(item, indexPath(path, index), issues, seen);
    });
    return;
  }

  if (!isPlainDataRecord(value)) {
    return;
  }

  Object.entries(value).forEach(([field, fieldValue]) => {
    const marker = findForbiddenFieldMarker(field);
    const fieldValuePath = fieldPath(path, field);
    if (marker !== undefined) {
      issues.push(
        createCommandPackValidationIssue({
          code: marker.code,
          path: fieldValuePath,
          message: marker.message,
        }),
      );
    }

    detectForbiddenBehaviorMarkers(fieldValue, fieldValuePath, issues, seen);
  });
}

function detectRawSensitiveValues(
  value: unknown,
  path: string,
  issues: CommandPackValidationIssue[],
  seen: WeakSet<object> = new WeakSet<object>(),
): void {
  if (typeof value === "string") {
    validateSensitiveStringValue(value, path, issues);
    return;
  }

  if (value === null || typeof value !== "object") {
    return;
  }

  if (seen.has(value)) {
    return;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      detectRawSensitiveValues(item, indexPath(path, index), issues, seen);
    });
    return;
  }

  if (!isPlainDataRecord(value)) {
    return;
  }

  Object.entries(value).forEach(([field, fieldValue]) => {
    detectRawSensitiveValues(fieldValue, fieldPath(path, field), issues, seen);
  });
}

function validateSensitiveStringValue(
  value: string,
  path: string,
  issues: CommandPackValidationIssue[],
): void {
  const examplePath = isExamplePath(path);

  if (CREDENTIAL_BEARING_URL_PATTERN.test(value)) {
    issues.push(
      createCommandPackValidationIssue({
        code: examplePath
          ? "command_pack.example.credential_url"
          : "command_pack.secret.credential_url",
        path,
        message:
          "Command pack data must not contain credential-bearing URLs.",
        severity: examplePath ? "warning" : "error",
      }),
    );
    return;
  }

  if (RAW_SECRET_VALUE_PATTERNS.some((pattern) => pattern.test(value))) {
    issues.push(
      createCommandPackValidationIssue({
        code: examplePath
          ? "command_pack.example.raw_secret"
          : "command_pack.secret.raw_value",
        path,
        message:
          "Command pack data appears to contain an obvious raw secret or sensitive value.",
        severity: examplePath ? "warning" : "error",
      }),
    );
  }

  if (examplePath && PRIVATE_LOCAL_PATH_PATTERN.test(value)) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.example.private_path",
        path,
        message: "Command pack examples should avoid private local paths.",
        severity: "warning",
      }),
    );
  }

  if (examplePath && PRODUCTION_ENDPOINT_PATTERN.test(value)) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.example.production_endpoint",
        path,
        message:
          "Command pack examples with production-like endpoints require extra review.",
        severity: "warning",
      }),
    );
  }
}

function validatePlainDataValue(
  value: unknown,
  path: string,
  issues: CommandPackValidationIssue[],
  seen: WeakSet<object> = new WeakSet<object>(),
): void {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      issues.push(
        createCommandPackValidationIssue({
          code: "command_pack.data.number.invalid",
          path,
          message: "Command pack numeric data must be finite.",
        }),
      );
    }
    return;
  }

  if (typeof value !== "object") {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.data.value.unsupported",
        path,
        message:
          "Command pack data must contain only JSON-compatible plain data values.",
      }),
    );
    return;
  }

  if (seen.has(value)) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.data.cycle",
        path,
        message: "Command pack data must not contain object cycles.",
      }),
    );
    return;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      validatePlainDataValue(item, indexPath(path, index), issues, seen);
    });
    return;
  }

  if (!isPlainDataRecord(value)) {
    issues.push(
      createCommandPackValidationIssue({
        code: "command_pack.data.object.non_plain",
        path,
        message: "Command pack object data must be plain data objects.",
      }),
    );
    return;
  }

  Object.entries(value).forEach(([field, fieldValue]) => {
    validatePlainDataValue(fieldValue, fieldPath(path, field), issues, seen);
  });
}

function createCommandPackValidationIssue(
  input: CommandPackValidationIssueInput,
): CommandPackValidationIssue {
  return Object.freeze({
    code: input.code,
    path: input.path,
    message: input.message,
    severity: input.severity ?? "error",
  });
}

function toCommandPackIssueCode(value: string): CommandPackValidationIssueCode {
  return value as CommandPackValidationIssueCode;
}

function commandPackValidationResultFromIssues(
  issues: readonly CommandPackValidationIssueInput[],
): CommandPackValidationResult {
  if (issues.length === 0) {
    return COMMAND_PACK_VALIDATION_SUCCESS;
  }

  const frozenIssues = Object.freeze(
    issues.map((issue) => createCommandPackValidationIssue(issue)),
  );
  const valid = !frozenIssues.some((issue) => issue.severity === "error");

  return Object.freeze({
    valid,
    issues: frozenIssues,
  }) as CommandPackValidationResult;
}

function freezeVariableAnalysis(
  entries: readonly CommandVariableEntry[],
  definedVariableNames: ReadonlyMap<string, number>,
): CommandVariableAnalysis {
  return Object.freeze({
    entries: Object.freeze([...entries]),
    definedVariableNames: new Map(definedVariableNames),
  });
}

function requirePlainDataObjectField(
  record: ValidationRecord,
  field: string,
  path: string,
  codePrefix: string,
  label: string,
  issues: CommandPackValidationIssue[],
): ValidationRecord | undefined {
  if (!hasOwnField(record, field)) {
    issues.push(
      createCommandPackValidationIssue({
        code: toCommandPackIssueCode(`${codePrefix}.required`),
        path: fieldPath(path, field),
        message: `${label} is required.`,
      }),
    );
    return undefined;
  }

  return requirePlainDataObject(
    record[field],
    fieldPath(path, field),
    toCommandPackIssueCode(`${codePrefix}.type`),
    label,
    issues,
  );
}

function requirePlainDataObject(
  value: unknown,
  path: string,
  code: CommandPackValidationIssueCode,
  label: string,
  issues: CommandPackValidationIssue[],
): ValidationRecord | undefined {
  if (isPlainDataRecord(value)) {
    return value;
  }

  issues.push(
    createCommandPackValidationIssue({
      code,
      path,
      message: `${label} must be a plain data object.`,
    }),
  );
  return undefined;
}

function isPlainDataRecord(value: unknown): value is ValidationRecord {
  if (!isRecord(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOwnField(
  record: ValidationRecord,
  field: string,
): boolean {
  return Object.prototype.hasOwnProperty.call(record, field);
}

function hasAnyNonBlankStringField(
  record: ValidationRecord,
  fields: readonly string[],
): boolean {
  return fields.some((field) => {
    const value = record[field];
    return typeof value === "string" && value.trim().length > 0;
  });
}

function readValidVariableName(
  variable: ValidationRecord,
): string | undefined {
  const name = variable["name"];
  if (typeof name !== "string" || !isValidVariableName(name)) {
    return undefined;
  }

  return name;
}

function isSensitiveVariableRecord(variable: ValidationRecord): boolean {
  const sensitivity = variable["sensitivity"];
  return isRecord(sensitivity) && sensitivity["kind"] === "sensitive";
}

function isForbiddenCapability(capability: string): boolean {
  const normalizedCapability = normalizeCapability(capability);
  return FORBIDDEN_CAPABILITY_MARKERS.some((marker) =>
    normalizedCapability.includes(normalizeCapability(marker)),
  );
}

function normalizeCapability(capability: string): string {
  return capability.trim().toLowerCase().replace(/[_\s]+/gu, "-");
}

function findForbiddenFieldMarker(
  field: string,
): ForbiddenFieldMarker | undefined {
  const normalizedFieldName = normalizeMarkerFieldName(field);

  return FORBIDDEN_FIELD_MARKERS.find(
    (marker) => marker.normalizedFieldName === normalizedFieldName,
  );
}

function normalizeMarkerFieldName(field: string): string {
  return field.toLowerCase().replace(/[^a-z0-9]/gu, "");
}

function isExamplePath(path: string): boolean {
  return path.includes(".examples") || path.includes(".example");
}
