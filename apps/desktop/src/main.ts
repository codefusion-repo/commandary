import { once } from "node:events";
import { createInterface } from "node:readline";
import { createJsonFileCommandLibraryStorageAdapter } from "@commandary/storage-node";
import { handleRequest } from "./library.ts";

async function serve(args: string[]) {
  const [filePath] = args;
  if (args.length !== 1 || !filePath?.trim()) {
    process.stderr.write("Expected one library path.\n");
    process.exitCode = 2;
    return;
  }

  const storage = createJsonFileCommandLibraryStorageAdapter({ filePath });
  const snapshot = await storage.loadSnapshot();
  if (!snapshot.ok) {
    process.stderr.write("Library unavailable.\n");
    process.exitCode = 1;
    return;
  }

  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false });
  for await (const line of lines) {
    const reply = handleRequest(snapshot.value.library, line);
    if (!process.stdout.write(JSON.stringify(reply) + "\n")) {
      await once(process.stdout, "drain");
    }
  }
}

try {
  await serve(process.argv.slice(2));
} catch {
  // Never send internal diagnostics, library paths or request data to the host.
  process.stderr.write("Library service failed.\n");
  process.exitCode = 1;
}
