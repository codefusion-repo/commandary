# Command Execution Safety

Commandary stores and runs shell commands, so command execution is risky and
must be explicit. Copying a command and running a command are separate user
intents. Both the CLI and any future desktop/interface must preserve that
separation. Commandary normal product flows should guide users through
prompts, choices, defaults, redacted previews, warnings, and confirmations
instead of relying on long flag chains.

This document defines product-level safety requirements. It does not select an
execution library, shell implementation, terminal integration, desktop
framework, or package tooling.

The current implementation foundation does not execute commands. The CLI
supports help/version, unknown-command failure, explicit-path local storage
initialization and inspection, minimal command add/list/search/show/edit/delete,
workspace/tag/environment metadata CRUD, environment source create/list/show,
command workspace/tag/environment/environment-source association subcommands,
safe show/list/search metadata output, and one-filter list/search filters for
workspace, tag, and environment associations. It does not access the
clipboard, prompt for variables, discover storage paths from `process.env`,
read env files, read raw environment values, materialize secrets, call
import/export CLI behavior, provide backend/API/sync/plugin/OpenAPI or
desktop/interface behavior, or implement package publication or release
behavior.

## Shared Core Responsibility

Shared core/domain logic should own:

- Command validation.
- Variable resolution.
- Option, default, and prompt planning where practical.
- Sensitive variable handling.
- Secret-reference and redaction boundaries where practical.
- Risky command detection.
- Production-context detection where declared or inferable.
- Safety classification.
- Command pack validation and review metadata where practical.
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

The current CLI path supports explicit-path local storage, command-library, and
metadata foundation workflows, but it does not copy commands, access the
clipboard, run commands, or invoke a shell. Future CLI product behavior beyond
the current foundation should be no-flags-first for normal flows while
preserving standard help/version flags. Future CLI run behavior should:

- Keep copy and run commands distinct.
- Resolve variables, guided options, non-sensitive defaults, and secret
  references where available before action.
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
| Guided options and defaults | Product-modeled options and non-sensitive defaults should be selected through prompts or future UI controls where practical instead of long Commandary flag chains. |
| Visible shell context | The selected shell or execution context must be visible before running. |
| Visible working directory | The working directory must be visible before running. Unknown or ambiguous working directories must be called out. |
| Visible environment source | The source of environment values, such as declared variables or external environment files, must be visible before running. |
| Risky command detection | Shared core/domain logic should classify risky commands and return warnings that UI adapters present consistently. |
| Advisory boundary | Safety classification is advisory result data. It must not be described as a sandbox, shell parser, production security readiness claim, formal compliance result, or guarantee that arbitrary commands are safe. |
| Production command confirmation | Commands marked as production-affecting, or commands resolved in a declared production context, must require deliberate confirmation before running. |
| Variable substitution safety | Variable values are untrusted until validated and resolved. Substitution must be previewable, must redact sensitive previews by default, and must not create hidden shell injection paths. |
| Sensitive prompted values | Sensitive values should be prompted hidden at runtime or resolved through secret references when vault support exists, redacted from normal preview/log output, and materialized only when the user explicitly approves the action that needs them. |
| Sensitive defaults | Sensitive variables must not use raw literal defaults. Future reusable sensitive defaults use secret references, not raw values. |
| Logging and redaction | Logs and diagnostics should record useful metadata without raw secrets or sensitive resolved values. |
| Import safety | Imported commands are untrusted until parsed, validated, normalized, and reviewed according to shared import rules. |
| Command pack safety | Command packs are untrusted until validated and reviewed. Installing or adding a pack must not execute anything and packs must not contain real secrets. |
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
- Sensitive variables must not use raw literal defaults.
- Non-sensitive defaults may be literal or choice-based where supported.
- Resolved values should be visible unless marked sensitive.
- Sensitive variables should support redacted preview.
- Secret references may show aliases or `[REDACTED]`, not raw values, when a
  secrets vault exists.
- Materialized command text should be exposed only through an explicit
  materialization mode for the approved action.
- Environment sources should be declared and shown.
- Commands should not silently pull secrets from hidden sources.
- If a command cannot be safely resolved, it should not run.
- Raw prompted sensitive runtime values and vault secret values are not stored
  in command templates or exported by default.
- Dynamic selections may inspect workspace files or tool outputs only after
  explicit scope; they must not silently read arbitrary files, environment
  variables, or secrets.

## Logging and Diagnostics

- Log command identifiers and safety classification, not raw sensitive values.
- Record whether execution was copied or run.
- Record shell and working directory metadata where useful.
- Redact sensitive variables in diagnostics and error output.
- Do not log hidden environment values.
- Avoid storing full command text when it contains materialized secrets.

## Import Safety

- Treat imported libraries as untrusted.
- Treat command packs as untrusted template sources until validated and
  reviewed.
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
- Command packs must not execute during import, installation, or review.

## Storage Safety Boundary

The shared storage contracts model versioned snapshots, structured storage
results, availability, and migration contracts. The Node storage adapter
persists local JSON snapshots through an explicit caller-provided file path.

Storage files remain sensitive because they may include command text,
workspace paths, metadata, non-sensitive defaults, secret references or
aliases, sensitivity markers, and safety metadata. No default app data
directory, secrets vault encryption, full-library encryption, keychain,
backup, or recovery behavior is selected by the current foundation.

Future vault values are stored separately from command templates and excluded
from normal export. The vault is a future implementation surface and is not
implemented by the current foundation. The approved initial vault profile is
passphrase-only, uses Node `crypto.scrypt` with explicit `maxmem` above
`128 * N * r`, and encrypts each secret record with AES-256-GCM using a fresh
12-byte nonce/IV and 16-byte authentication tag. Argon2id and OS keychain
integration are deferred, and there is no passphrase recovery.

## Non-Goals

- This document does not make shell command execution safe in general.
- This document does not define sandboxing.
- This document does not authorize automatic execution.
- This document does not implement secrets vault behavior, encryption,
  keychain integration, command packs, dynamic selection adapters, clipboard
  integration, or shell execution.
- This document does not define sync, API, plugin, or remote execution
  behavior.
- This document does not claim production security readiness or formal OWASP
  ASVS compliance.
