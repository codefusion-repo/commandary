import type { CommandRecord } from "./command.ts";

/** Search only display metadata. Preserve library order, including equal titles. */
export function searchCommandSummaries(
  commands: readonly CommandRecord[],
  query: string,
  workspaceId?: string,
) {
  const words = query.toLowerCase().split(/\s+/u).filter(Boolean);
  return commands
    .filter((command) => {
      if (workspaceId !== undefined && command.workspace?.workspaceId !== workspaceId) {
        return false;
      }
      const id = command.id.toLowerCase();
      const title = command.title.toLowerCase();
      return words.every((word) => id.includes(word) || title.includes(word));
    })
    .map(({ id, title, workspace }) => ({
      id,
      title,
      workspaceId: workspace?.workspaceId ?? null,
    }));
}
