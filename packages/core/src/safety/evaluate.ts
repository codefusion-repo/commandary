import type { CommandRecord } from "../domain/command.ts";
import type { EnvironmentMetadata, EnvironmentSource } from "../domain/environment.ts";
import type { CommandActionIntent } from "../domain/intent.ts";
import type { SafetyDecisionState, SafetyRiskLevel } from "../domain/safety.ts";
import type { VariableDefinition, VariableName } from "../domain/variable.ts";
import { validateCommandRecord } from "../validation/command.ts";
import { validateCommandActionIntent } from "../validation/intent.ts";
import type { ValidationIssue, ValidationResult } from "../validation/result.ts";

export type SafetyEvaluationTarget = "copy" | "run" | "unknown";

export type SafetyRiskSignalCategory =
  | "destructive-file-operation"
  | "privilege-escalation"
  | "network-or-remote"
  | "package-mutation"
  | "database-mutation"
  | "production-context"
  | "disabled-safeguard"
  | "shell-control"
  | "redirection"
  | "sensitive-variable"
  | "existing-safety-metadata"
  | "run-context";

export type SafetyEvidenceKind =
  | "command-template-token"
  | "command-template-operator"
  | "environment-metadata"
  | "environment-source-metadata"
  | "variable-metadata"
  | "safety-metadata"
  | "intent-metadata"
  | "validation-issue";

export interface SafetyEvidence {
  readonly kind: SafetyEvidenceKind;
  readonly fieldPath: string;
  readonly value?: string;
  readonly variableName?: VariableName;
  readonly validationIssueCode?: string;
}

export interface SafetyRiskSignal {
  readonly code: string;
  readonly category: SafetyRiskSignalCategory;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly evidence: readonly SafetyEvidence[];
}

export interface SafetyEvaluationWarning {
  readonly code: string;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly signalCode?: string;
  readonly evidence: readonly SafetyEvidence[];
}

export interface SafetyConfirmationRequirement {
  readonly code: string;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly signalCodes: readonly string[];
  readonly evidence: readonly SafetyEvidence[];
}

export interface SafetyBlockedReason {
  readonly code: string;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly validationIssues: readonly ValidationIssue[];
  readonly evidence: readonly SafetyEvidence[];
}

export interface SafetyEvaluationValidationSummary {
  readonly command: ValidationResult;
  readonly intent: ValidationResult;
}

export interface SafetyEvaluationResult {
  readonly target: SafetyEvaluationTarget;
  readonly riskLevel: SafetyRiskLevel;
  readonly decision: SafetyDecisionState;
  readonly warnings: readonly SafetyEvaluationWarning[];
  readonly requiredConfirmations: readonly SafetyConfirmationRequirement[];
  readonly blockedReasons: readonly SafetyBlockedReason[];
  readonly signals: readonly SafetyRiskSignal[];
  readonly validation: SafetyEvaluationValidationSummary;
}

export interface CommandSafetyEvaluationInput {
  readonly command: CommandRecord;
  readonly intent: CommandActionIntent;
}

interface SafetySignalInput {
  readonly code: string;
  readonly category: SafetyRiskSignalCategory;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly evidence: readonly SafetyEvidence[];
}

interface SafetyWarningInput {
  readonly code: string;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly signalCode?: string;
  readonly evidence: readonly SafetyEvidence[];
}

interface SafetyConfirmationInput {
  readonly code: string;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly signalCodes: readonly string[];
  readonly evidence: readonly SafetyEvidence[];
}

interface SafetyBlockedReasonInput {
  readonly code: string;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
  readonly validationIssues?: readonly ValidationIssue[];
  readonly evidence: readonly SafetyEvidence[];
}

