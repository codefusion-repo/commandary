import { useEffect, useState } from "react";
import type { Commands, Library, Preview } from "./bridge.ts";

const bridge = window.library;
const pageSize = 50;

export function useLibrary() {
  const [file, setFile] = useState<Library | null>(null);
  const [opening, setOpening] = useState(true);
  const [failed, setFailed] = useState(false);
  const [workspace, setWorkspace] = useState<string>();
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Commands | null>(null);
  const [limit, setLimit] = useState(pageSize);
  const [selection, setSelection] = useState<Commands[number]>();
  const [preview, setPreview] = useState<Preview | null>(null);

  function select(command?: Commands[number]) {
    if (command === selection) return;
    setSelection(command);
    setPreview(null);
  }

  function reset(next: Library | null, error: boolean) {
    setFile(next);
    setFailed(error);
    setQuery("");
    setWorkspace(undefined);
    setMatches(null);
    setLimit(pageSize);
    setSelection(undefined);
    setPreview(null);
  }

  async function open(initial = false) {
    setOpening(true);
    try {
      const result = await (initial ? bridge.initial() : bridge.choose?.());
      if (result && "cancelled" in result) return;
      reset(result && "name" in result ? result : null, !result);
    } catch {
      reset(null, true);
    } finally {
      setOpening(false);
    }
  }

  useEffect(() => {
    const unsubscribe = bridge.onDisconnect(() => reset(null, true));
    void open(true);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!file || opening) return;
    if (!query && !workspace) {
      setMatches(file.commands);
      return;
    }
    let current = true;
    const timer = setTimeout(async () => {
      const result = await bridge.search(query, workspace).catch(() => null);
      if (!current) return;
      if (result?.commands) setMatches(result.commands);
      else reset(null, true);
    }, 20);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [file, opening, query, workspace]);

  useEffect(() => {
    if (!selection || opening) return;
    let current = true;
    void bridge.preview(selection.id).catch(() => null).then((result) => {
      if (!current) return;
      if (result && "status" in result) setPreview(result);
      else reset(null, true);
    });
    return () => { current = false; };
  }, [selection, opening]);

  function filter(text: string, project?: string) {
    if (text === query && project === workspace) return;
    setQuery(text);
    setWorkspace(project);
    setMatches(null);
    setLimit(pageSize);
    select();
  }

  function showMore() {
    setLimit(size => size + pageSize);
  }

  return { file, failed, opening, open, matches, query, workspace, filter, select,
    selection, preview, limit, showMore };
}
