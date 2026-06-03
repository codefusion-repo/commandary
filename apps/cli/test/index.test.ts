import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { commandaryCoreBootstrapMarker } from "@commandary/core";
import {
  HELP_LINES,
  VERSION_OUTPUT,
  applyCliResultExitCode,
  getCliBootstrapCoreMarker,
  parseCliArguments,
  runCli,
  writeCliResult,
} from "../src/index.js";

interface CliPackageJson {
  readonly private: boolean;
  readonly bin: Record<string, string>;
  readonly scripts?: Record<string, string>;
}

function readCliPackageJson(): CliPackageJson {
  return JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as CliPackageJson;
}

describe("cli bootstrap", () => {
  it("uses the shared core package", () => {
    expect(getCliBootstrapCoreMarker()).toBe(commandaryCoreBootstrapMarker);
  });
});

describe("cli executable naming", () => {
  it("exposes commandary and cmdry as private package bin names", () => {
    const packageJson = readCliPackageJson();

    expect(packageJson.private).toBe(true);
    expect(packageJson.bin).toEqual({
      commandary: "./src/main.ts",
      cmdry: "./src/main.ts",
    });
  });

  it("points both executable names and local smoke scripts at the same entrypoint", () => {
    const packageJson = readCliPackageJson();

    expect(packageJson.bin.commandary).toBe(packageJson.bin.cmdry);
    expect(packageJson.scripts?.commandary).toBe("node src/main.ts");
    expect(packageJson.scripts?.cmdry).toBe("node src/main.ts");
  });
});