const RISK_LEVEL_ORDER: Readonly<Record<SafetyRiskLevel, number>> = {
  unclassified: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

const TOKEN_DELIMITERS = [
  "\n",
  "\r",
  "\t",
  " ",
  "(",
  ")",
  "[",
  "]",
  "{",
  "}",
  '"',
  "'",
  "`",
  ",",
  ":",
  "/",
  "\\",
  "|",
  "&",
  ";",
  ">",
  "<",
] as const;

const PACKAGE_MANAGER_TOKENS = [
  "npm",
  "pnpm",
  "yarn",
  "bun",
  "pip",
  "pip3",
  "uv",
  "cargo",
  "brew",
  "apt",
  "apt-get",
  "dnf",
  "yum",
  "composer",
  "gem",
  "go",
] as const;

const PACKAGE_MUTATION_TOKENS = [
  "add",
  "ci",
  "delete",
  "get",
  "i",
  "install",
  "link",
  "prune",
  "remove",
  "rm",
  "uninstall",
  "update",
  "upgrade",
] as const;

const DATABASE_CONTEXT_TOKENS = [
  "alembic",
  "database",
  "db",
  "drizzle",
  "knex",
  "mongosh",
  "mysql",
  "prisma",
  "psql",
  "rails",
  "sequelize",
  "sqlite3",
  "typeorm",
] as const;

const DATABASE_MUTATION_TOKENS = [
  "delete",
  "drop",
  "migrate",
  "migration",
  "reset",
  "rollback",
  "truncate",
] as const;

/**
 * Evaluates command safety from declared product data only.
 *
 * This is an advisory classifier, not a shell parser and not a sandbox.
 */
export function evaluateCommandSafety(
  input: CommandSafetyEvaluationInput,
): SafetyEvaluationResult {
  const commandValidation = validateCommandRecord(input.command);
  const intentValidation = validateCommandActionIntent(input.intent);
  const target = resolveEvaluationTarget(input.intent);
  const validation = freezeValidationSummary(commandValidation, intentValidation);

  if (!commandValidation.valid || !intentValidation.valid) {
    return createBlockedSafetyEvaluation({
      target,
      validation,
      blockedReasons: createValidationBlockedReasons(
        commandValidation,
        intentValidation,
      ),
    });
  }

  if (input.command.id !== input.intent.commandId) {
    return createBlockedSafetyEvaluation({
      target,
      validation,
      blockedReasons: [
        {
          code: "safety.blocked.intent-command-mismatch",
          message:
            "Safety evaluation requires intent command id to match the evaluated command.",
          riskLevel: "critical",
          evidence: [
            createEvidence({
              kind: "intent-metadata",
              fieldPath: "$.intent.commandId",
            }),
          ],
        },
      ],
    });
  }

  if (input.command.safety.classification.decision === "blocked") {
    return createBlockedSafetyEvaluation({
      target,
      validation,
      blockedReasons: [
        {
          code: "safety.blocked.existing-safety-metadata",
          message: "Existing safety metadata blocks this command.",
          riskLevel: riskAtLeast(
            input.command.safety.classification.riskLevel,
            "high",
          ),
          evidence: [
            createEvidence({
              kind: "safety-metadata",
              fieldPath: "$.command.safety.classification.decision",
              value: "blocked",
            }),
          ],
        },
      ],
    });
  }

  const signals = detectSafetySignals(input.command, input.intent, target);
  const warnings = createWarnings(signals);
  const confirmations = createConfirmations(input.intent, target, signals);
  const riskLevel = resolveRiskLevel(signals, confirmations);
  const decision =
    confirmations.length === 0 ? "allowed" : "requires-confirmation";

  return freezeSafetyEvaluationResult({
    target,
    riskLevel,
    decision,
    warnings,
    requiredConfirmations: confirmations,
    blockedReasons: freezeBlockedReasons([]),
    signals,
    validation,
  });
}

function detectSafetySignals(
  command: CommandRecord,
  intent: CommandActionIntent,
  target: SafetyEvaluationTarget,
): readonly SafetyRiskSignal[] {
  const commandTemplate = command.commandTemplate;
  const lowercaseTemplate = commandTemplate.toLowerCase();
  const tokens = tokenizeText(commandTemplate);
  const signals: SafetySignalInput[] = [];

  collectDestructiveFileSignals(signals, tokens);
  collectPrivilegeEscalationSignals(signals, tokens);
  collectNetworkSignals(signals, tokens);
  collectPackageMutationSignals(signals, tokens);
  collectDatabaseSignals(signals, tokens);
  collectProductionSignals(signals, command, commandTemplate);
  collectDisabledSafeguardSignals(signals, tokens);
  collectShellControlSignals(signals, lowercaseTemplate);
  collectRedirectionSignals(signals, lowercaseTemplate);
  collectSensitiveVariableSignals(signals, command);
  collectExistingSafetyMetadataSignals(signals, command);
  collectRunContextSignals(signals, intent, target);

  return freezeSignals(signals);
}

function collectDestructiveFileSignals(
  signals: SafetySignalInput[],
  tokens: readonly string[],
): void {
  const destructiveTokens = matchingTokens(tokens, ["rm", "rmdir", "del"]);
  const recursiveForceTokens =
    destructiveTokens.length === 0 ? [] : matchingTokens(tokens, ["-rf", "-fr"]);
  const deleteTokens = matchingTokens(tokens, ["-delete"]);

  if (
    destructiveTokens.length === 0 &&
    recursiveForceTokens.length === 0 &&
    deleteTokens.length === 0
  ) {
    return;
  }

  signals.push({
    code: "safety.signal.destructive-file-operation",
    category: "destructive-file-operation",
    message:
      "Command template contains an obvious destructive file operation token.",
    riskLevel: "high",
    evidence: [
      ...tokenEvidence(destructiveTokens, "$.command.commandTemplate"),
      ...tokenEvidence(recursiveForceTokens, "$.command.commandTemplate"),
      ...tokenEvidence(deleteTokens, "$.command.commandTemplate"),
    ],
  });
}

function collectPrivilegeEscalationSignals(
  signals: SafetySignalInput[],
  tokens: readonly string[],
): void {
  const matchedTokens = matchingTokens(tokens, [
    "administrator",
    "doas",
    "elevated",
    "runas",
    "su",
    "sudo",
  ]);

  if (matchedTokens.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.privilege-escalation",
    category: "privilege-escalation",
    message: "Command template contains an obvious elevated execution token.",
    riskLevel: "high",
    evidence: tokenEvidence(matchedTokens, "$.command.commandTemplate"),
  });
}

