export type LocalStorageOwnership = "local-user-owned";

export interface LocalStorageReference {
  readonly kind: "local-storage-reference";
  readonly ownership: LocalStorageOwnership;
  readonly label?: string;
  readonly description?: string;
}

export interface LocalStorageReferenceInput {
  readonly label?: string;
  readonly description?: string;
}

export function defineLocalStorageReference(
  input: LocalStorageReferenceInput = {},
): LocalStorageReference {
  return {
    kind: "local-storage-reference",
    ownership: "local-user-owned",
    ...(input.label === undefined ? {} : { label: input.label }),
    ...(input.description === undefined ? {} : { description: input.description }),
  };
}
