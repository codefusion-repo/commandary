export interface ImportExportBundlePlaceholder {
  readonly kind: "import-export-bundle";
  readonly format: "deferred";
  readonly ownership: "portable-user-owned";
  readonly includesSafetyMetadata: boolean;
  readonly includesSensitivityMarkers: boolean;
  readonly description?: string;
}

export interface ImportExportBundlePlaceholderInput {
  readonly includesSafetyMetadata?: boolean;
  readonly includesSensitivityMarkers?: boolean;
  readonly description?: string;
}

export function defineImportExportBundlePlaceholder(
  input: ImportExportBundlePlaceholderInput = {},
): ImportExportBundlePlaceholder {
  return {
    kind: "import-export-bundle",
    format: "deferred",
    ownership: "portable-user-owned",
    includesSafetyMetadata: input.includesSafetyMetadata ?? true,
    includesSensitivityMarkers: input.includesSensitivityMarkers ?? true,
    ...(input.description === undefined ? {} : { description: input.description }),
  };
}