function collectNetworkSignals(
  signals: SafetySignalInput[],
  tokens: readonly string[],
): void {
  const matchedTokens = matchingTokens(tokens, [
    "curl",
    "ftp",
    "nc",
    "ncat",
    "rsync",
    "scp",
    "sftp",
    "ssh",
    "wget",
  ]);

  if (matchedTokens.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.network-or-remote",
    category: "network-or-remote",
    message:
      "Command template contains an obvious network transfer or remote execution token.",
    riskLevel: "medium",
    evidence: tokenEvidence(matchedTokens, "$.command.commandTemplate"),
  });
}

function collectPackageMutationSignals(
  signals: SafetySignalInput[],
  tokens: readonly string[],
): void {
  const packageManagers = matchingTokens(tokens, PACKAGE_MANAGER_TOKENS);
  const mutationTokens = matchingTokens(tokens, PACKAGE_MUTATION_TOKENS);

  if (packageManagers.length === 0 || mutationTokens.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.package-mutation",
    category: "package-mutation",
    message:
      "Command template contains an obvious package or dependency mutation token.",
    riskLevel: "medium",
    evidence: [
      ...tokenEvidence(packageManagers, "$.command.commandTemplate"),
      ...tokenEvidence(mutationTokens, "$.command.commandTemplate"),
    ],
  });
}

function collectDatabaseSignals(
  signals: SafetySignalInput[],
  tokens: readonly string[],
): void {
  const databaseContexts = matchingTokens(tokens, DATABASE_CONTEXT_TOKENS);
  const mutationTokens = matchingTokens(tokens, DATABASE_MUTATION_TOKENS);

  if (databaseContexts.length === 0 || mutationTokens.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.database-mutation",
    category: "database-mutation",
    message:
      "Command template contains an obvious database migration or destructive database token.",
    riskLevel: "high",
    evidence: [
      ...tokenEvidence(databaseContexts, "$.command.commandTemplate"),
      ...tokenEvidence(mutationTokens, "$.command.commandTemplate"),
    ],
  });
}

