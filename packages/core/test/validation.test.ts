import { describe, expect, it } from "vitest";

import {
  associateWorkspace,
  booleanOptionDefault,
  choiceOptionDefault,
  defineBaselineEnvironment,
  defineBooleanOption,
  defineChoiceOption,
  defineCommand,
  defineCommandLibrary,
  defineCommandSensitivityMetadata,
  defineCopyIntent,
  defineCustomEnvironment,
  defineEnvironmentSource,
  defineImportExportBundlePlaceholder,
  defineLocalStorageReference,
  defineOptionChoice,
  defineRunIntent,
  defineSafetyClassification,
  defineSafetyMetadata,
  defineTag,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  mergeValidationResults,
  noVariableDefault,
  optionPromptNeeded,
  secretReferenceVariableDefault,
  sensitiveVariableMarker,
  validateCommandLibrary,
  validateCommandRecord,
  validateCopyIntent,
  validateEnvironmentMetadata,
  validateEnvironmentSource,
  validateImportExportBundlePlaceholder,
  validateLocalStorageReference,
  validateOptionDefinition,
  validateRunIntent,
  validateSafetyMetadata,
  validateTag,
  validateVariableDefinition,
  validateWorkspace,
  validationResultFromIssues,
  validValidationResult,
  variablePromptNeeded,
} from "@commandary/core";
import type { VariableDefaultValue } from "@commandary/core";

function buildValidFixtures() {
  const workspace = defineWorkspace({
    id: "workspace:web-app",
    name: "Web App",
    context: "project repository",
  });
  const tag = defineTag({ id: "tag:test", label: "testing" });
  const environment = defineBaselineEnvironment("development");
  const customEnvironment = defineCustomEnvironment("qa-review", {
    description: "Project review environment.",
  });
  const environmentSource = defineEnvironmentSource({
    id: "source:manual",
    kind: "user-provided",
    label: "Manual values",
  });
  const filterVariable = defineVariable({
    name: "test_filter",
    defaultValue: literalVariableDefault("smoke"),
  });
  const runtimeCredentialVariable = defineVariable({
    name: "runtime_credential",
    sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
    prompt: variablePromptNeeded({ label: "Runtime credential" }),
  });
  const watchOption = defineBooleanOption({
    id: "watch_mode",
    prompt: optionPromptNeeded({ label: "Enable watch mode?" }),
    defaultValue: booleanOptionDefault(false),
  });
  const scopeOption = defineChoiceOption({
    id: "test_scope",
    choices: [
      defineOptionChoice({ id: "unit", label: "Unit" }),
      defineOptionChoice({ id: "smoke", label: "Smoke" }),
    ],
    defaultValue: choiceOptionDefault("smoke"),
  });
  const safety = defineSafetyMetadata({
    classification: defineSafetyClassification({
      riskLevel: "unclassified",
      decision: "unclassified",
      warnings: [],
    }),
  });
  const command = defineCommand({
    id: "command:test-web-app",
    title: "Run web smoke tests",
    commandTemplate:
      "pnpm test -- --filter {{test_filter}} --token {{runtime_credential}}",
    description: "Runs a focused local test command.",
    workspace: associateWorkspace({
      workspaceId: workspace.id,
      label: workspace.name,
    }),
    tags: [tag],
    environment,
    environmentSource,
    variables: [filterVariable, runtimeCredentialVariable],
    options: [watchOption, scopeOption],
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: [runtimeCredentialVariable.name],
    }),
    safety,
  });
  const localStorage = defineLocalStorageReference({
    label: "User-owned local library",
  });
  const importExportBundle = defineImportExportBundlePlaceholder({
    description: "Portable bundle shape is intentionally deferred.",
  });
  const library = defineCommandLibrary({
    id: "library:local",
    name: "Local command library",
    commands: [command],
    workspaces: [workspace],
    tags: [tag],
    environments: [environment, customEnvironment],
    environmentSources: [environmentSource],
    localStorage,
    importExportBundle,
  });

  return {
    command,
    customEnvironment,
    environment,
    environmentSource,
    filterVariable,
    importExportBundle,
    library,
    localStorage,
    runtimeCredentialVariable,
    scopeOption,
    safety,
    tag,
    watchOption,
    workspace,
  };
}

