import { Icon } from "./icons.tsx";
import type { Commands, Preview } from "./bridge.ts";

export function Detail({ empty, command, preview }: {
  empty: boolean;
  command: Commands[number] | undefined;
  preview: Preview | null;
}) {
  if (!command) return <section className="detail blank">
    <span className="tile"><Icon name="command" /></span>
    <h2>{empty ? "Your library is ready" : "Select a command"}</h2>
    <p>{empty ? "Add your first command with the CLI or open another library."
      : "Choose a result to see its preview."}</p>
  </section>;

  return <section className="detail" aria-label="Command preview">
    <div className="eyebrow">Command details</div>
    <h2>{command.title}</h2>
    <code className="identifier">{command.id}</code>
    <div className="project"><Icon name="folder" />{command.workspaceId ?? "No workspace"}</div>
    <div className="terminal" aria-live="polite">
      <div><Icon name="command" /> Preview</div>
      {!preview ? <p>Loading preview…</p>
        : preview.status === "blocked" ? <p>Preview blocked. Check the command and its protected references.</p>
        : preview.status === "unresolved-prompts" ? <p>Input required. Provide missing values in the CLI.</p>
        : <pre>{preview.text}</pre>}
    </div>
    <p className="note"><Icon name="lock" />Read only. Nothing runs here.</p>
  </section>;
}
