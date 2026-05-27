import type { CliResult } from "../output/result.ts";
import { cliSuccess } from "../output/result.ts";

export const CLI_VERSION = "0.0.0" as const;
export const VERSION_OUTPUT = `commandary ${CLI_VERSION}` as const;

export function createVersionResult(): CliResult {
  return cliSuccess({
    commandName: "version",
    issueCode: "cli.version.ok",
    stdout: [VERSION_OUTPUT],
  });
}
