import { describe, expect, it } from "vitest";

import {
  defineCommand,
  defineCommandSensitivityMetadata,
  defineVariable,
  literalVariableDefault,
  planCommandPrompts,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import type { CommandRecord, VariableDefinition } from "@commandary/core";

function buildCommand(input: {
  readonly commandTemplate?: string;
  readonly variables?: readonly VariableDefinition[];
  readonly title?: string;
} = {}): CommandRecord {
  const variables = input.variables ?? [];

  return defineCommand({
    id: "command:prompt-plan",
    title: input.title ?? "Prompt plan command",
    commandTemplate:
      input.commandTemplate ?? "deploy --target {{deploy_target}}",
    tags: [],
    variables,
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: variables
        .filter((variable) => variable.sensitivity.kind === "sensitive")
        .map((variable) => variable.name),
    }),
  });
}

describe("command prompt planning", () => {
  it("returns no-prompts-needed for valid referenced not-needed variables with explicit defaults", () => {
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "deploy_target",
          defaultValue: literalVariableDefault("staging"),
        }),
      ],
    });

    const result = planCommandPrompts({ command });

    expect(result.status).toBe("no-prompts-needed");
    expect(result.variablePrompts).toEqual([]);
    expect(result.defaultCoveredVariables).toEqual([
      expect.objectContaining({
        variableName: "deploy_target",
        promptRequirement: "not-needed",
        defaultState: "literal-default-present",
        defaultValuePresent: true,
        defaultValue: "staging",
        requiredInputState: "not-needed",
      }),
    ]);
    expect(result.broadSummary).toMatchObject({
      safeToLog: true,
      defaultValueProvidedCount: 1,
      defaultValueExplicitEmptyCount: 0,
      variablePromptEntryCount: 0,
      defaultCoveredVariableCount: 1,
      referencedVariableCount: 1,
      placeholderOccurrenceCount: 1,
    });
  });

  it("creates ordered prompt entries for referenced prompt-needed variables without collecting values", () => {
    const command = buildCommand({
      commandTemplate:
        "deploy {{runtime_token}} {{ deploy_target }} {{runtime_token}}",
      variables: [
        defineVariable({
          name: "deploy_target",
          label: "Target",
          description: "Deployment target.",
          defaultValue: literalVariableDefault("staging"),
          prompt: variablePromptNeeded({ label: "Choose target" }),
        }),
        defineVariable({
          name: "runtime_token",
          sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
          prompt: variablePromptNeeded({ label: "Runtime token" }),
        }),
      ],
    });

    const result = planCommandPrompts({ command });

    expect(result).toMatchObject({
      status: "prompts-needed",
      statusCode: "prompt_plan.prompts_needed",
      commandId: "command:prompt-plan",
      commandTitle: "Prompt plan command",
    });
    expect(result.variablePrompts).toEqual([
      expect.objectContaining({
        variableName: "runtime_token",
        sensitivity: "sensitive",
        promptRequirement: "prompt-needed",
        occurrenceCount: 2,
        firstOccurrenceOrder: 0,
        defaultValuePresent: false,
        requiredInputState: "missing",
        promptLabel: "Runtime token",
      }),
      expect.objectContaining({
        variableName: "deploy_target",
        sensitivity: "not-sensitive",
        promptRequirement: "prompt-needed",
        occurrenceCount: 1,
        firstOccurrenceOrder: 1,
        defaultState: "literal-default-present",
        defaultValuePresent: true,
        defaultValue: "staging",
        label: "Target",
        description: "Deployment target.",
        promptLabel: "Choose target",
      }),
    ]);
    expect(result.broadSummary).toMatchObject({
      requiredPromptInputCount: 2,
      defaultValueProvidedCount: 1,
      defaultValueExplicitEmptyCount: 0,
      sensitiveVariableCount: 1,
      notSensitiveVariableCount: 1,
      safeToLog: true,
    });
    expect(result.safety).toEqual({
      broadSummarySafeToLog: true,
      detailSafeToLog: false,
    });
    expect(JSON.stringify(result)).not.toContain("sample-secret-value");
    expect("redactedCommandPreview" in result).toBe(false);
    expect("materializedCommandText" in result).toBe(false);
  });

  it("keeps escaped literal placeholders out of prompt planning", () => {
    const command = buildCommand({
      commandTemplate:
        "echo {{{{deploy_target}}}} then {{deploy_target}} and {{ deploy_target }}",
      variables: [
        defineVariable({
          name: "deploy_target",
          prompt: variablePromptNeeded({ label: "Deploy target" }),
        }),
      ],
    });

    const result = planCommandPrompts({ command });

    expect(result.status).toBe("prompts-needed");
    expect(result.variablePrompts).toEqual([
      expect.objectContaining({
        variableName: "deploy_target",
        occurrenceCount: 2,
        firstOccurrenceOrder: 0,
      }),
    ]);
    expect(result.broadSummary.escapedLiteralCount).toBe(1);
  });

  it("blocks invalid placeholders and undefined references with structured validation issues", () => {
    const command = buildCommand({
      commandTemplate: "run {{bad-name}} {{missing_target}}",
      variables: [],
    });

    const result = planCommandPrompts({ command });

    expect(result.status).toBe("blocked");
    expect(result.statusCode).toBe("prompt_plan.blocked");
    expect(result.variablePrompts).toEqual([]);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command_template.placeholder.name.invalid",
          category: "placeholder",
          safeToLog: true,
        }),
        expect.objectContaining({
          code: "command.template.variable.undefined",
          affectedId: "missing_target",
          safeToLog: false,
        }),
      ]),
    );
    expect(result.broadSummary).toMatchObject({
      issueCount: 2,
      blockingIssueCount: 2,
      safeToLog: true,
    });
  });

  it("blocks referenced not-needed variables without an explicit valid default", () => {
    const command = buildCommand({
      variables: [defineVariable({ name: "deploy_target" })],
    });

    const result = planCommandPrompts({ command });

    expect(result.status).toBe("blocked");
    expect(result.variablePrompts).toEqual([]);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.variable.prompt.not_needed.default_missing",
          affectedId: "deploy_target",
          blocks: ["add-edit", "prompt-planning", "redacted-preview"],
        }),
      ]),
    );
  });

  it("blocks duplicate and unused variable definitions according to command validation", () => {
    const duplicate = planCommandPrompts({
      command: buildCommand({
        variables: [
          defineVariable({
            name: "deploy_target",
            defaultValue: literalVariableDefault("staging"),
          }),
          defineVariable({
            name: "deploy_target",
            defaultValue: literalVariableDefault("production"),
          }),
        ],
      }),
    });
    const unused = planCommandPrompts({
      command: buildCommand({
        commandTemplate: "pnpm test",
        variables: [
          defineVariable({
            name: "deploy_target",
            defaultValue: literalVariableDefault("staging"),
          }),
        ],
      }),
    });

    expect(duplicate.status).toBe("blocked");
    expect(duplicate.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.variable.name.duplicate",
          affectedId: "deploy_target",
        }),
      ]),
    );
    expect(unused.status).toBe("blocked");
    expect(unused.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.variable.unused",
          affectedId: "deploy_target",
        }),
      ]),
    );
  });

  it("blocks invalid defaults and sensitive literal defaults without leaking raw values", () => {
    const sensitiveDefault = "RAW_SECRET_DEFAULT_SHOULD_NOT_LEAK";
    const unsupportedDefault = "RAW_UNSUPPORTED_DEFAULT_SHOULD_NOT_LEAK";
    const sensitive = planCommandPrompts({
      command: buildCommand({
        commandTemplate: "deploy {{runtime_token}}",
        variables: [
          defineVariable({
            name: "runtime_token",
            defaultValue: literalVariableDefault(sensitiveDefault),
            sensitivity: sensitiveVariableMarker({ label: "runtime token" }),
            prompt: variablePromptNeeded({ label: "Runtime token" }),
          }),
        ],
      }),
    });
    const unsupported = planCommandPrompts({
      command: buildCommand({
        variables: [
          {
            ...defineVariable({ name: "deploy_target" }),
            defaultValue: {
              kind: "dynamic-source",
              value: unsupportedDefault,
            },
          } as unknown as VariableDefinition,
        ],
      }),
    });

    expect(sensitive.status).toBe("blocked");
    expect(unsupported.status).toBe("blocked");
    expect(sensitive.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.sensitive_literal.unsupported",
        }),
      ]),
    );
    expect(unsupported.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.kind.unsupported",
        }),
      ]),
    );
    expect(JSON.stringify(sensitive)).not.toContain(sensitiveDefault);
    expect(JSON.stringify(unsupported)).not.toContain(unsupportedDefault);
  });

  it("marks explicit empty string defaults without collapsing them into absent defaults", () => {
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "deploy_target",
          defaultValue: literalVariableDefault(""),
          prompt: variablePromptNeeded({ label: "Deploy target" }),
        }),
      ],
    });

    const result = planCommandPrompts({ command });

    expect(result.status).toBe("prompts-needed");
    expect(result.variablePrompts).toEqual([
      expect.objectContaining({
        variableName: "deploy_target",
        defaultState: "literal-default-present",
        defaultValuePresent: true,
        defaultValue: "",
        defaultValueExplicitEmpty: true,
      }),
    ]);
  });

  it("counts explicit empty defaults in prompt planning summary", () => {
    const command = buildCommand({
      commandTemplate:
        "deploy --target {{deploy_target}} --alias {{target_alias}}",
      variables: [
        defineVariable({
          name: "deploy_target",
          defaultValue: literalVariableDefault(""),
          prompt: variablePromptNeeded({ label: "Deploy target" }),
        }),
        defineVariable({
          name: "target_alias",
          defaultValue: literalVariableDefault(""),
        }),
      ],
    });

    const result = planCommandPrompts({ command });

    expect(result.status).toBe("prompts-needed");
    expect(result.variablePrompts).toHaveLength(1);
    expect(result.defaultCoveredVariables).toHaveLength(1);
    expect(result.defaultCoveredVariables).toEqual([
      expect.objectContaining({
        variableName: "target_alias",
        defaultValue: "",
        defaultValueExplicitEmpty: true,
      }),
    ]);
    expect(result.broadSummary).toMatchObject({
      defaultValueProvidedCount: 2,
      defaultValueExplicitEmptyCount: 2,
      defaultCoveredVariableCount: 1,
    });
  });

  it("returns shallow-frozen structured prompt plan data", () => {
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "deploy_target",
          prompt: variablePromptNeeded({ label: "Deploy target" }),
        }),
      ],
    });

    const result = planCommandPrompts({ command });

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.broadSummary)).toBe(true);
    expect(Object.isFrozen(result.variablePrompts)).toBe(true);
    expect(Object.isFrozen(result.defaultCoveredVariables)).toBe(true);
    expect(Object.isFrozen(result.issues)).toBe(true);
    expect(Object.isFrozen(result.validation)).toBe(true);
    expect(Object.isFrozen(result.safety)).toBe(true);
    expect(Object.isFrozen(result.variablePrompts[0])).toBe(true);
  });
});
