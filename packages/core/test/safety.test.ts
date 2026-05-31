import { describe, expect, it } from "vitest";

import {
  associateWorkspace,
  defineBaselineEnvironment,
  defineCommand,
  defineCommandSensitivityMetadata,
  defineCopyIntent,
  defineEnvironmentSource,
  defineRunIntent,
  defineSafetyClassification,
  defineSafetyMetadata,
  defineVariable,
  evaluateCommandSafety,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import type {
  CommandActionIntent,
  CommandRecord,
  EnvironmentMetadata,
  SafetyMetadata,
  SafetyEvaluationResult,
  SafetyRiskSignal,
  VariableDefinition,
} from "@commandary/core";

const workspace = associateWorkspace({
  workspaceId: "workspace:web-app",
  label: "Web App",
});

const environmentSource = defineEnvironmentSource({
  id: "source:manual",
  kind: "user-provided",
  label: "Visible manual values",
});

function buildCommand(input: {
  readonly commandTemplate?: string;
  readonly environment?: EnvironmentMetadata;
  readonly safety?: SafetyMetadata;
  readonly variables?: readonly VariableDefinition[];
} = {}): CommandRecord {
  const variables = input.variables ?? [];

  return defineCommand({
    id: "command:test",
    title: "Test command",
    commandTemplate: input.commandTemplate ?? "pnpm test -- --filter unit",
    workspace,
    tags: [],
    environment: input.environment ?? defineBaselineEnvironment("development"),
    environmentSource,
    variables,
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: variables
        .filter((variable) => variable.sensitivity.kind === "sensitive")
        .map((variable) => variable.name),
    }),
    ...(input.safety === undefined ? {} : { safety: input.safety }),
  });
}

function buildRunIntent(commandId: string) {
  return defineRunIntent({
    commandId,
    workspaceId: workspace.workspaceId,
    environmentSource,
    executionContext: {
      shell: "visible user-selected shell",
      workingDirectory: "visible workspace root",
    },
  });
}

function signalCodes(result: SafetyEvaluationResult): readonly string[] {
  return result.signals.map((signal) => signal.code);
}

function confirmationCodes(result: SafetyEvaluationResult): readonly string[] {
  return result.requiredConfirmations.map((confirmation) => confirmation.code);
}

function findSignal(
  result: SafetyEvaluationResult,
  code: string,
): SafetyRiskSignal | undefined {
  return result.signals.find((signal) => signal.code === code);
}

