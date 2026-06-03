import type {
  CommandLibrary,
  CommandRecord,
  MetadataReferentialIntegrityIssue,
  MetadataReferentialIntegrityIssueCode,
  WorkspaceMetadataView,
  EnvironmentSourceMetadataView,
} from "@commandary/core";
import {
  createCommandMetadataSummary,
  createEnvironmentSourceMetadataView,
  createWorkspaceMetadataView,
  validateMetadataReferentialIntegrity,
} from "@commandary/core";

export interface CommandSummaryOutputResult {
  readonly ok: true;
  readonly lines: readonly string[];
}

export interface InvalidCommandSummaryOutputResult {
  readonly ok: false;
  readonly issueCode: string;
  readonly unresolvedReference: boolean;
}

export type CommandSummaryOutput =
  | CommandSummaryOutputResult
  | InvalidCommandSummaryOutputResult;

export function createCommandSummaryOutput(
  library: CommandLibrary,
  command: CommandRecord,
): CommandSummaryOutput {
  const selectedReferenceIssue = validateMetadataReferentialIntegrity(
    library,
  ).issues.find((issue) =>
    isSelectedMissingMetadataReferenceIssue(issue, command.id)
  );

  if (selectedReferenceIssue !== undefined) {
    return {
      ok: false,
      issueCode: selectedReferenceIssue.code,
      unresolvedReference: true,
    };
  }

  const metadata = createCommandMetadataSummary(command);
  if (!metadata.valid) {
    return {
      ok: false,
      issueCode: metadata.issues[0]?.code ?? "metadata_view.command.invalid",
      unresolvedReference: false,
    };
  }

  const summary = metadata.view;
  const hasMetadata =
    summary.workspace !== null ||
    summary.tags.length > 0 ||
    summary.environment !== null ||
    summary.environmentSource !== null;
  const lines = [`- ${command.id} - ${command.title}`];

  if (!hasMetadata) {
    lines.push("  Metadata: none");
    return { ok: true, lines };
  }

  if (summary.workspace !== null) {
    const workspaceView = findWorkspaceView(library, summary.workspace.id);
    lines.push(
      workspaceView === undefined
        ? `  Workspace: ${summary.workspace.id}`
        : `  Workspace: ${summary.workspace.id} (${workspaceView.summary.name})`,
    );
  }

  if (summary.tags.length > 0) {
    lines.push(
      `  Tags: ${
        summary.tags.map((tag) => `${tag.id} (${tag.label})`).join(", ")
      }`,
    );
  }

  if (summary.environment !== null) {
    lines.push(
      `  Environment: ${summary.environment.id} (${summary.environment.name}, ${summary.environment.kind}${
        summary.environment.productionLike
          ? ", production-like advisory"
          : ""
      })`,
    );
  }

  if (summary.environmentSource !== null) {
    const sourceView = findEnvironmentSourceView(
      library,
      summary.environmentSource.id,
    );
    const safeLabel =
      sourceView?.summary.label !== undefined &&
        isSafeEnvironmentSourceLabelForSummary(sourceView.summary.label)
        ? `, ${sourceView.summary.label}`
        : "";
    lines.push(
      `  Environment source: ${summary.environmentSource.id} (${summary.environmentSource.kind}${safeLabel})`,
    );
  }

  return { ok: true, lines };
}

function findWorkspaceView(
  library: CommandLibrary,
  workspaceId: string,
): WorkspaceMetadataView | undefined {
  for (const workspace of library.workspaces) {
    const view = createWorkspaceMetadataView(workspace);
    if (!view.valid) {
      continue;
    }

    if (view.view.summary.id === workspaceId) {
      return view.view;
    }
  }

  return undefined;
}

function findEnvironmentSourceView(
  library: CommandLibrary,
  sourceId: string,
): EnvironmentSourceMetadataView | undefined {
  for (const source of library.environmentSources) {
    const view = createEnvironmentSourceMetadataView(source);
    if (!view.valid) {
      continue;
    }

    if (view.view.summary.id === sourceId) {
      return view.view;
    }
  }

  return undefined;
}

function isSelectedMissingMetadataReferenceIssue(
  issue: MetadataReferentialIntegrityIssue,
  commandId: string,
): boolean {
  return issue.commandId === commandId &&
    isMissingMetadataReferenceIssueCode(issue.code);
}

function isMissingMetadataReferenceIssueCode(
  code: MetadataReferentialIntegrityIssueCode,
): boolean {
  return (
    code === "metadata_reference.workspace.missing" ||
    code === "metadata_reference.tag.missing" ||
    code === "metadata_reference.environment.missing" ||
    code === "metadata_reference.environment_source.missing"
  );
}

function isSafeEnvironmentSourceLabelForSummary(label: string): boolean {
  const normalized = label.trim().toLowerCase();
  const sensitiveTerms = [
    "secret",
    "token",
    "password",
    "credential",
    "private",
    "api key",
    "apikey",
    "key",
  ];

  return (
    normalized.length > 0 &&
    !normalized.startsWith(".") &&
    !normalized.startsWith("~") &&
    !normalized.startsWith("$") &&
    !/[\\/=\n\r]/u.test(label) &&
    !sensitiveTerms.some((term) => normalized.includes(term))
  );
}
