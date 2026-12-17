import { planCommandRedactedPreview, searchCommandSummaries } from "@commandary/core";
import type { CommandLibrary } from "@commandary/core";

const invalid = { error: "invalid-request" } as const;

function isId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function handleRequest(library: CommandLibrary, line: string) {
  let request: unknown;
  try {
    request = JSON.parse(line);
  } catch {
    return invalid;
  }

  if (!request || typeof request !== "object" || !("op" in request)) {
    return invalid;
  }

  const keys = Object.keys(request);
  if (request.op === "search") {
    const query = "query" in request ? request.query : "";
    const workspaceId = "workspaceId" in request ? request.workspaceId : undefined;
    if (
      keys.some((key) => !["op", "query", "workspaceId"].includes(key)) ||
      typeof query !== "string" ||
      (workspaceId !== undefined && !isId(workspaceId))
    ) {
      return invalid;
    }

    return { commands: searchCommandSummaries(library.commands, query, workspaceId) };
  }

  if (
    request.op !== "preview" || keys.length !== 2 ||
    !("commandId" in request) || !isId(request.commandId)
  ) {
    return invalid;
  }

  const command = library.commands.find(({ id }) => id === request.commandId);
  if (!command) {
    return { error: "command-not-found" };
  }

  const { status, detail } = planCommandRedactedPreview({ command, includeDetail: true });
  return status === "preview-available" && detail
    ? { status, text: detail.redactedRenderedCommand }
    : { status };
}
