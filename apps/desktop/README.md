# Desktop library service

The desktop host can start this local Node process with one explicit library
path. It loads a single validated CLI snapshot through @commandary/storage-node.
Restart the process to pick up changes from another client. There is no server,
watcher, shell, clipboard access or write operation.

## Run from the repository root

Use Node 24 and the workspace dependencies installed with `corepack pnpm install --frozen-lockfile`.
Replace the path and IDs with values from your own library.

```sh
printf '%s\n' \
  '{"op":"search"}' \
  '{"op":"search","query":"logs api","workspaceId":"workspace:beta"}' \
  '{"op":"preview","commandId":"command:beta"}' \
  | node apps/desktop/src/main.ts ./library.json
```

## Private host protocol

Use private pipes. Send one JSON object per line. Read one JSON response per
line in request order. Closing stdin ends the session. A missing or extra
argument exits with code 2. An unavailable or invalid library exits with code 1.
Startup errors go to stderr without the path or library contents.

- `search` returns `{"commands":[{"id":"command:beta","title":"View API logs","workspaceId":"workspace:beta"}]}`.
  Omit `query` to list all commands. Each whitespace-separated term must match
  part of the ID or title, ignoring case and order. Results keep library order.
  The optional `workspaceId` is an exact filter. Unassigned commands have a null
  workspace ID. This does not change CLI search behavior.
- `preview` requires an exact `commandId` from a selected result. Only
  `preview-available` includes `text` from the core redacted preview.
  `unresolved-prompts` and `blocked` return just `status`. Never execute the text.
- Invalid JSON, unknown operations and extra fields return
  `{"error":"invalid-request"}`. Unknown command IDs return
  `{"error":"command-not-found"}`. Both allow the next request.

Treat every response as private data. Display as plain text and never log
payloads. Redaction follows the library's sensitivity metadata. It cannot identify
credentials embedded as ordinary text in titles, templates or literal defaults.
The protocol is for a trusted local host, not a network or agent API.