function collectProductionSignals(
  signals: SafetySignalInput[],
  command: CommandRecord,
  commandTemplate: string,
): void {
  const evidence: SafetyEvidence[] = [];

  evidence.push(...productionEnvironmentEvidence(command.environment));
  evidence.push(...productionEnvironmentSourceEvidence(command.environmentSource));

  if (containsProductionLikeTerm(commandTemplate)) {
    evidence.push(
      createEvidence({
        kind: "command-template-token",
        fieldPath: "$.command.commandTemplate",
        value: "production-like-token",
      }),
    );
  }

  if (evidence.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.production-context",
    category: "production-context",
    message: "Command data contains declared production-like context.",
    riskLevel: "high",
    evidence,
  });
}

function collectDisabledSafeguardSignals(
  signals: SafetySignalInput[],
  tokens: readonly string[],
): void {
  const matchedTokens = matchingTokens(tokens, [
    "--allow-unsafe",
    "--assume-yes",
    "--force",
    "--no-verify",
    "--unsafe",
    "--yes",
    "-y",
  ]);

  if (matchedTokens.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.disabled-safeguard",
    category: "disabled-safeguard",
    message: "Command template contains an obvious disabled safeguard flag.",
    riskLevel: "medium",
    evidence: tokenEvidence(matchedTokens, "$.command.commandTemplate"),
  });
}

function collectShellControlSignals(
  signals: SafetySignalInput[],
  lowercaseTemplate: string,
): void {
  const operators = [
    "&&",
    "||",
    "$(",
    "`",
    ";",
    "|",
  ] as const;
  const matchedOperators = operators.filter((operator) =>
    lowercaseTemplate.includes(operator),
  );

  if (matchedOperators.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.shell-control",
    category: "shell-control",
    message:
      "Command template contains an obvious shell control or command substitution marker.",
    riskLevel: "medium",
    evidence: operatorEvidence(matchedOperators, "$.command.commandTemplate"),
  });
}

function collectRedirectionSignals(
  signals: SafetySignalInput[],
  lowercaseTemplate: string,
): void {
  const operators = [">>", ">", "<"] as const;
  const matchedOperators = operators.filter((operator) =>
    lowercaseTemplate.includes(operator),
  );

  if (matchedOperators.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.redirection",
    category: "redirection",
    message: "Command template contains an obvious shell redirection marker.",
    riskLevel: "medium",
    evidence: operatorEvidence(matchedOperators, "$.command.commandTemplate"),
  });
}

function collectSensitiveVariableSignals(
  signals: SafetySignalInput[],
  command: CommandRecord,
): void {
  const sensitiveVariableNames = collectSensitiveVariableNames(command);

  if (sensitiveVariableNames.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.sensitive-variable",
    category: "sensitive-variable",
    message: "Command data declares sensitive variable metadata.",
    riskLevel: "medium",
    evidence: sensitiveVariableNames.map((variableName) =>
      createEvidence({
        kind: "variable-metadata",
        fieldPath: "$.command.variables",
        variableName,
      }),
    ),
  });
}

