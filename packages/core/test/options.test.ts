import { describe, expect, it } from "vitest";

import {
  booleanOptionDefault,
  choiceOptionDefault,
  defineBooleanOption,
  defineChoiceOption,
  defineCommand,
  defineOptionChoice,
  noOptionDefault,
  optionPromptNeeded,
} from "@commandary/core";

describe("command option definitions", () => {
  it("constructs deterministic non-sensitive boolean option definitions", () => {
    const option = defineBooleanOption({
      id: "watch_mode",
      label: "Watch mode",
      description: "Keep the command running for local feedback.",
      prompt: optionPromptNeeded({ label: "Enable watch mode?" }),
      defaultValue: booleanOptionDefault(false),
    });

    expect(option).toEqual({
      id: "watch_mode",
      type: "boolean",
      label: "Watch mode",
      description: "Keep the command running for local feedback.",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "prompt-needed", label: "Enable watch mode?" },
      defaultValue: { kind: "boolean", value: false },
    });
    expect(option.defaultValue).not.toEqual(noOptionDefault);
    expect("render" in option).toBe(false);
    expect("variableName" in option).toBe(false);
    expect("selectedValue" in option).toBe(false);
  });

  it("preserves absent boolean defaults as distinct from explicit false", () => {
    const absent = defineBooleanOption({ id: "watch_mode" });
    const explicitFalse = defineBooleanOption({
      id: "watch_mode",
      defaultValue: booleanOptionDefault(false),
    });

    expect(absent.defaultValue).toEqual({ kind: "not-provided" });
    expect(explicitFalse.defaultValue).toEqual({
      kind: "boolean",
      value: false,
    });
  });

  it("constructs choice options with stable choices and safe metadata", () => {
    const choices = [
      defineOptionChoice({
        id: "unit",
        label: "Unit",
        description: "Run unit test scope.",
      }),
      defineOptionChoice({ id: "smoke", label: "Smoke" }),
    ];
    const option = defineChoiceOption({
      id: "test_scope",
      label: "Test scope",
      prompt: optionPromptNeeded({ label: "Choose test scope" }),
      choices,
      defaultValue: choiceOptionDefault("smoke"),
    });

    expect(option).toEqual({
      id: "test_scope",
      type: "choice",
      label: "Test scope",
      sensitivity: { kind: "not-sensitive" },
      prompt: { kind: "prompt-needed", label: "Choose test scope" },
      defaultValue: { kind: "choice", choiceId: "smoke" },
      choices,
    });
    expect(option.choices).not.toBe(choices);
    expect("commandTemplate" in option).toBe(false);
    expect("materializedCommandText" in option).toBe(false);
  });

  it("rejects choice defaults that do not reference declared choices", () => {
    expect(() =>
      defineChoiceOption({
        id: "test_scope",
        choices: [defineOptionChoice({ id: "unit" })],
        defaultValue: choiceOptionDefault("integration"),
      }),
    ).toThrow("Choice option default must reference a declared choice id.");
  });

  it("rejects empty and duplicate choice metadata at construction", () => {
    expect(() =>
      defineChoiceOption({
        id: "test_scope",
        choices: [],
      }),
    ).toThrow("Choice options require at least one declared choice.");

    expect(() =>
      defineChoiceOption({
        id: "test_scope",
        choices: [
          defineOptionChoice({ id: "unit" }),
          defineOptionChoice({ id: "unit" }),
        ],
      }),
    ).toThrow("Choice option choices must use unique ids.");
  });

  it("keeps options as command-local metadata without rendering or selection collection", () => {
    const booleanOption = defineBooleanOption({
      id: "watch_mode",
      defaultValue: booleanOptionDefault(true),
    });
    const choiceOption = defineChoiceOption({
      id: "test_scope",
      choices: [
        defineOptionChoice({ id: "unit" }),
        defineOptionChoice({ id: "smoke" }),
      ],
    });
    const inputOptions = [booleanOption, choiceOption];
    const command = defineCommand({
      id: "command:test",
      title: "Run tests",
      commandTemplate: "pnpm test",
      options: inputOptions,
    });

    expect(command.options).toEqual(inputOptions);
    expect(command.options).not.toBe(inputOptions);
    expect(command.commandTemplate).toBe("pnpm test");
    expect(JSON.stringify(command)).not.toContain("--watch");
    expect(JSON.stringify(command)).not.toContain("materializedCommandText");
    expect(JSON.stringify(command)).not.toContain("selectedValue");
  });
});
