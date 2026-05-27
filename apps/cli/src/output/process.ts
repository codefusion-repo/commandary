import type { CliResult } from "./result.ts";

export interface CliWritable {
  write(chunk: string): unknown;
}

export interface CliOutputStreams {
  readonly stdout: CliWritable;
  readonly stderr: CliWritable;
}

export interface CliExitCodeTarget {
  exitCode?: number | string | null | undefined;
}

export function writeCliResult(
  result: CliResult,
  streams: CliOutputStreams,
): void {
  writeLines(streams.stdout, result.stdout);
  writeLines(streams.stderr, result.stderr);
}

export function applyCliResultExitCode(
  result: CliResult,
  target: CliExitCodeTarget,
): void {
  target.exitCode = result.exitCode;
}

function writeLines(stream: CliWritable, lines: readonly string[]): void {
  if (lines.length === 0) {
    return;
  }

  stream.write(`${lines.join("\n")}\n`);
}