function collectExistingSafetyMetadataSignals(
  signals: SafetySignalInput[],
  command: CommandRecord,
): void {
  const classification = command.safety.classification;

  if (classification.decision === "requires-confirmation") {
    signals.push({
      code: "safety.signal.existing-safety-metadata-confirmation",
      category: "existing-safety-metadata",
      message: "Existing safety metadata requires confirmation.",
      riskLevel: riskAtLeast(classification.riskLevel, "medium"),
      evidence: [
        createEvidence({
          kind: "safety-metadata",
          fieldPath: "$.command.safety.classification.decision",
          value: "requires-confirmation",
        }),
      ],
    });
  }

  if (
    classification.decision !== "blocked" &&
    riskAtLeast(classification.riskLevel, "medium") === classification.riskLevel
  ) {
    signals.push({
      code: "safety.signal.existing-safety-metadata-risk",
      category: "existing-safety-metadata",
      message: "Existing safety metadata declares elevated risk.",
      riskLevel: riskAtLeast(classification.riskLevel, "medium"),
      evidence: [
        createEvidence({
          kind: "safety-metadata",
          fieldPath: "$.command.safety.classification.riskLevel",
          value: classification.riskLevel,
        }),
      ],
    });
  }

  if (classification.warnings.length > 0) {
    signals.push({
      code: "safety.signal.existing-safety-metadata-warning",
      category: "existing-safety-metadata",
      message: "Existing safety metadata includes warning entries.",
      riskLevel: resolveHighestRiskLevel(
        classification.warnings.map((warning) => warning.riskLevel),
        "medium",
      ),
      evidence: classification.warnings.map((warning) =>
        createEvidence({
          kind: "safety-metadata",
          fieldPath: "$.command.safety.classification.warnings",
          value: warning.code,
        }),
      ),
    });
  }
}

function collectRunContextSignals(
  signals: SafetySignalInput[],
  intent: CommandActionIntent,
  target: SafetyEvaluationTarget,
): void {
  if (target !== "run" || intent.kind !== "run") {
    return;
  }

  const evidence: SafetyEvidence[] = [];
  const shell = intent.executionContext?.shell;
  const workingDirectory = intent.executionContext?.workingDirectory;

  if (shell === undefined || shell.trim().length === 0) {
    evidence.push(
      createEvidence({
        kind: "intent-metadata",
        fieldPath: "$.intent.executionContext.shell",
      }),
    );
  }

  if (workingDirectory === undefined || workingDirectory.trim().length === 0) {
    evidence.push(
      createEvidence({
        kind: "intent-metadata",
        fieldPath: "$.intent.executionContext.workingDirectory",
      }),
    );
  }

  if (evidence.length === 0) {
    return;
  }

  signals.push({
    code: "safety.signal.run-context-incomplete",
    category: "run-context",
    message: "Run intent is missing visible execution context metadata.",
    riskLevel: "medium",
    evidence,
  });
}

function createConfirmations(
  intent: CommandActionIntent,
  target: SafetyEvaluationTarget,
  signals: readonly SafetyRiskSignal[],
): readonly SafetyConfirmationRequirement[] {
  const confirmations: SafetyConfirmationInput[] = [];
  const riskyRunSignals = signals.filter(
    (signal) =>
      target === "run" &&
      signal.category !== "sensitive-variable" &&
      signal.category !== "production-context" &&
      signal.category !== "existing-safety-metadata" &&
      signal.category !== "run-context" &&
      RISK_LEVEL_ORDER[signal.riskLevel] >= RISK_LEVEL_ORDER.medium,
  );
  const productionSignals = signals.filter(
    (signal) => signal.category === "production-context",
  );
  const sensitiveSignals = signals.filter(
    (signal) => signal.category === "sensitive-variable",
  );
  const existingConfirmationSignals = signals.filter(
    (signal) =>
      signal.code === "safety.signal.existing-safety-metadata-confirmation",
  );
  const runContextSignals = signals.filter(
    (signal) => signal.category === "run-context",
  );

  if (riskyRunSignals.length > 0) {
    confirmations.push({
      code: "safety.confirm.risky-command-before-run",
      message: "Running this command requires confirmation of advisory risk signals.",
      riskLevel: resolveSignalRiskLevel(riskyRunSignals),
      signalCodes: riskyRunSignals.map((signal) => signal.code),
      evidence: riskyRunSignals.flatMap((signal) => signal.evidence),
    });
  }

  if (productionSignals.length > 0) {
    confirmations.push({
      code: "safety.confirm.production-context",
      message: "Declared production-like context requires confirmation.",
      riskLevel: resolveSignalRiskLevel(productionSignals),
      signalCodes: productionSignals.map((signal) => signal.code),
      evidence: productionSignals.flatMap((signal) => signal.evidence),
    });
  }

  if (
    sensitiveSignals.length > 0 &&
    (target === "run" ||
      (intent.kind === "copy" && intent.materializeSensitiveValues))
  ) {
    confirmations.push({
      code: "safety.confirm.sensitive-value-materialization",
      message: "Materializing sensitive variable values requires confirmation.",
      riskLevel: "high",
      signalCodes: sensitiveSignals.map((signal) => signal.code),
      evidence: sensitiveSignals.flatMap((signal) => signal.evidence),
    });
  }

  if (existingConfirmationSignals.length > 0) {
    confirmations.push({
      code: "safety.confirm.existing-safety-metadata",
      message: "Existing safety metadata requires confirmation.",
      riskLevel: resolveSignalRiskLevel(existingConfirmationSignals),
      signalCodes: existingConfirmationSignals.map((signal) => signal.code),
      evidence: existingConfirmationSignals.flatMap((signal) => signal.evidence),
    });
  }

  if (runContextSignals.length > 0) {
    confirmations.push({
      code: "safety.confirm.run-context",
      message: "Running without complete visible execution context requires confirmation.",
      riskLevel: resolveSignalRiskLevel(runContextSignals),
      signalCodes: runContextSignals.map((signal) => signal.code),
      evidence: runContextSignals.flatMap((signal) => signal.evidence),
    });
  }

  return freezeConfirmations(confirmations);
}

