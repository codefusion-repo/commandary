import type { CliResult } from "../output/result.ts";
import { cliSuccess } from "../output/result.ts";

export const HELP_LINES = [
  "Commandary",
  "Local-first command library for reusable project commands.",
  "",
  "Usage:",
  "  cmdry <command>",
  "  commandary <command>",
  "  cmdry init <storage-path>",
  "  commandary init <storage-path>",
  "  cmdry add <storage-path> <command-id> <title> <command-template>",
  "  commandary add <storage-path> <command-id> <title> <command-template>",
  "  cmdry inspect <storage-path>",
  "  commandary inspect <storage-path>",
  "  cmdry list <storage-path>",
  "  commandary list <storage-path>",
  "  cmdry search <storage-path> <query>",
  "  commandary search <storage-path> <query>",
  "  cmdry show <storage-path> <command-id>",
  "  commandary show <storage-path> <command-id>",
  "  cmdry --help",
  "  cmdry --version",
  "",
  "Executable names:",
  "  cmdry       Short recommended executable for daily use.",
  "  commandary  Long descriptive executable for clarity.",
  "",
  "Available commands:",
  "  add        Add one minimal command to an initialized library.",
  "  help       Show help information.",
  "  init       Initialize an empty command library at an explicit storage path.",
  "  inspect    Inspect safe metadata for an initialized command library.",
  "  list       List safe command summaries from an initialized library.",
  "  search     Search command id and title summaries from an initialized library.",
  "  show       Show one command's id, title, and command template.",
  "  version    Show the CLI version.",
  "",
  "Global flags:",
  "  --help     Show help information.",
  "  --version  Show the CLI version.",
  "",
  "Edit/delete, copy/run, import/export, packs, and secrets are not implemented yet.",
] as const;

export function createHelpResult(): CliResult {
  return cliSuccess({
    commandName: "help",
    issueCode: "cli.help.ok",
    stdout: HELP_LINES,
  });
}
