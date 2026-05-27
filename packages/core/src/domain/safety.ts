export type SafetyRiskLevel =
  | "unclassified"
  | "low"
  | "medium"
  | "high"
  | "critical";

export type SafetyDecisionState =
  | "unclassified"
  | "allowed"
  | "requires-confirmation"
  | "blocked";

export interface SafetyWarningMetadata {
  readonly code: string;
  readonly message: string;
  readonly riskLevel: SafetyRiskLevel;
}

export interface SafetyClassification {
  readonly riskLevel: SafetyRiskLevel;
  readonly decision: SafetyDecisionState;
  readonly warnings: readonly SafetyWarningMetadata[];
}

export interface SafetyClassificationInput {
  readonly riskLevel?: SafetyRiskLevel;
  readonly decision?: SafetyDecisionState;
  readonly warnings?: readonly SafetyWarningMetadata[];
}

export interface SafetyMetadata {
  readonly classification: SafetyClassification;
  readonly notes?: string;
}

export interface SafetyMetadataInput {
  readonly classification?: SafetyClassification;
  readonly notes?: string;
}

export function defineSafetyClassification(
  input: SafetyClassificationInput = {},
): SafetyClassification {
  return {
    riskLevel: input.riskLevel ?? "unclassified",
    decision: input.decision ?? "unclassified",
    warnings: [...(input.warnings ?? [])],
  };
}

export function defineSafetyMetadata(
  input: SafetyMetadataInput = {},
): SafetyMetadata {
  return {
    classification: input.classification ?? defineSafetyClassification(),
    ...(input.notes === undefined ? {} : { notes: input.notes }),
  };
}
