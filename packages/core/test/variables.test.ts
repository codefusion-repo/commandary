import { describe, expect, it } from "vitest";

import {
  VARIABLE_REDACTION_MARKER,
  defineCommand,
  defineCommandSensitivityMetadata,
  defineVariable,
  extractCommandTemplatePlaceholders,
  literalVariableDefault,
  resolveCommandVariables,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import type { CommandRecord, VariableDefinition } from "@commandary/core";

function buildCommand(input: {
  readonly commandTemplate?: string;
  readonly variables?: readonly VariableDefinition[];
} = {}): CommandRecord {
  const variables = input.variables ?? [];

  return defineCommand({
    id: "command:variables",
    title: "Variable command",
    commandTemplate:
      input.commandTemplate ?? "pnpm test -- --filter {{test_filter}}",
    tags: [],
    variables,
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: variables
        .filter((variable) => variable.sensitivity.kind === "sensitive")
        .map((variable) => variable.name),
    }),
  });
}

describe("command variable resolution", () => {
  it("extracts product placeholders and safely normalizes whitespace", () => {
    const result = extractCommandTemplatePlaceholders(
      "run {{variable_name}} {{ variable_name }} {{bad-name}}",
    );

    expect(result.placeholders).toEqual([
      expect.objectContaining({
        kind: "placeholder",
        rawText: "{{variable_name}}",
        variableName: "variable_name",
      }),
      expect.objectContaining({
        kind: "placeholder",
        rawText: "{{ variable_name }}",
        variableName: "variable_name",
      }),
      expect.objectContaining({
        kind: "invalid-placeholder",
        rawText: "{{bad-name}}",
        normalizedName: "bad-name",
      }),
    ]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "variable_resolution.placeholder.name.invalid",
        severity: "error",
      }),
    ]);
  });

  it("resolves provided non-sensitive values into the redacted preview", () => {
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "test_filter",
          prompt: variablePromptNeeded({ label: "Test filter" }),
        }),
      ],
    });
    const providedValues = { test_filter: "unit" };
    const result = resolveCommandVariables({
      command,
      providedValues,
      materializationMode: "preview",
    });

    expect(result).toMatchObject({
      status: "resolved",
      materializedCommandTextStatus: "not-requested",
      redactedCommandPreview: "pnpm test -- --filter unit",
      sensitiveValuesMaterialized: false,
      safeToLog: true,
    });
    expect("materializedCommandText" in result).toBe(false);
    expect(result.variables).toEqual([
      expect.objectContaining({
        name: "test_filter",
        valueSource: "provided",
        redactedPreviewValue: "unit",
        materialized: false,
      }),
    ]);
    expect(command.commandTemplate).toBe("pnpm test -- --filter {{test_filter}}");
    expect(providedValues).toEqual({ test_filter: "unit" });
  });

  it("resolves literal defaults when no provided value exists", () => {
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "test_filter",
          defaultValue: literalVariableDefault("smoke"),
        }),
      ],
    });
    const result = resolveCommandVariables({
      command,
      materializationMode: "preview",
    });

    expect(result.status).toBe("resolved");
    expect(result.redactedCommandPreview).toBe("pnpm test -- --filter smoke");
    expect(result.variables).toEqual([
      expect.objectContaining({
        name: "test_filter",
        valueSource: "literal-default",
        redactedPreviewValue: "smoke",
      }),
    ]);
  });

  it("reports missing values as structured blocking issues", () => {
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "test_filter",
          prompt: variablePromptNeeded({ label: "Test filter" }),
        }),
      ],
    });
    const result = resolveCommandVariables({
      command,
      materializationMode: "preview",
    });

    expect(result.status).toBe("blocked");
    expect(result.redactedCommandPreview).toBe(
      "pnpm test -- --filter {{test_filter}}",
    );
    expect(result.missingVariables).toEqual([
      expect.objectContaining({
        name: "test_filter",
        sensitive: false,
        promptNeeded: true,
      }),
    ]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "variable_resolution.variable.missing",
        severity: "error",
        variableName: "test_filter",
      }),
    ]);
  });

  it("reports unknown placeholders without silently resolving them", () => {
    const command = buildCommand({
      commandTemplate: "pnpm test -- --filter {{unknown_filter}}",
      variables: [],
    });
    const result = resolveCommandVariables({
      command,
      providedValues: { unknown_filter: "unit" },
      materializationMode: "preview",
    });

    expect(result.status).toBe("blocked");
    expect(result.redactedCommandPreview).toBe(
      "pnpm test -- --filter {{unknown_filter}}",
    );
    expect(result.previewContainsUnresolvedPlaceholders).toBe(true);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_resolution.placeholder.unknown",
          variableName: "unknown_filter",
        }),
        expect.objectContaining({
          code: "variable_resolution.provided_value.undeclared",
          severity: "warning",
          variableName: "unknown_filter",
        }),
      ]),
    );
  });

  it("resolves duplicate placeholders consistently", () => {
    const command = buildCommand({
      commandTemplate: "service {{service_name}} repeats {{ service_name }}",
      variables: [
        defineVariable({
          name: "service_name",
          defaultValue: literalVariableDefault("web"),
        }),
      ],
    });
    const result = resolveCommandVariables({
      command,
      materializationMode: "preview",
    });

    expect(result.status).toBe("resolved");
    expect(result.redactedCommandPreview).toBe("service web repeats web");
    expect(result.variables).toEqual([
      expect.objectContaining({
        name: "service_name",
        placeholderCount: 2,
      }),
    ]);
  });

  it("keeps escaped literal placeholders out of variable resolution", () => {
    const command = buildCommand({
      commandTemplate: "echo {{{{service_name}}}} then {{service_name}}",
      variables: [
        defineVariable({
          name: "service_name",
          defaultValue: literalVariableDefault("web"),
        }),
      ],
    });
    const extraction = extractCommandTemplatePlaceholders(command.commandTemplate);
    const result = resolveCommandVariables({
      command,
      materializationMode: "preview",
    });

    expect(extraction.placeholders).toEqual([
      expect.objectContaining({
        kind: "placeholder",
        rawText: "{{service_name}}",
        variableName: "service_name",
      }),
    ]);
    expect(result.status).toBe("resolved");
    expect(result.redactedCommandPreview).toBe("echo {{service_name}} then web");
  });

  it("redacts sensitive values in previews without storing the raw value in result data", () => {
    const runtimeValue = "sample-value";
    const command = buildCommand({
      commandTemplate: "deploy --value {{runtime_value}}",
      variables: [
        defineVariable({
          name: "runtime_value",
          sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
          prompt: variablePromptNeeded({ label: "Runtime value" }),
        }),
      ],
    });
    const result = resolveCommandVariables({
      command,
      providedValues: { runtime_value: runtimeValue },
      materializationMode: "preview",
    });

    expect(result).toMatchObject({
      status: "resolved",
      redactedCommandPreview: `deploy --value ${VARIABLE_REDACTION_MARKER}`,
      previewContainsRedactions: true,
      sensitiveValuesMaterialized: false,
      safeToLog: true,
    });
    expect("materializedCommandText" in result).toBe(false);
    expect(result.sensitiveVariables).toEqual([
      expect.objectContaining({
        name: "runtime_value",
        valueAvailable: true,
        materialized: false,
        materializationRequiresConfirmation: true,
      }),
    ]);
    expect(JSON.stringify(result)).not.toContain(runtimeValue);
  });

  it("rejects sensitive literal defaults without leaking the raw default", () => {
    const runtimeDefault = "sample-default";
    const command = buildCommand({
      commandTemplate: "deploy --value {{runtime_value}}",
      variables: [
        defineVariable({
          name: "runtime_value",
          defaultValue: literalVariableDefault(runtimeDefault),
          sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
          prompt: variablePromptNeeded({ label: "Runtime value" }),
        }),
      ],
    });
    const preview = resolveCommandVariables({
      command,
      materializationMode: "preview",
    });
    const materialized = resolveCommandVariables({
      command,
      materializationMode: "materialize-for-copy",
    });

    expect(preview.redactedCommandPreview).toBe(
      `deploy --value ${VARIABLE_REDACTION_MARKER}`,
    );
    expect(JSON.stringify(preview)).not.toContain(runtimeDefault);
    expect(materialized).toMatchObject({
      status: "blocked",
      materializedCommandTextStatus: "blocked",
      sensitiveValuesMaterialized: false,
      safeToLog: true,
    });
    expect("materializedCommandText" in materialized).toBe(false);
    expect(materialized.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_resolution.command.validation",
          validationIssueCode: "variable_default.sensitive_literal.unsupported",
        }),
      ]),
    );
    expect(JSON.stringify(materialized)).not.toContain(runtimeDefault);
  });

  it("materializes sensitive values only when explicitly requested", () => {
    const runtimeValue = "sample-value";
    const command = buildCommand({
      commandTemplate: "deploy --value {{runtime_value}}",
      variables: [
        defineVariable({
          name: "runtime_value",
          sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
          prompt: variablePromptNeeded({ label: "Runtime value" }),
        }),
      ],
    });
    const preview = resolveCommandVariables({
      command,
      providedValues: { runtime_value: runtimeValue },
      materializationMode: "preview",
    });
    const materialized = resolveCommandVariables({
      command,
      providedValues: { runtime_value: runtimeValue },
      materializationMode: "materialize-for-copy",
    });

    expect("materializedCommandText" in preview).toBe(false);
    expect(materialized).toMatchObject({
      status: "resolved",
      materializedCommandTextStatus: "available",
      materializedCommandText: `deploy --value ${runtimeValue}`,
      redactedCommandPreview: `deploy --value ${VARIABLE_REDACTION_MARKER}`,
      sensitiveValuesMaterialized: true,
      safeToLog: false,
    });
    expect(materialized.sensitiveVariables).toEqual([
      expect.objectContaining({
        name: "runtime_value",
        materialized: true,
      }),
    ]);
  });

  it("blocks materialization when required values are missing", () => {
    const command = buildCommand({
      commandTemplate: "deploy --target {{deploy_target}}",
      variables: [
        defineVariable({
          name: "deploy_target",
          prompt: variablePromptNeeded({ label: "Deploy target" }),
        }),
      ],
    });
    const result = resolveCommandVariables({
      command,
      materializationMode: "materialize-for-run",
    });

    expect(result).toMatchObject({
      status: "blocked",
      materializedCommandTextStatus: "blocked",
      sensitiveValuesMaterialized: false,
    });
    expect("materializedCommandText" in result).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_resolution.variable.missing",
        }),
      ]),
    );
  });

  it("blocks unused variable definitions while keeping unused provided values advisory", () => {
    const command = buildCommand({
      commandTemplate: "pnpm test",
      variables: [defineVariable({ name: "unused_filter" })],
    });
    const result = resolveCommandVariables({
      command,
      providedValues: { unused_filter: "unit" },
      materializationMode: "preview",
    });

    expect(result.status).toBe("blocked");
    expect(result.unusedProvidedValueNames).toEqual(["unused_filter"]);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_resolution.command.validation",
          validationIssueCode: "command.variable.unused",
        }),
        expect.objectContaining({
          code: "variable_resolution.provided_value.unused",
          severity: "warning",
          variableName: "unused_filter",
        }),
      ]),
    );
  });

  it("does not leak provided sensitive values through issue messages", () => {
    const runtimeValue = "sample-value";
    const command = buildCommand({
      commandTemplate: "deploy --value {{runtime_value}}",
      variables: [
        defineVariable({
          name: "runtime_value",
          sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
          prompt: variablePromptNeeded({ label: "Runtime value" }),
        }),
      ],
    });
    const result = resolveCommandVariables({
      command,
      providedValues: { runtime_value: runtimeValue, unused_value: runtimeValue },
      materializationMode: "preview",
    });

    expect(result.issues.length).toBeGreaterThan(0);
    expect(JSON.stringify(result.issues)).not.toContain(runtimeValue);
    expect(result.redactedCommandPreview).not.toContain(runtimeValue);
  });

  it("blocks variable resolution when command validation fails", () => {
    const command = buildCommand({
      commandTemplate: "",
      variables: [defineVariable({ name: "test_filter" })],
    });
    const result = resolveCommandVariables({
      command,
      providedValues: { test_filter: "unit" },
      materializationMode: "materialize-for-copy",
    });

    expect(result.status).toBe("blocked");
    expect(result.validation.command.valid).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_resolution.command.validation",
          validationIssueCode: "command.commandTemplate.required",
        }),
      ]),
    );
    expect("materializedCommandText" in result).toBe(false);
  });

  it("returns shallow-frozen structured result data", () => {
    const command = buildCommand({
      variables: [defineVariable({ name: "test_filter" })],
    });
    const result = resolveCommandVariables({
      command,
      materializationMode: "preview",
    });

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.variables)).toBe(true);
    expect(Object.isFrozen(result.missingVariables)).toBe(true);
    expect(Object.isFrozen(result.sensitiveVariables)).toBe(true);
    expect(Object.isFrozen(result.unusedProvidedValueNames)).toBe(true);
    expect(Object.isFrozen(result.issues)).toBe(true);
    expect(Object.isFrozen(result.validation)).toBe(true);
    expect(Object.isFrozen(result.variables[0])).toBe(true);
    expect(Object.isFrozen(result.missingVariables[0])).toBe(true);
    expect(Object.isFrozen(result.issues[0])).toBe(true);
  });
});
