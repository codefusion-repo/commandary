import { useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Detail } from "./detail.tsx";
import { Icon } from "./icons.tsx";
import { useLibrary } from "./useLibrary.ts";
import "./style.css";

function App() {
  const { file, failed, opening, open, matches, query, workspace, filter, select,
    selection, preview } = useLibrary();
  const search = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const projects = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { workspaceId: id } of file?.commands ?? []) {
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return [...counts];
  }, [file]);

  useEffect(() => {
    const shortcuts = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || opening) return;
      const key = event.key.toLowerCase();
      if (key === "k") search.current?.select();
      else if (key === "o") void open();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  });

  function move(index: number) {
    const button = results.current?.children[index];
    if (button instanceof HTMLButtonElement) button.focus();
    else if (index < 0) search.current?.focus();
  }

  const openButton = <button className="open" onClick={() => void open()} disabled={opening}>
    <Icon name="folder" />Open library<kbd>Ctrl O</kbd>
  </button>;

  return <>
    <header>
      <span className="logo"><Icon name="command" /></span>Commandary
      <span className="local"><i /> Local only</span>
      {file && openButton}
    </header>
    {opening || !file ? <main className="welcome">
      <span className="tile"><Icon name="folder" /></span>
      <h1>{opening ? "Opening library…" : failed ? "Library unavailable" : "Open a command library"}</h1>
      {!opening && <>
        <p role="status">{failed ? "Choose a valid Commandary JSON file and try again."
          : "Choose a local JSON file created with the Commandary CLI."}</p>
        {openButton}
      </>}
    </main> : <main className="library">
      <nav aria-label="Workspaces">
        <div className="eyebrow">Library</div>
        <strong title={file.name}>{file.name}</strong>
        <button aria-pressed={!workspace} onClick={() => filter(query)}>
          <Icon name="grid" /><span>All commands</span><small>{file.commands.length}</small>
        </button>
        {projects.length > 0 && <div className="eyebrow">Workspaces</div>}
        {projects.map(([id, count]) =>
          <button key={id} title={id} aria-pressed={workspace === id}
            onClick={() => filter(query, id)}>
            <Icon name="folder" /><span>{id}</span><small>{count}</small>
          </button>)}
      </nav>
      <section className="list">
        <h1>Commands</h1>
        <div className="search">
          <Icon name="search" />
          <input autoFocus ref={search} aria-label="Search commands" value={query}
            placeholder="Search by title or ID" spellCheck={false} autoComplete="off"
            onChange={e => filter(e.target.value, workspace)}
            onKeyDown={e => {
              if (e.key === "ArrowDown") { e.preventDefault(); move(0); }
              if (e.key === "Enter" && matches?.length === 1) select(matches[0]);
              if (e.key === "Escape") filter("", workspace);
            }} />
          {query ? <button aria-label="Clear search" onClick={() => {
            filter("", workspace);
            search.current?.focus();
          }}><Icon name="close" /></button> : <kbd>Ctrl K</kbd>}
        </div>
        <div className="count" role="status">
          {matches ? matches.length + (matches.length === 1 ? " result" : " results") : "Searching…"}
        </div>
        {!matches?.length && matches && <p className="empty">
          {file.commands.length ? "No matches. Try another search or workspace." : "This library is empty."}
        </p>}
        <div className="results" ref={results}>
          {matches?.map((item, index) =>
            <button key={item.id} aria-pressed={selection === item}
              onClick={() => select(item)} onKeyDown={e => {
                if (e.key === "Escape") search.current?.focus();
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                move(index + (e.key === "ArrowDown" ? 1 : -1));
              }}>
              <span className="tile"><Icon name="command" /></span>
              <span><b>{item.title}</b><small>{item.workspaceId ?? "No workspace"} · {item.id}</small></span>
              <Icon name="next" />
            </button>)}
        </div>
      </section>
      <Detail command={selection} preview={preview} />
    </main>}
  </>;
}

createRoot(document.getElementById("root")!).render(<App />);
