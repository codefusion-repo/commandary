# ADR 0003: Command Execution Safety as Architecture Constraint

## Status

Accepted

## Context

Commandary stores and may run shell commands. Shell execution is dangerous
functionality: commands can mutate files, call networks, affect production
systems, expose secrets, or execute more behavior than a user expected.

The source basis is `docs/security/command-execution-safety.md`,
`docs/security/technical-security-requirements.md`,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`, `docs/operations/local-development.md`,
`docs/roadmap/roadmap-analysis.md`, and the umbrella roadmap issue as planning
context.

Copying a command and running a command are separate user intents. Future CLI
and visual desktop/interface adapters need consistent safety decisions, even
when their presentation differs.

## Decision

Command execution safety is a product-level architecture constraint.

Commandary run flows must be explicit, previewed, context-aware, and separated
from copy behavior. Shared core/domain logic should own safety decisions where
practical, including validation, variable resolution, sensitive value handling,
risky command detection, production-context detection where declared or
inferable, import safety decisions, redaction decisions, and the execution
payload that is previewed and then executed.

Commandary must preserve these rules across CLI and future visual
desktop/interface adapters:

- Copy and run are separate actions.
- The final command preview is visible before copy or run.
- The shell or execution context is visible before run.
- The working directory is visible before run.
- The environment source is visible before run.
- Risky commands are classified and surfaced.
- Production-affecting commands require deliberate confirmation when production
  context is declared or inferable.
- Variable substitution is validated, previewable, and designed to avoid hidden
  injection paths.
- Sensitive prompted values are redacted by default and materialized only for
  explicitly approved actions.
- Logs and diagnostics redact or omit sensitive values.
- Imported command libraries are untrusted until parsed, validated,
  normalized, and reviewed.
- No hidden command mutation may occur between preview/confirmation and
  execution. Any change requires a new preview and confirmation cycle.

This ADR does not make shell execution safe in general, does not define
sandboxing, and does not authorize automatic execution.

## Consequences

- Safety behavior becomes part of the product architecture, not a CLI-only UI
  feature.
- Run flows may require more user interaction than copy flows or purely
  convenience-driven command launchers.
- Shared safety classification and redaction rules can be tested independently
  of UI adapters.
- Execution adapters must preserve previewed payload identity through handoff
  to the shell or terminal.
- Commandary can reduce hidden or accidental risk, but it cannot guarantee that
  arbitrary shell commands are safe.
- Sandbox design, automatic execution, remote execution, and exact execution
  adapter technology remain out of scope until separately authorized.

## Alternatives Considered

- Treat command execution as a UI convenience: rejected because UI-only safety
  can diverge between CLI and future visual adapters.
- Copy-only product with no run path: rejected as the default architecture
  because accepted product direction includes saving, copying, and running
  reusable project commands.
- Trust-first automatic execution: rejected because it hides risk and conflicts
  with explicit preview, confirmation, and context-display requirements.
- Product-level safety constraint with shared core/domain ownership: accepted
  because it keeps safety consistent across adapters and future implementation
  paths.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
