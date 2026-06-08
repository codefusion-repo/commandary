export type OptionId = string;

export type OptionChoiceId = string;

export type OptionType = "boolean" | "choice";

export interface NoOptionDefault {
  readonly kind: "not-provided";
}

export interface BooleanOptionDefault {
  readonly kind: "boolean";
  readonly value: boolean;
}

export interface ChoiceOptionDefault {
  readonly kind: "choice";
  readonly choiceId: OptionChoiceId;
}

export type BooleanOptionDefaultValue =
  | NoOptionDefault
  | BooleanOptionDefault;

export type ChoiceOptionDefaultValue = NoOptionDefault | ChoiceOptionDefault;

export type OptionDefaultValue =
  | BooleanOptionDefaultValue
  | ChoiceOptionDefaultValue;

export interface NotSensitiveOptionMarker {
  readonly kind: "not-sensitive";
}

export interface OptionPromptNotNeeded {
  readonly kind: "not-needed";
}

export interface OptionPromptNeeded {
  readonly kind: "prompt-needed";
  readonly label?: string;
}

export type OptionPromptRequirement =
  | OptionPromptNotNeeded
  | OptionPromptNeeded;

export interface OptionChoiceDefinition {
  readonly id: OptionChoiceId;
  readonly label?: string;
  readonly description?: string;
}

export interface OptionChoiceDefinitionInput {
  readonly id: OptionChoiceId;
  readonly label?: string;
  readonly description?: string;
}

export interface OptionPromptNeededInput {
  readonly label?: string;
}

export interface BaseOptionDefinition {
  readonly id: OptionId;
  readonly type: OptionType;
  readonly label?: string;
  readonly description?: string;
  readonly sensitivity: NotSensitiveOptionMarker;
  readonly prompt: OptionPromptRequirement;
  readonly defaultValue: OptionDefaultValue;
}

export interface BooleanOptionDefinition extends BaseOptionDefinition {
  readonly type: "boolean";
  readonly defaultValue: BooleanOptionDefaultValue;
}

export interface ChoiceOptionDefinition extends BaseOptionDefinition {
  readonly type: "choice";
  readonly choices: readonly OptionChoiceDefinition[];
  readonly defaultValue: ChoiceOptionDefaultValue;
}

export type OptionDefinition =
  | BooleanOptionDefinition
  | ChoiceOptionDefinition;

export interface BaseOptionDefinitionInput {
  readonly id: OptionId;
  readonly label?: string;
  readonly description?: string;
  readonly prompt?: OptionPromptRequirement;
}

export interface BooleanOptionDefinitionInput
  extends BaseOptionDefinitionInput {
  readonly type?: "boolean";
  readonly defaultValue?: BooleanOptionDefaultValue;
}

export interface ChoiceOptionDefinitionInput extends BaseOptionDefinitionInput {
  readonly type?: "choice";
  readonly choices: readonly OptionChoiceDefinition[];
  readonly defaultValue?: ChoiceOptionDefaultValue;
}

export const noOptionDefault = {
  kind: "not-provided",
} as const satisfies NoOptionDefault;

export const notSensitiveOption = {
  kind: "not-sensitive",
} as const satisfies NotSensitiveOptionMarker;

export const optionPromptNotNeeded = {
  kind: "not-needed",
} as const satisfies OptionPromptNotNeeded;

export function booleanOptionDefault(value: boolean): BooleanOptionDefault {
  return {
    kind: "boolean",
    value,
  };
}

export function choiceOptionDefault(
  choiceId: OptionChoiceId,
): ChoiceOptionDefault {
  return {
    kind: "choice",
    choiceId,
  };
}

export function optionPromptNeeded(
  input: OptionPromptNeededInput = {},
): OptionPromptNeeded {
  return {
    kind: "prompt-needed",
    ...(input.label === undefined ? {} : { label: input.label }),
  };
}

export function defineOptionChoice(
  input: OptionChoiceDefinitionInput,
): OptionChoiceDefinition {
  return {
    id: input.id,
    ...(input.label === undefined ? {} : { label: input.label }),
    ...(input.description === undefined ? {} : { description: input.description }),
  };
}

export function defineBooleanOption(
  input: BooleanOptionDefinitionInput,
): BooleanOptionDefinition {
  return {
    id: input.id,
    type: "boolean",
    ...(input.label === undefined ? {} : { label: input.label }),
    ...(input.description === undefined ? {} : { description: input.description }),
    sensitivity: notSensitiveOption,
    prompt: input.prompt ?? optionPromptNotNeeded,
    defaultValue: input.defaultValue ?? noOptionDefault,
  };
}

export function defineChoiceOption(
  input: ChoiceOptionDefinitionInput,
): ChoiceOptionDefinition {
  assertChoiceOptionInvariants(input);

  return {
    id: input.id,
    type: "choice",
    ...(input.label === undefined ? {} : { label: input.label }),
    ...(input.description === undefined ? {} : { description: input.description }),
    sensitivity: notSensitiveOption,
    prompt: input.prompt ?? optionPromptNotNeeded,
    defaultValue: input.defaultValue ?? noOptionDefault,
    choices: [...input.choices],
  };
}

function assertChoiceOptionInvariants(
  input: ChoiceOptionDefinitionInput,
): void {
  if (input.choices.length === 0) {
    throw new RangeError("Choice options require at least one declared choice.");
  }

  const choiceIds = new Set<OptionChoiceId>();
  input.choices.forEach((choice) => {
    if (choiceIds.has(choice.id)) {
      throw new RangeError("Choice option choices must use unique ids.");
    }
    choiceIds.add(choice.id);
  });

  if (
    input.defaultValue?.kind === "choice" &&
    !choiceIds.has(input.defaultValue.choiceId)
  ) {
    throw new RangeError(
      "Choice option default must reference a declared choice id.",
    );
  }
}