function createWarnings(
  signals: readonly SafetyRiskSignal[],
): readonly SafetyEvaluationWarning[] {
  return freezeWarnings(
    signals.map((signal) => ({
      code: `safety.warning.${signal.category}`,
      message: signal.message,
      riskLevel: signal.riskLevel,
      signalCode: signal.code,
      evidence: signal.evidence,
    })),
  );
}

function createValidationBlockedReasons(
  commandValidation: ValidationResult,
  intentValidation: ValidationResult,
): readonly SafetyBlockedReasonInput[] {
  const reasons: SafetyBlockedReasonInput[] = [];

  if (!commandValidation.valid) {
    reasons.push({
      code: "safety.blocked.command-validation",
      message: "Command data failed validation before safety evaluation.",
      riskLevel: "critical",
      validationIssues: commandValidation.issues,
      evidence: commandValidation.issues.map(validationIssueEvidence),
    });
  }

  if (!intentValidation.valid) {
    reasons.push({
      code: "safety.blocked.intent-validation",
      message: "Intent data failed validation before safety evaluation.",
      riskLevel: "critical",
      validationIssues: intentValidation.issues,
      evidence: intentValidation.issues.map(validationIssueEvidence),
    });
  }

  return reasons;
}

function createBlockedSafetyEvaluation(input: {
  readonly target: SafetyEvaluationTarget;
  readonly validation: SafetyEvaluationValidationSummary;
  readonly blockedReasons: readonly SafetyBlockedReasonInput[];
}): SafetyEvaluationResult {
  const blockedReasons = freezeBlockedReasons(input.blockedReasons);
  const warnings = freezeWarnings(
    input.blockedReasons.map((reason) => ({
      code: reason.code,
      message: reason.message,
      riskLevel: reason.riskLevel,
      evidence: reason.evidence,
    })),
  );

  return freezeSafetyEvaluationResult({
    target: input.target,
    riskLevel: resolveHighestRiskLevel(
      blockedReasons.map((reason) => reason.riskLevel),
      "critical",
    ),
    decision: "blocked",
    warnings,
    requiredConfirmations: freezeConfirmations([]),
    blockedReasons,
    signals: freezeSignals([]),
    validation: input.validation,
  });
}

function resolveEvaluationTarget(intent: CommandActionIntent): SafetyEvaluationTarget {
  const intentWithUnknownKind = intent as { readonly kind?: unknown };

  if (intentWithUnknownKind.kind === "copy") {
    return "copy";
  }

  if (intentWithUnknownKind.kind === "run") {
    return "run";
  }

  return "unknown";
}