describe("core validation model", () => {
  it("validates current domain objects through package exports", () => {
    const fixtures = buildValidFixtures();

    expect(validateWorkspace(fixtures.workspace).valid).toBe(true);
    expect(validateTag(fixtures.tag).valid).toBe(true);
    expect(validateEnvironmentMetadata(fixtures.environment).valid).toBe(true);
    expect(validateEnvironmentMetadata(fixtures.customEnvironment).valid).toBe(
      true,
    );
    expect(validateEnvironmentSource(fixtures.environmentSource).valid).toBe(
      true,
    );
    expect(validateVariableDefinition(fixtures.filterVariable).valid).toBe(true);
    expect(validateCommandRecord(fixtures.command).valid).toBe(true);
    expect(validateCommandLibrary(fixtures.library).valid).toBe(true);
    expect(validateLocalStorageReference(fixtures.localStorage).valid).toBe(
      true,
    );
    expect(
      validateImportExportBundlePlaceholder(fixtures.importExportBundle).valid,
    ).toBe(true);
  });

  it("returns structured validation issues for invalid workspace, tag, environment, and variable shapes", () => {
    const workspaceResult = validateWorkspace({
      id: " ",
      name: "",
      description: 42,
      context: false,
    });
    const tagResult = validateTag({
      id: "",
      label: " ",
      description: ["not a string"],
    });
    const environmentResult = validateEnvironmentMetadata({
      kind: "baseline",
      name: "qa",
      description: 42,
    });
    const variableResult = validateVariableDefinition({
      name: "bad-name",
      defaultValue: { kind: "literal", value: 123 },
      sensitivity: { kind: "classified", label: 7 },
      prompt: { kind: "always", label: false },
    });
    const merged = mergeValidationResults([
      workspaceResult,
      tagResult,
      environmentResult,
      variableResult,
    ]);

    expect(merged.valid).toBe(false);
    expect(merged.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "workspace.id.invalid",
          path: "$.id",
          message: expect.stringContaining("valid workspace metadata id"),
          severity: "error",
        }),
        expect.objectContaining({
          code: "tag.id.invalid",
          path: "$.id",
          message: expect.stringContaining("valid tag metadata id"),
          severity: "error",
        }),
        expect.objectContaining({
          code: "tag.label.blank",
          path: "$.label",
        }),
        expect.objectContaining({
          code: "environment.name.unsupported",
          path: "$.name",
        }),
        expect.objectContaining({
          code: "variable.name.format",
          path: "$.name",
        }),
        expect.objectContaining({
          code: "variable_default.value.type",
          path: "$.defaultValue.value",
        }),
      ]),
    );
  });

  it("validates CLI-managed variable fields, defaults, and safe issue shape", () => {
    const unsafeDefault = "RAW_DEFAULT_SENTINEL_SHOULD_NOT_LEAK";
    const validEmptyDefault = validateVariableDefinition({
      name: "empty_value",
      type: "text",
      defaultValue: { kind: "literal", value: "" },
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
      label: "Empty value",
      description: "Visible local metadata.",
    });
    const invalidName = validateVariableDefinition({
      name: "api-token",
      type: "text",
      defaultValue: { kind: "not-provided" },
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "prompt-needed" },
    });
    const invalidType = validateVariableDefinition({
      name: "deploy_target",
      type: "choice",
      defaultValue: { kind: "literal", value: "staging" },
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
    });
    const missingType = validateVariableDefinition({
      name: "deploy_target",
      defaultValue: { kind: "literal", value: "staging" },
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
    });
    const missingMarkers = validateVariableDefinition({
      name: "deploy_target",
      type: "text",
      defaultValue: { kind: "not-provided" },
    });
    const sensitiveLiteral = validateVariableDefinition({
      name: "runtime_token",
      type: "text",
      defaultValue: { kind: "literal", value: unsafeDefault },
      sensitivity: { kind: "sensitive" },
      prompt: { kind: "prompt-needed" },
    });
    const literalValueType = validateVariableDefinition({
      name: "prod_password",
      type: "text",
      defaultValue: { kind: "literal", value: 123 },
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
    });
    const unsupportedDefault = validateVariableDefinition({
      name: "deploy_target",
      type: "text",
      defaultValue: { kind: "env", value: unsafeDefault },
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
    });

    expect(validEmptyDefault.valid).toBe(true);
    expect(invalidName.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable.name.format",
          affectedId: "api-token",
          safeToLog: false,
        }),
      ]),
    );
    expect(invalidType.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable.type.unsupported",
          category: "variable",
          affectedKind: "variable",
          affectedId: "deploy_target",
          blocks: ["add-edit", "prompt-planning", "redacted-preview"],
          safeToLog: false,
        }),
        expect.objectContaining({
          code: "variable_default.variable_type.unsupported",
          affectedId: "deploy_target",
          safeToLog: false,
        }),
      ]),
    );
    expect(missingType.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable.type.type",
          path: "$.type",
          affectedId: "deploy_target",
          safeToLog: false,
        }),
      ]),
    );
    expect(missingMarkers.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_sensitivity.type",
          path: "$.sensitivity",
        }),
        expect.objectContaining({
          code: "variable_prompt.type",
          path: "$.prompt",
        }),
      ]),
    );
    expect(sensitiveLiteral.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.sensitive_literal.unsupported",
          category: "default",
          affectedKind: "variable",
          affectedId: "runtime_token",
          safeToLog: false,
        }),
      ]),
    );
    expect(literalValueType.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.value.type",
          category: "default",
          affectedId: "prod_password",
          safeToLog: false,
        }),
      ]),
    );
    expect(unsupportedDefault.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.kind.unsupported",
          category: "default",
          affectedId: "deploy_target",
          safeToLog: false,
        }),
      ]),
    );
    expect(JSON.stringify(sensitiveLiteral.issues)).not.toContain(unsafeDefault);
    expect(JSON.stringify(unsupportedDefault.issues)).not.toContain(
      unsafeDefault,
    );
  });

  it("validates secret-reference defaults for sensitive variables without exposing raw payloads", () => {
    const rawSecretSentinel = "RAW_SECRET_REFERENCE_SENTINEL_SHOULD_NOT_LEAK";
    const validSecretReference = validateVariableDefinition({
      name: "deployment_token",
      type: "text",
      defaultValue: {
        kind: "secret-reference",
        secretId: "secret:deployment_token",
        alias: "Deployment token",
        vaultId: "vault:local",
        scope: "workspace:web-app",
      },
      sensitivity: { kind: "sensitive" },
      prompt: { kind: "not-needed" },
    });
    const invalidSecretId = validateVariableDefinition({
      name: "deployment_token",
      type: "text",
      defaultValue: {
        kind: "secret-reference",
        secretId: " ",
      },
      sensitivity: { kind: "sensitive" },
      prompt: { kind: "not-needed" },
    });
    const unsafeMetadata = validateVariableDefinition({
      name: "deployment_token",
      type: "text",
      defaultValue: {
        kind: "secret-reference",
        secretId: "secret:deployment_token",
        alias: "bad\u0007alias",
        vaultId: "vault:Bad",
        scope: " ",
      },
      sensitivity: { kind: "sensitive" },
      prompt: { kind: "not-needed" },
    });
    const rawPayloadField = validateVariableDefinition({
      name: "deployment_token",
      type: "text",
      defaultValue: {
        kind: "secret-reference",
        secretId: "secret:deployment_token",
        secretValue: rawSecretSentinel,
        ciphertext: rawSecretSentinel,
      },
      sensitivity: { kind: "sensitive" },
      prompt: { kind: "not-needed" },
    });
    const unsupportedField = validateVariableDefinition({
      name: "deployment_token",
      type: "text",
      defaultValue: {
        kind: "secret-reference",
        secretId: "secret:deployment_token",
        displayColor: "red",
      },
      sensitivity: { kind: "sensitive" },
      prompt: { kind: "not-needed" },
    });
    const nonSensitiveSecretReference = validateVariableDefinition({
      name: "deployment_token",
      type: "text",
      defaultValue: {
        kind: "secret-reference",
        secretId: "secret:deployment_token",
      },
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
    });

    expect(validSecretReference.valid).toBe(true);
    expect(invalidSecretId.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.secret_reference.secret_id.blank",
          path: "$.defaultValue.secretId",
          affectedId: "deployment_token",
          safeToLog: false,
        }),
      ]),
    );
    expect(unsafeMetadata.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.secret_reference.alias.unsafe",
          path: "$.defaultValue.alias",
        }),
        expect.objectContaining({
          code: "variable_default.secret_reference.vault_id.format",
          path: "$.defaultValue.vaultId",
        }),
        expect.objectContaining({
          code: "variable_default.secret_reference.scope.blank",
          path: "$.defaultValue.scope",
        }),
      ]),
    );
    expect(rawPayloadField.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.secret_reference.raw_payload_field",
          path: "$.defaultValue.secretValue",
          safeToLog: false,
        }),
        expect.objectContaining({
          code: "variable_default.secret_reference.raw_payload_field",
          path: "$.defaultValue.ciphertext",
          safeToLog: false,
        }),
      ]),
    );
    expect(unsupportedField.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.secret_reference.field.unsupported",
          path: "$.defaultValue.displayColor",
          safeToLog: false,
        }),
      ]),
    );
    expect(nonSensitiveSecretReference.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.secret_reference.sensitivity_required",
          path: "$.defaultValue",
          affectedId: "deployment_token",
          safeToLog: false,
        }),
      ]),
    );
    expect(JSON.stringify(rawPayloadField.issues)).not.toContain(
      rawSecretSentinel,
    );
  });

  it("allows valid secret-reference defaults through command and library validation", () => {
    const variable = defineVariable({
      name: "deployment_token",
      defaultValue: secretReferenceVariableDefault({
        secretId: "secret:deployment_token",
        alias: "Deployment token",
        vaultId: "vault:local",
        scope: "workspace:web-app",
      }),
      sensitivity: sensitiveVariableMarker({ label: "stored in vault" }),
    });
    const command = defineCommand({
      id: "command:secret-reference",
      title: "Use secret reference",
      commandTemplate: "deploy --token {{deployment_token}}",
      variables: [variable],
      sensitivity: defineCommandSensitivityMetadata({
        sensitiveVariableNames: [variable.name],
      }),
    });
    const library = defineCommandLibrary({
      id: "library:secret-reference",
      name: "Secret reference library",
      commands: [command],
    });

    expect(validateCommandRecord(command).valid).toBe(true);
    expect(validateCommandLibrary(library).valid).toBe(true);
  });

  it("distinguishes stored library compatibility from command use", () => {
    const libraryWith = (defaultValue: VariableDefaultValue) =>
      defineCommandLibrary({
        id: "library:fixture",
        name: "Fixture",
        commands: [
          defineCommand({
            id: "command:fixture",
            title: "Fixture",
            commandTemplate: "example {{item}}",
            variables: [
              defineVariable({
                name: "item",
                sensitivity: sensitiveVariableMarker(),
                defaultValue,
              }),
            ],
          }),
        ],
      });

    for (const value of [noVariableDefault, literalVariableDefault("fixture")]) {
      const library = libraryWith(value);
      expect(validateCommandLibrary(library).valid).toBe(true);
      expect(validateCommandRecord(library.commands[0]).valid).toBe(false);
    }

    const invalid = libraryWith(secretReferenceVariableDefault({ secretId: " " }));
    expect(validateCommandLibrary(invalid).issues).toContainEqual(
      expect.objectContaining({
        code: "variable_default.secret_reference.secret_id.blank",
        path: "$.commands[0].variables[0].defaultValue.secretId",
      }),
    );
  });

  it("requires referenced not-needed sensitive variables to have a valid secret source", () => {
    const missingSecretSource = validateCommandRecord(
      defineCommand({
        id: "command:missing-secret-source",
        title: "Missing secret source",
        commandTemplate: "deploy --token {{deployment_token}}",
        variables: [
          defineVariable({
            name: "deployment_token",
            sensitivity: sensitiveVariableMarker({ label: "stored in vault" }),
          }),
        ],
      }),
    );
    const invalidSecretSource = validateCommandRecord({
      ...defineCommand({
        id: "command:invalid-secret-source",
        title: "Invalid secret source",
        commandTemplate: "deploy --token {{deployment_token}}",
        variables: [
          defineVariable({
            name: "deployment_token",
            sensitivity: sensitiveVariableMarker({ label: "stored in vault" }),
          }),
        ],
      }),
      variables: [
        {
          name: "deployment_token",
          type: "text",
          defaultValue: {
            kind: "secret-reference",
            secretId: "secret:Invalid",
          },
          sensitivity: { kind: "sensitive" },
          prompt: { kind: "not-needed" },
        },
      ],
    });

    expect(missingSecretSource.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.variable.prompt.not_needed.sensitive",
          path: "$.variables[0].prompt",
          affectedId: "deployment_token",
          safeToLog: false,
        }),
        expect.objectContaining({
          code: "command.variable.prompt.not_needed.default_missing",
          path: "$.variables[0].defaultValue",
          affectedId: "deployment_token",
          safeToLog: false,
        }),
      ]),
    );
    expect(invalidSecretSource.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "variable_default.secret_reference.secret_id.format",
          path: "$.variables[0].defaultValue.secretId",
        }),
        expect.objectContaining({
          code: "command.variable.prompt.not_needed.sensitive",
          path: "$.variables[0].prompt",
        }),
        expect.objectContaining({
          code: "command.variable.prompt.not_needed.default_missing",
          path: "$.variables[0].defaultValue",
        }),
      ]),
    );
  });

  it("validates command-local variable definition consistency", () => {
    const duplicateDefinitions = validateCommandRecord(
      defineCommand({
        id: "command:duplicate-vars",
        title: "Duplicate variables",
        commandTemplate: "deploy {{target}}",
        variables: [
          defineVariable({
            name: "target",
            defaultValue: literalVariableDefault("staging"),
          }),
          defineVariable({
            name: "target",
            defaultValue: literalVariableDefault("prod"),
          }),
        ],
      }),
    );
    const undefinedPlaceholder = validateCommandRecord(
      defineCommand({
        id: "command:undefined-var",
        title: "Undefined variable",
        commandTemplate: "deploy {{missing_target}}",
        variables: [],
      }),
    );
    const unusedDefinition = validateCommandRecord(
      defineCommand({
        id: "command:unused-var",
        title: "Unused variable",
        commandTemplate: "pnpm test",
        variables: [
          defineVariable({
            name: "test_filter",
            defaultValue: literalVariableDefault("unit"),
          }),
        ],
      }),
    );
    const notNeededWithoutDefault = validateCommandRecord(
      defineCommand({
        id: "command:not-needed-missing",
        title: "Missing default",
        commandTemplate: "deploy {{target}}",
        variables: [defineVariable({ name: "target" })],
      }),
    );
    const promptNeededWithDefault = validateCommandRecord(
      defineCommand({
        id: "command:prompt-default",
        title: "Prompt default",
        commandTemplate: "deploy {{target}}",
        variables: [
          defineVariable({
            name: "target",
            defaultValue: literalVariableDefault("staging"),
            prompt: variablePromptNeeded({ label: "Target" }),
          }),
        ],
      }),
    );
    const escapedLiteral = validateCommandRecord(
      defineCommand({
        id: "command:escaped-literal",
        title: "Escaped literal",
        commandTemplate: "echo {{{{target}}}} then {{target}}",
        variables: [
          defineVariable({
            name: "target",
            defaultValue: literalVariableDefault("staging"),
          }),
        ],
      }),
    );

    expect(duplicateDefinitions.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.variable.name.duplicate",
          affectedId: "target",
          safeToLog: false,
        }),
      ]),
    );
    expect(undefinedPlaceholder.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.template.variable.undefined",
          affectedId: "missing_target",
          safeToLog: false,
        }),
      ]),
    );
    expect(unusedDefinition.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.variable.unused",
          affectedId: "test_filter",
        }),
      ]),
    );
    expect(notNeededWithoutDefault.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.variable.prompt.not_needed.default_missing",
          affectedId: "target",
        }),
      ]),
    );
    expect(promptNeededWithDefault.valid).toBe(true);
    expect(escapedLiteral.valid).toBe(true);
  });

  it("validates command-local option definitions, defaults, and prompt requirements", () => {
    const unsafeDefault = "RAW_OPTION_DEFAULT_SENTINEL_SHOULD_NOT_LEAK";
    const explicitFalseBoolean = validateOptionDefinition(
      defineBooleanOption({
        id: "watch_mode",
        defaultValue: booleanOptionDefault(false),
      }),
    );
    const invalidBooleanDefault = validateOptionDefinition({
      id: "watch_mode",
      type: "boolean",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
      defaultValue: { kind: "boolean", value: unsafeDefault },
    });
    const missingBooleanDefault = validateOptionDefinition({
      id: "watch_mode",
      type: "boolean",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
      defaultValue: { kind: "not-provided" },
    });
    const invalidPrompt = validateOptionDefinition({
      id: "watch_mode",
      type: "boolean",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "always" },
      defaultValue: { kind: "boolean", value: true },
    });
    const emptyChoices = validateOptionDefinition({
      id: "test_scope",
      type: "choice",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "prompt-needed" },
      defaultValue: { kind: "not-provided" },
      choices: [],
    });
    const duplicateChoiceIds = validateOptionDefinition({
      id: "test_scope",
      type: "choice",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "prompt-needed" },
      defaultValue: { kind: "not-provided" },
      choices: [{ id: "unit" }, { id: "unit" }],
    });
    const missingChoiceDefault = validateOptionDefinition({
      id: "test_scope",
      type: "choice",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "not-needed" },
      defaultValue: { kind: "choice", choiceId: "integration" },
      choices: [{ id: "unit" }],
    });
    const duplicateOptions = validateCommandRecord(
      defineCommand({
        id: "command:duplicate-options",
        title: "Duplicate options",
        commandTemplate: "pnpm test",
        options: [
          defineBooleanOption({
            id: "watch_mode",
            defaultValue: booleanOptionDefault(false),
          }),
          defineBooleanOption({
            id: "watch_mode",
            defaultValue: booleanOptionDefault(true),
          }),
        ],
      }),
    );
    const invalidOptionLibrary = validateCommandLibrary({
      ...buildValidFixtures().library,
      commands: [
        {
          ...buildValidFixtures().command,
          options: [
            {
              id: "bad-option",
              type: "boolean",
              sensitivity: { kind: "not-sensitive" },
              prompt: { kind: "not-needed" },
              defaultValue: { kind: "not-provided" },
            },
          ],
        },
      ],
    });

    expect(explicitFalseBoolean.valid).toBe(true);
    expect(invalidBooleanDefault.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "option_default.boolean.value.type",
          path: "$.defaultValue.value",
          category: "default",
          affectedKind: "option",
          affectedId: "watch_mode",
          safeToLog: false,
        }),
      ]),
    );
    expect(missingBooleanDefault.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "option.prompt.not_needed.default_missing",
          path: "$.defaultValue",
          category: "promptRequirement",
          affectedId: "watch_mode",
        }),
      ]),
    );
    expect(invalidPrompt.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "option_prompt.kind.unsupported",
          path: "$.prompt.kind",
          category: "promptRequirement",
          affectedKind: "option",
          affectedId: "watch_mode",
        }),
      ]),
    );
    expect(emptyChoices.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "option.choices.empty",
          path: "$.choices",
          affectedId: "test_scope",
        }),
      ]),
    );
    expect(duplicateChoiceIds.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "option.choice.id.duplicate",
          path: "$.choices[1].id",
          affectedKind: "choice",
          affectedId: "unit",
        }),
      ]),
    );
    expect(missingChoiceDefault.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "option_default.choice_id.unknown",
          path: "$.defaultValue.choiceId",
          category: "default",
          affectedKind: "option",
          affectedId: "test_scope",
        }),
      ]),
    );
    expect(duplicateOptions.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command.option.id.duplicate",
          path: "$.options[1].id",
          affectedId: "watch_mode",
          safeToLog: false,
        }),
      ]),
    );
    expect(invalidOptionLibrary.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "option.id.format",
          path: "$.commands[0].options[0].id",
          affectedId: "bad-option",
          safeToLog: false,
        }),
      ]),
    );
    expect(JSON.stringify(invalidBooleanDefault.issues)).not.toContain(
      unsafeDefault,
    );
  });

  it("validates command records without shell parsing, risk detection, or variable resolution", () => {
    const fixtures = buildValidFixtures();
    const invalidCommand = {
      ...fixtures.command,
      id: "",
      title: " ",
      commandTemplate: "",
      description: 123,
      workspace: { workspaceId: "", label: false },
      tags: [{ id: "", label: "" }],
      environment: { kind: "custom", name: "" },
      environmentSource: { id: "environment:manual", kind: "unsupported" },
      variables: [
        {
          name: "invalid-name",
          defaultValue: { kind: "not-provided" },
          sensitivity: { kind: "not-sensitive" },
          prompt: { kind: "not-needed" },
        },
      ],
      sensitivity: defineCommandSensitivityMetadata({
        sensitiveVariableNames: ["missing_variable"],
      }),
      safety: {
        classification: {
          riskLevel: "extreme",
          decision: "execute-now",
          warnings: [
            {
              code: "",
              message: "",
              riskLevel: "extreme",
            },
          ],
        },
      },
    };

    const result = validateCommandRecord(invalidCommand);

    expect(result.valid).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "command.id.required", path: "$.id" }),
        expect.objectContaining({
          code: "command.commandTemplate.required",
          path: "$.commandTemplate",
        }),
        expect.objectContaining({
          code: "workspace.association.workspace_id.invalid",
          path: "$.workspace.workspaceId",
        }),
        expect.objectContaining({
          code: "command_sensitivity.variable_name.missing",
          path: "$.sensitivity.sensitiveVariableNames[0]",
        }),
        expect.objectContaining({
          code: "safety_classification.riskLevel.unsupported",
          path: "$.safety.classification.riskLevel",
        }),
      ]),
    );
  });

  it("validates command library composition and placeholder shapes only", () => {
    const fixtures = buildValidFixtures();
    const invalidLibrary = {
      ...fixtures.library,
      id: "",
      name: " ",
      commands: [{ ...fixtures.command, id: "" }],
      workspaces: [{ id: "", name: "" }],
      tags: [{ id: "", label: "" }],
      environments: [{ kind: "baseline", name: "qa" }],
      environmentSources: [{ id: "environment:manual", kind: "unsupported" }],
      localStorage: {
        kind: "file-path",
        ownership: "shared",
        label: 5,
      },
      importExportBundle: {
        kind: "import-export-bundle",
        format: "json",
        ownership: "portable-user-owned",
        includesSafetyMetadata: "yes",
        includesSensitivityMarkers: true,
      },
    };

    const result = validateCommandLibrary(invalidLibrary);

    expect(result.valid).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "command_library.id.required",
          path: "$.id",
        }),
        expect.objectContaining({
          code: "command.id.required",
          path: "$.commands[0].id",
        }),
        expect.objectContaining({
          code: "local_storage.kind.unsupported",
          path: "$.localStorage.kind",
        }),
        expect.objectContaining({
          code: "import_export.format.unsupported",
          path: "$.importExportBundle.format",
        }),
        expect.objectContaining({
          code: "import_export.includesSafetyMetadata.type",
          path: "$.importExportBundle.includesSafetyMetadata",
        }),
      ]),
    );
  });

  it("validates copy and run intents as data without executing, shell checks, or clipboard behavior", () => {
    const fixtures = buildValidFixtures();
    const copyIntent = defineCopyIntent({
      commandId: fixtures.command.id,
      environmentSource: fixtures.environmentSource,
    });
    const runIntent = defineRunIntent({
      commandId: fixtures.command.id,
      workspaceId: fixtures.workspace.id,
      environmentSource: fixtures.environmentSource,
      executionContext: {
        shell: "user-selected shell",
        workingDirectory: "visible workspace root",
      },
    });
    const invalidRunIntent = {
      kind: "run",
      commandId: "",
      workspaceId: "",
      environmentSource: { id: "environment:manual", kind: "unsupported" },
      executionContext: { shell: 7, workingDirectory: false },
    };
    const invalidCopyIntent = {
      kind: "copy",
      commandId: "",
      materializeSensitiveValues: "yes",
    };
    const missingMaterializationMarkerCopyIntent = {
      kind: "copy",
      commandId: fixtures.command.id,
    };

    expect(validateCopyIntent(copyIntent).valid).toBe(true);
    expect(copyIntent.materializeSensitiveValues).toBe(false);
    expect(validateCopyIntent(invalidCopyIntent).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "copy_intent.commandId.required",
          path: "$.commandId",
        }),
        expect.objectContaining({
          code: "copy_intent.materializeSensitiveValues.type",
          path: "$.materializeSensitiveValues",
        }),
      ]),
    );
    expect(
      validateCopyIntent(missingMaterializationMarkerCopyIntent).issues,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "copy_intent.materializeSensitiveValues.type",
          path: "$.materializeSensitiveValues",
        }),
      ]),
    );
    expect(validateRunIntent(runIntent).valid).toBe(true);
    expect(validateRunIntent(invalidRunIntent).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "run_intent.commandId.required",
          path: "$.commandId",
        }),
        expect.objectContaining({
          code: "run_intent.workspaceId.required",
          path: "$.workspaceId",
        }),
        expect.objectContaining({
          code: "run_execution_context.shell.type",
          path: "$.executionContext.shell",
        }),
      ]),
    );
  });

  it("validates safety metadata shape without classifying risk", () => {
    const validSafety = defineSafetyMetadata({
      classification: defineSafetyClassification({
        riskLevel: "low",
        decision: "requires-confirmation",
        warnings: [
          {
            code: "manual-review",
            message: "Review before running.",
            riskLevel: "low",
          },
        ],
      }),
      notes: "Classification supplied by another layer.",
    });
    const invalidSafety = {
      classification: {
        riskLevel: "extreme",
        decision: "auto-run",
        warnings: [
          {
            code: "",
            message: 5,
            riskLevel: "extreme",
          },
        ],
      },
      notes: false,
    };

    expect(validateSafetyMetadata(validSafety).valid).toBe(true);
    expect(validateSafetyMetadata(invalidSafety).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "safety_classification.riskLevel.unsupported",
          path: "$.classification.riskLevel",
        }),
        expect.objectContaining({
          code: "safety_classification.decision.unsupported",
          path: "$.classification.decision",
        }),
        expect.objectContaining({
          code: "safety_warning.message.type",
          path: "$.classification.warnings[0].message",
        }),
      ]),
    );
  });

  it("keeps sensitive variable fixtures free of raw secret values", () => {
    const { runtimeCredentialVariable } = buildValidFixtures();

    expect(runtimeCredentialVariable.defaultValue).toEqual({
      kind: "not-provided",
    });
    expect(Object.keys(runtimeCredentialVariable.defaultValue)).toEqual(["kind"]);
  });

  it("returns shallow-frozen validation result data", () => {
    const validResult = validValidationResult();
    const invalidResult = validationResultFromIssues([
      {
        code: "workspace.id.invalid",
        path: "$.id",
        message: "Workspace id must be a valid workspace metadata id.",
      },
    ]);

    expect(Object.isFrozen(validResult)).toBe(true);
    expect(Object.isFrozen(validResult.issues)).toBe(true);
    expect(Object.isFrozen(invalidResult)).toBe(true);
    expect(Object.isFrozen(invalidResult.issues)).toBe(true);
    expect(Object.isFrozen(invalidResult.issues[0])).toBe(true);
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.issues[0]).toEqual(
      expect.objectContaining({
        code: "workspace.id.invalid",
        path: "$.id",
        severity: "error",
      }),
    );
  });
});
