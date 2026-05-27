# Command Execution Safety

Commandary stores and runs shell commands, so command execution is risky and
must be explicit. Copying a command and running a command are separate user
intents. Both the CLI and any future desktop/interface must preserve that
separation.

This document defines product-level safety requirements. It does not select an
execution library, shell implementation, terminal integration, desktop
framework, or package tooling.

The current implementation foundation does not execute commands. The CLI
supports help/version and unknown-command failure only. It does not access the
clipboard, prompt for variables, call storage behavior, or call import/export
behavior.

## Shared Core Responsibility

Shared core/domain logic should own:

- Command validation.
- Variable resolution.
- Sensitive variable handling.
- Risky command detection.
- Production-context detection where declared or inferable.
- Safety classification.
- Import safety decisions.
- Redaction decisions.
- The immutable execution payload that is previewed and then executed.

CLI and future desktop/interface adapters must consume these shared decisions.
UI warnings may change presentation, but they must not reimplement or fork the
underlying safety logic.

In the current implementation, `packages/core` provides structured validation,
variable resolution, advisory safety evaluation, storage contracts, and
import/export contracts and behavior. Safety evaluation returns risk signals,
warnings, required confirmations, blocked reasons, and validation summaries.
It is an advisory classifier, not a sandbox, shell parser, compliance
guarantee, or proof that arbitrary shell commands are safe.

## CLI Execution Path

The current CLI path supports only foundation help/version and
unknown-command behavior. Future CLI run behavior should:

- Keep copy and run commands distinct.
- Show the final command preview before execution.
- Show the shell, working directory, workspace, and environment source before
  execution.
- Show variable substitutions, with sensitive values redacted unless the user
  explicitly materializes them.
- Surface shared core safety warnings and required confirmations.
- Require explicit user intent before running.
- Execute only the command payload that was previewed and approved.

## Future Desktop/Interface Execution Path

The future desktop/interface path should:

- Use the same shared core/domain validation and safety decisions as the CLI.
- Present warnings, confirmations, shell context, working directory,
  environment source, and command preview in the UI before execution.
- Keep visual affordances for copy and run clearly distinct.
- Avoid UI-only safety logic that can diverge from the CLI.
- Preserve the no-hidden-mutation rule between preview and execution.

The future desktop/interface is a first-class product surface, but this
document does not imply that it exists today.

## Safety Requirements

| Requirement | Product rule |
| --- | --- |
| Copy vs run separation | Copying places command text on the clipboard. Running hands a command to a shell or terminal. A copy action must not execute. A run action must require explicit execution intent. |
| Visible command preview | The user must see the command that will be copied or run after variable resolution and before action. |
| Visible shell context | The selected shell or execution context must be visible before running. |
| Visible working directory | The working directory must be visible before running. Unknown or ambiguous working directories must be called out. |
| Visible environment source | The source of environment values, such as declared variables or external environment files, must be visible before running. |
| Risky command detection | Shared core/domain logic should classify risky commands and return warnings that UI adapters present consistently. |
| Advisory boundary | Safety classification is advisory result data. It must not be described as a sandbox, shell parser, production security readiness claim, formal compliance result, or guarantee that arbitrary commands are safe. |
| Production command confirmation | Commands marked as production-affecting, or commands resolved in a declared production context, must require deliberate confirmation before running. |
| Variable substitution safety | Variable values are untrusted until validated and resolved. Substitution must be previewable, must redact sensitive previews by default, and must not create hidden shell injection paths. |
| Sensitive prompted values | Sensitive values should be prompted at runtime, redacted from normal preview/log output, and materialized only when the user explicitly approves the action that needs them. |
| Logging and redaction | Logs and diagnostics should record useful metadata without raw secrets or sensitive resolved values. |
| Import safety | Imported commands are untrusted until parsed, validated, normalized, and reviewed according to shared import rules. |
| No hidden mutation | The command payload must not change between preview/confirmation and execution. Any change requires a new preview and confirmation cycle. |

## Risk Signals

Shared core/domain logic should be able to flag risk signals such as:

- Destructive file operations.
- Privilege escalation.
- Network calls that transfer data.
- Package installation or dependency mutation.
- Database migration or deletion.
- Production environment names or endpoints.
- Commands that disable safeguards.
- Shell chaining, command substitution, redirection, or other constructs that
  can hide extra behavior.

Risk signals should produce warnings or confirmations. They should not be
treated as a complete security boundary.

## Variable and Environment Safety

- Variable names and defaults should be validated before storage.
- Resolved values should be visible unless marked sensitive.
- Sensitive variables should support redacted preview.
- Materialized command text should be exposed only through an explicit
  materialization mode for the approved action.
- Environment sources should be declared and shown.
- Commands should not silently pull secrets from hidden sources.
- If a command cannot be safely resolved, it should not run.
- Raw prompted sensitive runtime values are not stored or exported by default.

## Logging and Diagnostics

- Log command identifiers and safety classification, not raw sensitive values.
- Record whether execution was copied or run.
- Record shell and working directory metadata where useful.
- Redact sensitive variables in diagnostics and error output.
- Do not log hidden environment values.
- Avoid storing full command text when it contains materialized secrets.

## Import Safety

- Treat imported libraries as untrusted.
- Validate structure and permitted fields.
- Normalize paths.
- Preserve safety and sensitivity metadata when present.
- Require review for imported commands that are risky or production-affecting.
- Do not execute imported commands during import.
- Plan imports before apply. Import planning must not mutate storage, execute
  commands, resolve variables, access the filesystem, access the clipboard, or
  call storage adapters.
- Treat storage JSON as local persistence only, not as the portable
  import/export contract.

## Storage Safety Boundary

The shared storage contracts model versioned snapshots, structured storage
results, availability, and migration contracts. The Node storage adapter
persists local JSON snapshots through an explicit caller-provided file path.

Storage files remain sensitive because they may include command text,
workspace paths, metadata, variable defaults, sensitivity markers, and safety
metadata. No default app data directory, encryption, keychain, backup, or
recovery behavior is selected by the current foundation.

## Non-Goals

- This document does not make shell command execution safe in general.
- This document does not define sandboxing.
- This document does not authorize automatic execution.
- This document does not define sync, API, plugin, or remote execution
  behavior.
- This document does not claim production security readiness or formal OWASP
  ASVS compliance.