describe("command safety evaluation", () => {
  it("classifies a low-risk run intent through the public package export", () => {
    const command = buildCommand();
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result).toMatchObject({
      target: "run",
      riskLevel: "low",
      decision: "allowed",
      warnings: [],
      requiredConfirmations: [],
      blockedReasons: [],
      signals: [],
    });
    expect(result.validation.command.valid).toBe(true);
    expect(result.validation.intent.valid).toBe(true);
  });

  it("flags destructive file operation tokens before run", () => {
    const command = buildCommand({ commandTemplate: "rm -rf build-output" });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(result.riskLevel).toBe("high");
    expect(signalCodes(result)).toContain(
      "safety.signal.destructive-file-operation",
    );
    expect(confirmationCodes(result)).toContain(
      "safety.confirm.risky-command-before-run",
    );
    expect(findSignal(result, "safety.signal.destructive-file-operation"))
      .toMatchObject({
        category: "destructive-file-operation",
        evidence: expect.arrayContaining([
          expect.objectContaining({ value: "rm" }),
          expect.objectContaining({ value: "-rf" }),
        ]),
      });
  });

  it("flags privilege escalation tokens before run", () => {
    const command = buildCommand({
      commandTemplate: "sudo systemctl restart local-review-service",
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(signalCodes(result)).toContain("safety.signal.privilege-escalation");
  });

  it("flags network or remote execution tokens before run", () => {
    const command = buildCommand({
      commandTemplate: "ssh review-host uptime",
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(signalCodes(result)).toContain("safety.signal.network-or-remote");
  });

  it("flags package dependency mutation tokens before run", () => {
    const command = buildCommand({
      commandTemplate: "pnpm install --frozen-lockfile",
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(signalCodes(result)).toContain("safety.signal.package-mutation");
  });

  it("flags disabled safeguard flags before run", () => {
    const command = buildCommand({
      commandTemplate: "git commit --no-verify",
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(signalCodes(result)).toContain("safety.signal.disabled-safeguard");
  });

  it("flags database migration or destructive database tokens before run", () => {
    const command = buildCommand({
      commandTemplate: "pnpm prisma migrate deploy",
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(result.riskLevel).toBe("high");
    expect(signalCodes(result)).toContain("safety.signal.database-mutation");
  });

  it("requires confirmation for declared production context", () => {
    const command = buildCommand({
      environment: defineBaselineEnvironment("production"),
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(signalCodes(result)).toContain("safety.signal.production-context");
    expect(confirmationCodes(result)).toContain(
      "safety.confirm.production-context",
    );
  });

  it("does not treat incomplete run context as fully safe", () => {
    const command = buildCommand();
    const result = evaluateCommandSafety({
      command,
      intent: defineRunIntent({ commandId: command.id }),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(result.riskLevel).toBe("medium");
    expect(signalCodes(result)).toContain("safety.signal.run-context-incomplete");
    expect(confirmationCodes(result)).toContain("safety.confirm.run-context");
  });

  it("honors existing safety metadata that requires confirmation or blocks", () => {
    const requiresConfirmation = buildCommand({
      safety: defineSafetyMetadata({
        classification: defineSafetyClassification({
          riskLevel: "high",
          decision: "requires-confirmation",
          warnings: [
            {
              code: "manual-review",
              message: "Manual review is required.",
              riskLevel: "high",
            },
          ],
        }),
      }),
    });
    const blocked = buildCommand({
      safety: defineSafetyMetadata({
        classification: defineSafetyClassification({
          riskLevel: "critical",
          decision: "blocked",
        }),
      }),
    });

    const confirmationResult = evaluateCommandSafety({
      command: requiresConfirmation,
      intent: buildRunIntent(requiresConfirmation.id),
    });
    const blockedResult = evaluateCommandSafety({
      command: blocked,
      intent: buildRunIntent(blocked.id),
    });

    expect(confirmationResult.decision).toBe("requires-confirmation");
    expect(signalCodes(confirmationResult)).toContain(
      "safety.signal.existing-safety-metadata-confirmation",
    );
    expect(confirmationCodes(confirmationResult)).toContain(
      "safety.confirm.existing-safety-metadata",
    );
    expect(blockedResult.decision).toBe("blocked");
    expect(blockedResult.blockedReasons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "safety.blocked.existing-safety-metadata",
        }),
      ]),
    );
  });

  it("flags shell control operators and redirection markers without parsing shells", () => {
    const command = buildCommand({
      commandTemplate: "pnpm test && pnpm build | tee report.txt > output.log",
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.decision).toBe("requires-confirmation");
    expect(signalCodes(result)).toEqual(
      expect.arrayContaining([
        "safety.signal.shell-control",
        "safety.signal.redirection",
      ]),
    );
  });

  it("surfaces sensitive variable warnings and materialization confirmations", () => {
    const runtimeCredential = defineVariable({
      name: "runtime_credential",
      sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
      prompt: variablePromptNeeded({ label: "Runtime credential" }),
    });
    const command = buildCommand({
      commandTemplate: "deploy --credential {{runtime_credential}}",
      variables: [runtimeCredential],
    });

    const copyWithoutMaterialization = evaluateCommandSafety({
      command,
      intent: defineCopyIntent({ commandId: command.id }),
    });
    const copyWithMaterialization = evaluateCommandSafety({
      command,
      intent: defineCopyIntent({
        commandId: command.id,
        materializeSensitiveValues: true,
      }),
    });
    const runResult = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(copyWithoutMaterialization.decision).toBe("allowed");
    expect(signalCodes(copyWithoutMaterialization)).toContain(
      "safety.signal.sensitive-variable",
    );
    expect(copyWithoutMaterialization.requiredConfirmations).toEqual([]);
    expect(copyWithMaterialization.decision).toBe("requires-confirmation");
    expect(confirmationCodes(copyWithMaterialization)).toContain(
      "safety.confirm.sensitive-value-materialization",
    );
    expect(confirmationCodes(runResult)).toContain(
      "safety.confirm.sensitive-value-materialization",
    );
    expect(JSON.stringify(runResult)).not.toContain("credential-value");
    expect(runtimeCredential.defaultValue).toEqual({ kind: "not-provided" });
  });

  it("keeps copy and run decisions distinct for risky command text", () => {
    const command = buildCommand({ commandTemplate: "rm -rf build-output" });
    const copyResult = evaluateCommandSafety({
      command,
      intent: defineCopyIntent({ commandId: command.id }),
    });
    const runResult = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(copyResult.target).toBe("copy");
    expect(copyResult.decision).toBe("allowed");
    expect(copyResult.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          signalCode: "safety.signal.destructive-file-operation",
        }),
      ]),
    );
    expect(copyResult.requiredConfirmations).toEqual([]);
    expect(runResult.target).toBe("run");
    expect(runResult.decision).toBe("requires-confirmation");
    expect(confirmationCodes(runResult)).toContain(
      "safety.confirm.risky-command-before-run",
    );
  });

  it("blocks invalid command or intent data with validation-linked reasons", () => {
    const command = buildCommand();
    const invalidCommand = {
      ...command,
      commandTemplate: "",
    } as unknown as CommandRecord;
    const invalidIntent = {
      kind: "launch",
      commandId: command.id,
    } as unknown as CommandActionIntent;

    const invalidCommandResult = evaluateCommandSafety({
      command: invalidCommand,
      intent: buildRunIntent(command.id),
    });
    const invalidIntentResult = evaluateCommandSafety({
      command,
      intent: invalidIntent,
    });

    expect(invalidCommandResult.decision).toBe("blocked");
    expect(invalidCommandResult.blockedReasons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "safety.blocked.command-validation",
          validationIssues: expect.arrayContaining([
            expect.objectContaining({
              code: "command.commandTemplate.required",
            }),
          ]),
        }),
      ]),
    );
    expect(invalidIntentResult).toMatchObject({
      target: "unknown",
      decision: "blocked",
    });
    expect(invalidIntentResult.blockedReasons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "safety.blocked.intent-validation",
        }),
      ]),
    );
  });

  it("returns shallow-frozen structured result data", () => {
    const command = buildCommand({ commandTemplate: "rm -rf build-output" });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.warnings)).toBe(true);
    expect(Object.isFrozen(result.requiredConfirmations)).toBe(true);
    expect(Object.isFrozen(result.blockedReasons)).toBe(true);
    expect(Object.isFrozen(result.signals)).toBe(true);
    expect(Object.isFrozen(result.validation)).toBe(true);

    const warning = result.warnings[0];
    const confirmation = result.requiredConfirmations[0];
    const signal = result.signals[0];

    expect(warning).toBeDefined();
    expect(confirmation).toBeDefined();
    expect(signal).toBeDefined();

    if (
      warning === undefined ||
      confirmation === undefined ||
      signal === undefined
    ) {
      throw new Error("Safety evaluation fixture should produce result entries.");
    }

    expect(Object.isFrozen(warning)).toBe(true);
    expect(Object.isFrozen(warning.evidence)).toBe(true);
    expect(Object.isFrozen(confirmation)).toBe(true);
    expect(Object.isFrozen(confirmation.signalCodes)).toBe(true);
    expect(Object.isFrozen(signal)).toBe(true);
    expect(Object.isFrozen(signal.evidence)).toBe(true);
  });

  it("treats command text as data and does not execute it", () => {
    const command = buildCommand({
      commandTemplate: "node -e \"throw new Error('should-not-run')\"",
    });
    const result = evaluateCommandSafety({
      command,
      intent: buildRunIntent(command.id),
    });

    expect(result.target).toBe("run");
    expect(result.decision).toBe("allowed");
    expect(result.signals).toEqual([]);
  });
});
