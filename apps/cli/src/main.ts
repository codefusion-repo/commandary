#!/usr/bin/env node
import { runCli } from "./cli.ts";
import {
  applyCliResultExitCode,
  writeCliResult,
} from "./output/process.ts";

const result = await runCli(process.argv.slice(2));

writeCliResult(result, {
  stdout: process.stdout,
  stderr: process.stderr,
});
applyCliResultExitCode(result, process);
