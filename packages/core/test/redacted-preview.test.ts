import { describe, expect, it } from "vitest";

import {
  REDACTED_PREVIEW_REDACTION_MARKER,
  booleanOptionDefault,
  choiceOptionDefault,
  defineBooleanOption,
  defineChoiceOption,
  defineCommand,
  defineCommandSensitivityMetadata,
  defineOptionChoice,
  defineVariable,
  literalVariableDefault,
  optionPromptNeeded,
  planCommandRedactedPreview,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import type { CommandRecord, VariableDefinition } from "@commandary/core";

function buildCommand(input: {
  readonly commandTemplate?: string;
  readonly variables?: readonly VariableDefinition[];
  readonly options?: CommandRecord["options"];
} = {}): CommandRecord {
  const variables = input.variables ?? [];

  return defineCommand({
    id: "command:redacted-preview",
    title: "Redacted preview command",
    commandTemplate:
      input.commandTemplate ??
      "deploy {{service_name}} --token {{runtime_token}}",
    tags: [],
    variables,
    ...(input.options === undefined ? {} : { options: input.options }),
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: variables
        .filter((variable) => variable.sensitivity.kind === "sensitive")
        .map((variable) => variable.name),
    }),
  });
}

describe("command redacted preview planning", () => {
  it("returns a broad safe summary without detail unless detail is explicitly requested", () => {
    const command = buildCommand({
      commandTemplate: "pnpm test -- --filter {{test_filter}}",
      variables: [
        defineVariable({
          name: "test_filter",
          defaultValue: literalVariableDefault("unit"),
        }),
      ],
    });

    const result = planCommandRedactedPreview({ command });

    expect(result.status).toBe("preview-available");
    expect(result.broadSummary).toMatchObject({
      status: "preview-available",
      commandId: "command:redacted-preview",
      variableCount: 1,
      defaultValueCount: 1,
      issueCount: 0,
      hasDetail: false,
      safeToLog: true,
    });
    expect(result.safety).toEqual({
      broadSummarySafeToLog: true,
      detailSafeToLog: false,
    });
    expect("detail" in result).toBe(false);
    expect(JSON.stringify(result)).not.toContain("unit");
    expect(JSON.stringify(result.broadSummary)).not.toContain("unit");
    expect(JSON.stringify(result.broadSummary)).not.toContain("pnpm test");
  });

  it("produces explicit redacted detail for non-sensitive defaults and sensitive provided values", () => {
    const sensitiveValue = "sample-secret-token";
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "service_name",
          defaultValue: literalVariableDefault("api"),
        }),
        defineVariable({
          name: "runtime_token",
          sensitivity: sensitiveVariableMarker({ label: "runtime token" }),
          prompt: variablePromptNeeded({ label: "Runtime token" }),
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      providedValues: { runtime_token: sensitiveValue },
      includeDetail: true,
    });

    expect(result.status).toBe("preview-available");
    expect(result.detail).toMatchObject({
      redactedRenderedCommand: `deploy api --token ${REDACTED_PREVIEW_REDACTION_MARKER}`,
      safeToLog: false,
    });
    expect(result.detail?.variables).toEqual([
      expect.objectContaining({
        variableName: "runtime_token",
        sensitivity: "sensitive",
        valueSource: "provided",
        valueState: "redacted",
        previewValue: REDACTED_PREVIEW_REDACTION_MARKER,
      }),
      expect.objectContaining({
        variableName: "service_name",
        sensitivity: "not-sensitive",
        valueSource: "literal-default",
        valueState: "available",
        previewValue: "api",
      }),
    ]);
    expect(result.broadSummary).toMatchObject({
      redactionCount: 1,
      hasDetail: true,
      safeToLog: true,
    });
    expect(JSON.stringify(result)).not.toContain(sensitiveValue);
    expect("materializedCommandText" in result).toBe(false);
  });

  it("preserves explicit empty string values distinctly in detail and broad counts", () => {
    const command = buildCommand({
      commandTemplate: "printf {{message}}",
      variables: [
        defineVariable({
          name: "message",
          prompt: variablePromptNeeded({ label: "Message" }),
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      providedValues: { message: "" },
      includeDetail: true,
    });

    expect(result.status).toBe("preview-available");
    expect(result.detail?.redactedRenderedCommand).toBe("printf ");
    expect(result.detail?.variables).toEqual([
      expect.objectContaining({
        variableName: "message",
        valueSource: "provided",
        valueState: "explicit-empty",
        previewValue: "",
      }),
    ]);
    expect(result.broadSummary.explicitEmptyValueCount).toBe(1);
  });

  it("returns unresolved-prompts without producing a fake rendered preview", () => {
    const command = buildCommand({
      variables: [
        defineVariable({
          name: "service_name",
          prompt: variablePromptNeeded({ label: "Service" }),
        }),
        defineVariable({
          name: "runtime_token",
          sensitivity: sensitiveVariableMarker(),
          prompt: variablePromptNeeded({ label: "Token" }),
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      providedValues: { service_name: "api" },
      includeDetail: true,
    });

    expect(result.status).toBe("unresolved-prompts");
    expect(result.statusCode).toBe("redacted_preview.unresolved_prompts");
    expect(result.broadSummary).toMatchObject({
      unresolvedPromptCount: 1,
      hasDetail: false,
      safeToLog: true,
    });
    expect("detail" in result).toBe(false);
  });

  it("blocks invalid and undefined placeholders with safe broad issue summaries", () => {
    const command = buildCommand({
      commandTemplate: "run {{bad-name}} {{missing_target}}",
      variables: [],
    });

    const result = planCommandRedactedPreview({
      command,
      includeDetail: true,
    });

    expect(result.status).toBe("blocked");
    expect(result.broadSummary).toMatchObject({
      issueCount: 2,
      blockingIssueCount: 2,
      hasDetail: false,
      safeToLog: true,
    });
    expect(result.broadSummary.issueCodes).toEqual([
      "command.template.variable.undefined",
      "command_template.placeholder.name.invalid",
    ]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "command_template.placeholder.name.invalid",
        safeToLog: true,
      }),
      expect.objectContaining({
        code: "command.template.variable.undefined",
        safeToLog: true,
      }),
    ]);
    expect(JSON.stringify(result.broadSummary)).not.toContain("bad-name");
  });

  it("sanitizes dynamic provided-value paths in broad issue summaries", () => {
    const command = buildCommand({
      commandTemplate: "deploy {{prod_password}}",
      variables: [
        defineVariable({
          name: "prod_password",
          prompt: variablePromptNeeded(),
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      providedValues: { prod_password: 123 },
      includeDetail: true,
    });

    expect(result.status).toBe("blocked");
    expect(result.statusCode).toBe("redacted_preview.blocked");
    expect(result.broadSummary.issueCodes).toEqual([
      "redacted_preview.provided_value.type",
    ]);
    expect(JSON.stringify(result.broadSummary)).not.toContain("prod_password");
    expect(JSON.stringify(result.issues)).not.toContain("prod_password");
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "redacted_preview.provided_value.type",
        safeToLog: true,
        path: expect.stringMatching(/^\$\.providedValues(\.<name>)?$/),
      }),
    ]);
  });

  it("renders escaped literal placeholders as literal double-brace text", () => {
    const command = buildCommand({
      commandTemplate: "echo {{{{service_name}}}} then {{service_name}}",
      variables: [
        defineVariable({
          name: "service_name",
          defaultValue: literalVariableDefault("api"),
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      includeDetail: true,
    });

    expect(result.status).toBe("preview-available");
    expect(result.detail?.redactedRenderedCommand).toBe(
      "echo {{service_name}} then api",
    );
  });

  it("includes structural option detail without rendering options into command text", () => {
    const command = buildCommand({
      commandTemplate: "pnpm test",
      options: [
        defineBooleanOption({
          id: "watch_mode",
          label: "Watch mode",
          prompt: optionPromptNeeded({ label: "Enable watch mode?" }),
          defaultValue: booleanOptionDefault(false),
        }),
        defineChoiceOption({
          id: "test_scope",
          label: "Test scope",
          choices: [
            defineOptionChoice({ id: "unit", label: "Unit" }),
            defineOptionChoice({ id: "smoke", label: "Smoke" }),
          ],
          defaultValue: choiceOptionDefault("smoke"),
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      optionSelections: { watch_mode: false },
      includeDetail: true,
    });

    expect(result.status).toBe("preview-available");
    expect(result.detail?.redactedRenderedCommand).toBe("pnpm test");
    expect(result.detail?.options).toEqual([
      expect.objectContaining({
        optionId: "watch_mode",
        type: "boolean",
        valueSource: "provided",
        valueState: "explicit-false",
        selectedValue: false,
      }),
      expect.objectContaining({
        optionId: "test_scope",
        type: "choice",
        valueSource: "default",
        valueState: "available",
        selectedValue: "smoke",
        choiceLabel: "Smoke",
      }),
    ]);
    expect(JSON.stringify(result)).not.toContain("--watch");
    expect(JSON.stringify(result)).not.toContain("materializedCommandText");
  });

  it("treats missing prompt-needed option selections as unresolved prompts", () => {
    const command = buildCommand({
      commandTemplate: "pnpm test",
      options: [
        defineBooleanOption({
          id: "watch_mode",
          prompt: optionPromptNeeded({ label: "Enable watch mode?" }),
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      includeDetail: true,
    });

    expect(result.status).toBe("unresolved-prompts");
    expect(result.broadSummary.unresolvedPromptCount).toBe(1);
    expect("detail" in result).toBe(false);
  });

  it("blocks invalid option selections without shell, clipboard, or storage behavior", () => {
    const command = buildCommand({
      commandTemplate: "pnpm test",
      options: [
        defineChoiceOption({
          id: "test_scope",
          prompt: optionPromptNeeded({ label: "Choose test scope" }),
          choices: [defineOptionChoice({ id: "unit" })],
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      optionSelections: { test_scope: "integration" },
      includeDetail: true,
    });

    expect(result.status).toBe("blocked");
    expect(result.broadSummary.issueCodes).toEqual([
      "redacted_preview.option_selection.choice_unknown",
    ]);
    expect(JSON.stringify(result)).not.toContain("clipboard");
    expect(JSON.stringify(result)).not.toContain("shell");
  });

  it("sanitizes dynamic option-selection paths in broad issue summaries", () => {
    const command = buildCommand({
      commandTemplate: "deploy",
      options: [
        defineChoiceOption({
          id: "deploy_environment",
          prompt: optionPromptNeeded({ label: "Choose environment" }),
          choices: [defineOptionChoice({ id: "production" })],
        }),
      ],
    });

    const result = planCommandRedactedPreview({
      command,
      optionSelections: { deploy_environment: "staging" },
      includeDetail: true,
    });

    expect(result.status).toBe("blocked");
    expect(result.statusCode).toBe("redacted_preview.blocked");
    expect(result.broadSummary.issueCodes).toEqual([
      "redacted_preview.option_selection.choice_unknown",
    ]);
    expect(JSON.stringify(result.broadSummary)).not.toContain(
      "deploy_environment",
    );
    expect(JSON.stringify(result.issues)).not.toContain("deploy_environment");
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "redacted_preview.option_selection.choice_unknown",
        safeToLog: true,
        path: expect.stringMatching(/^\$\.optionSelections(\.<optionId>)?$/),
      }),
    ]);
    expect(result.broadSummary.safeToLog).toBe(true);
  });

  it("blocks malformed option definitions instead of ignoring them", () => {
    const command = {
      ...buildCommand({ commandTemplate: "pnpm test" }),
      options: [{ id: "bad_option" }],
    } as unknown as CommandRecord;

    const result = planCommandRedactedPreview({ command });

    expect(result.status).toBe("blocked");
    expect(result.broadSummary.issueCodes).toEqual(
      expect.arrayContaining([
        "option.type.type",
        "option_prompt.type",
        "option_sensitivity.type",
        "redacted_preview.option.type",
      ]),
    );
    expect("detail" in result).toBe(false);
  });
});
