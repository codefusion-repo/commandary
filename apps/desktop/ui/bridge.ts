import type { searchCommandSummaries, RedactedPreviewStatus } from "@commandary/core";

export type Commands = ReturnType<typeof searchCommandSummaries>;
export type Library = { name: string; commands: Commands };
export type Preview = { status: RedactedPreviewStatus; text?: string };

declare global {
  interface Window {
    library: {
      initial(): Promise<Library | { empty: true } | null>;
      onSession?(callback: (visible: boolean) => void): () => void;
      dismiss?(): Promise<void>;
      launch?(): Promise<void>;
      shortcut?(): Promise<string>;
      choose?(): Promise<Library | { cancelled: true } | null>;
      search(query: string, workspaceId?: string): Promise<{ commands: Commands } | null>;
      preview(id: string): Promise<Preview | { error: string } | null>;
      onDisconnect(callback: () => void): () => void;
    };
  }
}
