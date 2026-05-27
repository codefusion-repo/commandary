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

describe("cli bootstrap", () => {
  it("uses the shared core package", () => {
    expect(getCliBootstrapCoreMarker()).toBe(commandaryCoreBootstrapMarker);
  });
});

describe("cli foundation", () => {
  it("returns deterministic help for the help command", () => {
    const result = runCli(["help"]);

    expect(result).toEqual({
      success: true,
      commandName: "help",
      issueCode: "cli.help.ok",
      stdout: HELP_LINES,
      stderr: [],
      exitCode: 0,
    });
  });

  it("routes --help as a global help flag", () => {
    const parsed = parseCliArguments(["--help"]);
    const result = runCli(["--help"]);

    expect(parsed).toMatchObject({
      ok: true,
      commandName: "help",
      source: "global-flag",
      rawArguments: ["--help"],
    });
    expect(result.stdout).toEqual(HELP_LINES);
    expect(result.exitCode).toBe(0);
  });

  it("returns deterministic version for the version command", () => {
    const result = runCli(["version"]);

    expect(result).toEqual({
      success: true,
      commandName: "version",
      issueCode: "cli.version.ok",
      stdout: [VERSION_OUTPUT],
      stderr: [],
      exitCode: 0,
    });
  });

  it("routes --version as a global version flag", () => {
    const parsed = parseCliArguments(["--version"]);
    const result = runCli(["--version"]);

    expect(parsed).toMatchObject({
      ok: true,
      commandName: "version",
      source: "global-flag",
      rawArguments: ["--version"],
    });
    expect(result.stdout).toEqual([VERSION_OUTPUT]);
    expect(result.exitCode).toBe(0);
  });

  it("returns a structured unknown command failure", () => {
    const result = runCli(["add"]);

    expect(result).toEqual({
      success: false,
      commandName: "unknown",
      issueCode: "cli.command.unknown",
      stdout: [],
      stderr: [
        "Unknown command: add",
        "Run `commandary --help` for available foundation commands.",
      ],
      exitCode: 1,
      unknownArguments: ["add"],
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

  it("maps structured results to output streams and exit code without exiting", () => {
    const result = runCli(["--version"]);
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

    applyCliResultExitCode(runCli(["add"]), processState);

    expect(processState.exitCode).toBe(1);
  });

  it("does not advertise unavailable product commands as implemented", () => {
    const helpText = HELP_LINES.join("\n");
    const unavailableCommands = [
      "add",
      "edit",
      "delete",
      "list",
      "search",
      "show",
      "copy",
      "run",
      "import",
      "export",
    ];

    unavailableCommands.forEach((command) => {
      expect(helpText).not.toMatch(new RegExp(`^\\s+${command}\\s`, "m"));
    });
  });
});