function resolveRiskLevel(
  signals: readonly SafetyRiskSignal[],
  confirmations: readonly SafetyConfirmationRequirement[],
): SafetyRiskLevel {
  if (signals.length === 0 && confirmations.length === 0) {
    return "low";
  }

  return resolveHighestRiskLevel(
    [
      ...signals.map((signal) => signal.riskLevel),
      ...confirmations.map((confirmation) => confirmation.riskLevel),
    ],
    "low",
  );
}

function resolveSignalRiskLevel(
  signals: readonly SafetyRiskSignal[],
): SafetyRiskLevel {
  return resolveHighestRiskLevel(
    signals.map((signal) => signal.riskLevel),
    "medium",
  );
}

function resolveHighestRiskLevel(
  riskLevels: readonly SafetyRiskLevel[],
  fallback: SafetyRiskLevel,
): SafetyRiskLevel {
  return riskLevels.reduce(
    (highest, current) => riskAtLeast(highest, current),
    fallback,
  );
}

function riskAtLeast(
  riskLevel: SafetyRiskLevel,
  minimum: SafetyRiskLevel,
): SafetyRiskLevel {
  return RISK_LEVEL_ORDER[riskLevel] >= RISK_LEVEL_ORDER[minimum]
    ? riskLevel
    : minimum;
}

function tokenizeText(text: string): readonly string[] {
  let normalized = text.toLowerCase();

  TOKEN_DELIMITERS.forEach((delimiter) => {
    normalized = normalized.split(delimiter).join(" ");
  });

  return Object.freeze(
    normalized
      .split(" ")
      .map((token) => token.trim())
      .filter((token) => token.length > 0),
  );
}

function matchingTokens(
  tokens: readonly string[],
  expected: readonly string[],
): readonly string[] {
  return Object.freeze(
    expected.filter((expectedToken) => tokens.includes(expectedToken)),
  );
}

function tokenEvidence(
  tokens: readonly string[],
  fieldPath: string,
): readonly SafetyEvidence[] {
  return tokens.map((token) =>
    createEvidence({
      kind: "command-template-token",
      fieldPath,
      value: token,
    }),
  );
}

function operatorEvidence(
  operators: readonly string[],
  fieldPath: string,
): readonly SafetyEvidence[] {
  return operators.map((operator) =>
    createEvidence({
      kind: "command-template-operator",
      fieldPath,
      value: operator,
    }),
  );
}

function productionEnvironmentEvidence(
  environment: EnvironmentMetadata | undefined,
): readonly SafetyEvidence[] {
  if (environment === undefined) {
    return [];
  }

  if (environment.kind === "baseline" && environment.name === "production") {
    return [
      createEvidence({
        kind: "environment-metadata",
        fieldPath: "$.command.environment.name",
        value: "production",
      }),
    ];
  }

  if (
    environment.kind === "custom" &&
    (containsProductionLikeTerm(environment.name) ||
      containsProductionLikeTerm(environment.description ?? ""))
  ) {
    return [
      createEvidence({
        kind: "environment-metadata",
        fieldPath: "$.command.environment.name",
        value: "production-like-metadata",
      }),
    ];
  }

  return [];
}

function productionEnvironmentSourceEvidence(
  environmentSource: EnvironmentSource | undefined,
): readonly SafetyEvidence[] {
  if (environmentSource === undefined) {
    return [];
  }

  if (
    containsProductionLikeTerm(environmentSource.label ?? "") ||
    containsProductionLikeTerm(environmentSource.description ?? "")
  ) {
    return [
      createEvidence({
        kind: "environment-source-metadata",
        fieldPath: "$.command.environmentSource",
        value: "production-like-metadata",
      }),
    ];
  }

  return [];
}

function containsProductionLikeTerm(text: string): boolean {
  const tokens = tokenizeTextForProductionMarkers(text);
  return tokens.includes("production") || tokens.includes("prod");
}

