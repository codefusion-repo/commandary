import type { CliResult } from "../output/result.ts";
import { cliSuccess } from "../output/result.ts";

export const HELP_LINES = [
  "Commandary",
  "Local-first command library for reusable project commands.",
  "",
  "Usage:",
  "  commandary <command>",
  "  commandary --help",
  "  commandary --version",
  "",
  "Available commands:",
  "  help       Show help information.",
  "  version    Show the CLI version.",
  "",
  "Global flags:",
  "  --help     Show help information.",
  "  --version  Show the CLI version.",
  "",
  "Product commands are not implemented in this foundation yet.",
] as const;

export function createHelpResult(): CliResult {
  return cliSuccess({
    commandName: "help",
    issueCode: "cli.help.ok",
    stdout: HELP_LINES,
  });
}
