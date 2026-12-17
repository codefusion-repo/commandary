import type { searchCommandSummaries, RedactedPreviewStatus } from "@commandary/core";

export type Commands = ReturnType<typeof searchCommandSummaries>;
export type Library = { name: string; commands: Commands };
export type Preview = { status: RedactedPreviewStatus; text?: string };

declare global {
  interface Window {
    library: {
      initial(): Promise<Library | { empty: true } | null>;
      choose(): Promise<Library | { cancelled: true } | null>;
      search(query: string, workspaceId?: string): Promise<{ commands: Commands } | null>;
      preview(id: string): Promise<Preview | { error: string } | null>;
      onDisconnect(callback: () => void): () => void;
    };
  }
}
