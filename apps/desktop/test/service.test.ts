import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineVariable,
  defineWorkspace,
  literalVariableDefault,
  secretReferenceVariableDefault,
  sensitiveVariableMarker,
  variablePromptNeeded,
} from "@commandary/core";
import { createJsonFileCommandLibraryStorageAdapter } from "@commandary/storage-node";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "commandary-desktop-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true });
});

function logs(project: string, lines: string) {
  return defineCommand({
    id: "command:" + project,
    title: "View API logs",
    workspace: { workspaceId: "workspace:" + project },
    commandTemplate: "docker compose logs --tail {{lines}} api",
    variables: [defineVariable({ name: "lines", defaultValue: literalVariableDefault(lines) })],
  });
}

const snapshot = defineCommandLibraryStorageSnapshot({
  library: defineCommandLibrary({
    id: "library:local",
    name: "Local",
    workspaces: ["alpha", "beta"].map((name) => defineWorkspace({ id: "workspace:" + name, name })),
    commands: [
      logs("alpha", "80"),
      logs("beta", "40"),
      defineCommand({
        id: "command:prompt",
        title: "Choose a file",
        commandTemplate: "cat {{file}}",
        variables: [defineVariable({ name: "file", prompt: variablePromptNeeded() })],
      }),
      defineCommand({
        id: "command:private",
        title: "Private",
        commandTemplate: "example {{item}}",
        sensitivity: { sensitiveVariableNames: ["item"] },
        variables: [defineVariable({
          name: "item",
          sensitivity: sensitiveVariableMarker(),
          defaultValue: secretReferenceVariableDefault({ secretId: "secret:fixture" }),
        })],
      }),
    ],
  }),
});

function run(args: string[], lines: string[] = []) {
  return spawnSync(process.execPath, ["src/main.ts", ...args], {
    encoding: "utf8",
    input: lines.join("\n"),
    timeout: 10000,
  });
}

it("reads the CLI snapshot, searches metadata and previews only the chosen ID", async () => {
  const filePath = join(dir, "library.json");
  const storage = createJsonFileCommandLibraryStorageAdapter({ filePath });
  expect(await storage.saveSnapshot(snapshot)).toMatchObject({ ok: true });
  const before = await readFile(filePath);
  const result = run([filePath], [
    '{"op":"search"}',
    '{"op":"search","query":"  LoGs   API "}',
    '{"op":"search","query":"beta logs"}',
    '{"op":"search","workspaceId":"workspace:beta"}',
    '{"op":"search","query":"docker"}',
    '{"op":"preview","commandId":"command:beta"}',
    '{"op":"preview","commandId":"command:prompt"}',
    '{"op":"preview","commandId":"command:private"}',
    '{"op":"preview","commandId":"View API logs"}',
  ]);

  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  const alpha = { id: "command:alpha", title: "View API logs", workspaceId: "workspace:alpha" };
  const beta = { id: "command:beta", title: "View API logs", workspaceId: "workspace:beta" };
  expect(result.stdout.trim().split("\n").map((line) => JSON.parse(line))).toEqual([
    { commands: [
      alpha, beta,
      { id: "command:prompt", title: "Choose a file", workspaceId: null },
      { id: "command:private", title: "Private", workspaceId: null },
    ] },
    { commands: [alpha, beta] },
    { commands: [beta] },
    { commands: [beta] },
    { commands: [] },
    { status: "preview-available", text: "docker compose logs --tail 40 api" },
    { status: "unresolved-prompts" },
    { status: "blocked" },
    { error: "command-not-found" },
  ]);
  expect(await readFile(filePath)).toEqual(before);
  expect(await readdir(dir)).toEqual(["library.json"]);
});

it("rejects unexpected fields and operations without echoing input or ending the session", async () => {
  const filePath = join(dir, "library.json");
  await writeFile(filePath, JSON.stringify(snapshot));
  const invalid = [
    "broken",
    "null",
    '{"op":"search","query":[]}',
    '{"op":"search","workspaceId":""}',
    '{"op":"search","filePath":"other.json"}',
    '{"op":"preview","commandId":"command:beta","values":{"item":"private"}}',
    '{"op":"preview"}',
    '{"op":"run","commandId":"command:beta"}',
  ];
  const result = run([filePath], [...invalid, '{"op":"search","query":"fixture"}']);
  expect(result.status).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.stdout).toBe(
    '{"error":"invalid-request"}\n'.repeat(invalid.length) + '{"commands":[]}\n',
  );
});

it("fails closed on missing arguments or an unreadable snapshot", async () => {
  const file = join(dir, "private.json");
  await writeFile(file, "malformed");
  expect(run([])).toMatchObject({ status: 2, stdout: "", stderr: "Expected one library path.\n" });
  expect(run([file])).toMatchObject({ status: 1, stdout: "", stderr: "Library unavailable.\n" });
});