describe("cli foundation", () => {
  it("returns deterministic help for the help command", async () => {
    const result = await runCli(["help"]);

    expect(result).toEqual({
      success: true,
      commandName: "help",
      issueCode: "cli.help.ok",
      stdout: HELP_LINES,
      stderr: [],
      exitCode: 0,
    });
  });

  it("routes --help as a global help flag", async () => {
    const parsed = parseCliArguments(["--help"]);
    const result = await runCli(["--help"]);

    expect(parsed).toMatchObject({
      ok: true,
      commandName: "help",
      source: "global-flag",
      rawArguments: ["--help"],
    });
    expect(result.stdout).toEqual(HELP_LINES);
    expect(result.exitCode).toBe(0);
  });

  it("documents supported executable names in help output", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain("  cmdry <command>");
    expect(helpText).toContain("  commandary <command>");
    expect(helpText).toContain("  cmdry init <storage-path>");
    expect(helpText).toContain("  commandary init <storage-path>");
    expect(helpText).toContain(
      "  cmdry add <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain(
      "  commandary add <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain("  cmdry delete <storage-path> <command-id>");
    expect(helpText).toContain(
      "  commandary delete <storage-path> <command-id>",
    );
    expect(helpText).toContain(
      "  cmdry edit <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain(
      "  commandary edit <storage-path> <command-id> <title> <command-template>",
    );
    expect(helpText).toContain("  cmdry inspect <storage-path>");
    expect(helpText).toContain("  commandary inspect <storage-path>");
    expect(helpText).toContain("  cmdry list <storage-path>");
    expect(helpText).toContain("  commandary list <storage-path>");
    expect(helpText).toContain(
      "  cmdry list workspace <storage-path> <workspace-id>",
    );
    expect(helpText).toContain(
      "  commandary list workspace <storage-path> <workspace-id>",
    );
    expect(helpText).toContain("  cmdry list tag <storage-path> <tag-id>");
    expect(helpText).toContain(
      "  commandary list tag <storage-path> <tag-id>",
    );
    expect(helpText).toContain("  cmdry pack inspect <pack-json-path>");
    expect(helpText).toContain(
      "  commandary pack inspect <pack-json-path>",
    );
    expect(helpText).toContain("  cmdry search <storage-path> <query>");
    expect(helpText).toContain(
      "  commandary search <storage-path> <query>",
    );
    expect(helpText).toContain(
      "  cmdry search workspace <storage-path> <workspace-id> <query>",
    );
    expect(helpText).toContain(
      "  commandary search workspace <storage-path> <workspace-id> <query>",
    );
    expect(helpText).toContain(
      "  cmdry search tag <storage-path> <tag-id> <query>",
    );
    expect(helpText).toContain(
      "  commandary search tag <storage-path> <tag-id> <query>",
    );
    expect(helpText).toContain("  cmdry show <storage-path> <command-id>");
    expect(helpText).toContain(
      "  commandary show <storage-path> <command-id>",
    );
    expect(helpText).toContain(
      "  cmdry command workspace set <storage-path> <command-id> <workspace-id>",
    );
    expect(helpText).toContain(
      "  commandary command workspace clear <storage-path> <command-id>",
    );
    expect(helpText).toContain(
      "  cmdry command tags set <storage-path> <command-id> <tag-id>...",
    );
    expect(helpText).toContain(
      "  commandary command tags add <storage-path> <command-id> <tag-id>...",
    );
    expect(helpText).toContain(
      "  cmdry command tags remove <storage-path> <command-id> <tag-id>...",
    );
    expect(helpText).toContain(
      "  commandary command tags clear <storage-path> <command-id>",
    );
    expect(helpText).toContain(
      "  cmdry command environment set <storage-path> <command-id> <environment-id>",
    );
    expect(helpText).toContain(
      "  commandary command environment clear <storage-path> <command-id>",
    );
    expect(helpText).toContain(
      "  cmdry command environment-source set <storage-path> <command-id> <source-id>",
    );
    expect(helpText).toContain(
      "  commandary command environment-source clear <storage-path> <command-id>",
    );
    expect(helpText).toContain("  cmdry --help");
    expect(helpText).toContain("  cmdry --version");
    expect(helpText).toContain(
      "Other pack workflows, copy/run, import/export, and secrets are not implemented yet.",
    );
  });

  it("returns deterministic version for the version command", async () => {
    const result = await runCli(["version"]);

    expect(result).toEqual({
      success: true,
      commandName: "version",
      issueCode: "cli.version.ok",
      stdout: [VERSION_OUTPUT],
      stderr: [],
      exitCode: 0,
    });
  });

  it("routes --version as a global version flag", async () => {
    const parsed = parseCliArguments(["--version"]);
    const result = await runCli(["--version"]);

    expect(parsed).toMatchObject({
      ok: true,
      commandName: "version",
      source: "global-flag",
      rawArguments: ["--version"],
    });
    expect(result.stdout).toEqual([VERSION_OUTPUT]);
    expect(result.exitCode).toBe(0);
  });

  it("returns a structured unknown command failure", async () => {
    const result = await runCli(["copy"]);

    expect(result).toEqual({
      success: false,
      commandName: "unknown",
      issueCode: "cli.command.unknown",
      stdout: [],
      stderr: [
        "Unknown command: copy",
        "Run `cmdry --help` or `commandary --help` for available commands.",
      ],
      exitCode: 1,
      unknownArguments: ["copy"],
    });
  });

  it("preserves parser failures for unknown and unexpected arguments", () => {
    expect(parseCliArguments([])).toEqual({
      ok: true,
      commandName: "help",
      source: "default",
      rawArguments: [],
    });
    expect(parseCliArguments(["version"])).toEqual({
      ok: true,
      commandName: "version",
      source: "command",
      rawArguments: ["version"],
    });
    expect(parseCliArguments(["--storage-path", "./library.json"])).toEqual({
      ok: false,
      commandName: "unknown",
      issueCode: "cli.argument.unknown",
      message: "Unknown global flag: --storage-path",
      rawArguments: ["--storage-path", "./library.json"],
      unknownArguments: ["--storage-path", "./library.json"],
    });

    expect(parseCliArguments(["help", "add"])).toEqual({
      ok: false,
      commandName: "help",
      issueCode: "cli.argument.unexpected",
      message: "Unexpected argument for help: add",
      rawArguments: ["help", "add"],
      unknownArguments: ["add"],
    });
  });

  it("parses the implemented init command with one explicit storage path", () => {
    expect(parseCliArguments(["init", "./library.json"])).toEqual({
      ok: true,
      commandName: "init",
      source: "command",
      rawArguments: ["init", "./library.json"],
      storagePath: "./library.json",
    });
  });

  it("parses the implemented inspect command with one explicit storage path", () => {
    expect(parseCliArguments(["inspect", "./library.json"])).toEqual({
      ok: true,
      commandName: "inspect",
      source: "command",
      rawArguments: ["inspect", "./library.json"],
      storagePath: "./library.json",
    });
  });

  it("parses the implemented list command with one explicit storage path", () => {
    expect(parseCliArguments(["list", "./library.json"])).toEqual({
      ok: true,
      commandName: "list",
      source: "command",
      rawArguments: ["list", "./library.json"],
      storagePath: "./library.json",
    });
  });

  it("parses the implemented pack inspect command with one explicit pack path", () => {
    expect(parseCliArguments(["pack", "inspect", "./pack.json"])).toEqual({
      ok: true,
      commandName: "pack",
      source: "command",
      rawArguments: ["pack", "inspect", "./pack.json"],
      packSubcommand: "inspect",
      packPath: "./pack.json",
    });
  });

  it("parses the implemented search command with explicit storage path and query", () => {
    expect(parseCliArguments(["search", "./library.json", "deploy"])).toEqual({
      ok: true,
      commandName: "search",
      source: "command",
      rawArguments: ["search", "./library.json", "deploy"],
      storagePath: "./library.json",
      query: "deploy",
    });
  });

  it("parses the implemented show command with one explicit storage path and command id", () => {
    expect(parseCliArguments(["show", "./library.json", "command:deploy"])).toEqual({
      ok: true,
      commandName: "show",
      source: "command",
      rawArguments: ["show", "./library.json", "command:deploy"],
      storagePath: "./library.json",
      commandId: "command:deploy",
    });
  });

  it("parses the implemented delete command with one explicit storage path and command id", () => {
    expect(parseCliArguments(["delete", "./library.json", "command:deploy"])).toEqual({
      ok: true,
      commandName: "delete",
      source: "command",
      rawArguments: ["delete", "./library.json", "command:deploy"],
      storagePath: "./library.json",
      commandId: "command:deploy",
    });
  });

  it("parses the implemented edit command with explicit storage path and command data", () => {
    expect(
      parseCliArguments([
        "edit",
        "./library.json",
        "command:deploy",
        "Deploy production",
        "pnpm deploy production",
      ]),
    ).toEqual({
      ok: true,
      commandName: "edit",
      source: "command",
      rawArguments: [
        "edit",
        "./library.json",
        "command:deploy",
        "Deploy production",
        "pnpm deploy production",
      ],
      storagePath: "./library.json",
      commandId: "command:deploy",
      title: "Deploy production",
      commandTemplate: "pnpm deploy production",
    });
  });

  it("maps structured results to output streams and exit code without exiting", async () => {
    const result = await runCli(["--version"]);
    const stdout: string[] = [];
    const stderr: string[] = [];
    const processState: { exitCode?: number } = {};

    writeCliResult(result, {
      stdout: { write: (chunk) => stdout.push(chunk) },
      stderr: { write: (chunk) => stderr.push(chunk) },
    });
    applyCliResultExitCode(result, processState);

    expect(stdout).toEqual([`${VERSION_OUTPUT}\n`]);
    expect(stderr).toEqual([]);
    expect(processState.exitCode).toBe(0);

    applyCliResultExitCode(await runCli(["copy"]), processState);

    expect(processState.exitCode).toBe(1);
  });

  it("does not advertise unavailable product commands as implemented", () => {
    const helpText = HELP_LINES.join("\n");

    expect(helpText).toContain("  inspect    Inspect safe metadata");
    expect(helpText).toContain("  add        Add one minimal command");
    expect(helpText).toContain("  delete     Delete one command");
    expect(helpText).toContain("  edit       Replace one command's title");
    expect(helpText).toContain("  list       List safe command summaries");
    expect(helpText).toContain("  pack       Inspect command pack JSON files");
    expect(helpText).toContain("  search     Search command id and title");
    expect(helpText).toContain("  show       Show one command's id");
    expect(helpText).toContain(
      "  command    Update selected command workspace, tag, environment, and environment source associations.",
    );

    const unavailableCommands = [
      "copy",
      "run",
      "import",
      "export",
      "secret",
    ];

    unavailableCommands.forEach((command) => {
      expect(helpText).not.toMatch(new RegExp(`^\\s+${command}\\s`, "m"));
    });
  });
});
