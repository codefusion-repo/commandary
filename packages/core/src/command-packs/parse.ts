import { validateCommandPack } from "./validation.ts";
import type {
  CommandPackJsonParseIssue,
  CommandPackJsonParseIssueInput,
  CommandPackJsonParseResult,
} from "./types.ts";

const EMPTY_COMMAND_PACK_JSON_PARSE_ISSUES: readonly CommandPackJsonParseIssue[] =
  Object.freeze([]);

export function parseCommandPackJson(
  jsonText: string,
): CommandPackJsonParseResult {
  if (typeof jsonText !== "string") {
    return commandPackJsonParseFailure({
      code: "command_pack_json_parse.input.type",
      path: "$",
      message: "Command pack JSON input must be a string.",
    });
  }

  if (jsonText.trim().length === 0) {
    return commandPackJsonParseFailure({
      code: "command_pack_json_parse.input.blank",
      path: "$",
      message: "Command pack JSON text must be non-empty.",
    });
  }

  let candidate: unknown;
  try {
    candidate = JSON.parse(jsonText) as unknown;
  } catch {
    return commandPackJsonParseFailure({
      code: "command_pack_json_parse.json.malformed",
      path: "$",
      message: "Command pack JSON text must be well-formed JSON.",
    });
  }

  return Object.freeze({
    ok: true,
    candidate,
    validation: validateCommandPack(candidate),
    issues: EMPTY_COMMAND_PACK_JSON_PARSE_ISSUES,
  });
}

function commandPackJsonParseFailure(
  issue: CommandPackJsonParseIssueInput,
): CommandPackJsonParseResult {
  return Object.freeze({
    ok: false,
    issues: Object.freeze([createCommandPackJsonParseIssue(issue)]),
  });
}

function createCommandPackJsonParseIssue(
  input: CommandPackJsonParseIssueInput,
): CommandPackJsonParseIssue {
  return Object.freeze({
    code: input.code,
    path: input.path,
    message: input.message,
    severity: "error",
  });
}