function tokenizeTextForProductionMarkers(text: string): readonly string[] {
  let normalized = text.toLowerCase();
  const delimiters = [...TOKEN_DELIMITERS, "-", "_", "=", "."] as const;

  delimiters.forEach((delimiter) => {
    normalized = normalized.split(delimiter).join(" ");
  });

  return Object.freeze(
    normalized
      .split(" ")
      .map((token) => token.trim())
      .filter((token) => token.length > 0),
  );
}

function collectSensitiveVariableNames(
  command: CommandRecord,
): readonly VariableName[] {
  const sensitiveNames = new Set<VariableName>();

  command.variables.forEach((variable) => {
    if (isSensitiveVariable(variable)) {
      sensitiveNames.add(variable.name);
    }
  });

  command.sensitivity.sensitiveVariableNames.forEach((variableName) => {
    sensitiveNames.add(variableName);
  });

  return Object.freeze([...sensitiveNames]);
}

function isSensitiveVariable(variable: VariableDefinition): boolean {
  return variable.sensitivity.kind === "sensitive";
}

function validationIssueEvidence(issue: ValidationIssue): SafetyEvidence {
  return createEvidence({
    kind: "validation-issue",
    fieldPath: issue.path,
    validationIssueCode: issue.code,
  });
}

function createEvidence(input: SafetyEvidence): SafetyEvidence {
  return Object.freeze(input);
}

function freezeValidationSummary(
  command: ValidationResult,
  intent: ValidationResult,
): SafetyEvaluationValidationSummary {
  return Object.freeze({
    command,
    intent,
  });
}

function freezeSignals(
  signals: readonly SafetySignalInput[],
): readonly SafetyRiskSignal[] {
  return Object.freeze(
    signals.map((signal) =>
      Object.freeze({
        code: signal.code,
        category: signal.category,
        message: signal.message,
        riskLevel: signal.riskLevel,
        evidence: freezeEvidenceList(signal.evidence),
      }),
    ),
  );
}

function freezeWarnings(
  warnings: readonly SafetyWarningInput[],
): readonly SafetyEvaluationWarning[] {
  return Object.freeze(
    warnings.map((warning) =>
      Object.freeze({
        code: warning.code,
        message: warning.message,
        riskLevel: warning.riskLevel,
        ...(warning.signalCode === undefined
          ? {}
          : { signalCode: warning.signalCode }),
        evidence: freezeEvidenceList(warning.evidence),
      }),
    ),
  );
}

function freezeConfirmations(
  confirmations: readonly SafetyConfirmationInput[],
): readonly SafetyConfirmationRequirement[] {
  return Object.freeze(
    confirmations.map((confirmation) =>
      Object.freeze({
        code: confirmation.code,
        message: confirmation.message,
        riskLevel: confirmation.riskLevel,
        signalCodes: Object.freeze([...confirmation.signalCodes]),
        evidence: freezeEvidenceList(confirmation.evidence),
      }),
    ),
  );
}

function freezeBlockedReasons(
  blockedReasons: readonly SafetyBlockedReasonInput[],
): readonly SafetyBlockedReason[] {
  return Object.freeze(
    blockedReasons.map((reason) =>
      Object.freeze({
        code: reason.code,
        message: reason.message,
        riskLevel: reason.riskLevel,
        validationIssues: Object.freeze([...(reason.validationIssues ?? [])]),
        evidence: freezeEvidenceList(reason.evidence),
      }),
    ),
  );
}

function freezeEvidenceList(
  evidence: readonly SafetyEvidence[],
): readonly SafetyEvidence[] {
  return Object.freeze(evidence.map((item) => Object.freeze({ ...item })));
}

function freezeSafetyEvaluationResult(
  result: SafetyEvaluationResult,
): SafetyEvaluationResult {
  return Object.freeze({
    target: result.target,
    riskLevel: result.riskLevel,
    decision: result.decision,
    warnings: result.warnings,
    requiredConfirmations: result.requiredConfirmations,
    blockedReasons: result.blockedReasons,
    signals: result.signals,
    validation: result.validation,
  });
}
