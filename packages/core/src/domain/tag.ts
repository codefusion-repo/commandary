export type TagId = string;

export interface Tag {
  readonly id: TagId;
  readonly label: string;
  readonly description?: string;
}

export interface TagInput {
  readonly id: TagId;
  readonly label: string;
  readonly description?: string;
}

export function defineTag(input: TagInput): Tag {
  return {
    id: input.id,
    label: input.label,
    ...(input.description === undefined ? {} : { description: input.description }),
  };
}
