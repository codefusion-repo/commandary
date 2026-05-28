# ADR 0012: Assisted Command UX and No-Flags-First CLI

## Status

Accepted

## Context

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment. The
product direction is not a simple alias list or a wrapper that asks users to
memorize long flag chains. Commandary should help users resolve command
templates through prompts, choices, defaults, previews, safety warnings, and
confirmations.

The current CLI foundation supports help/version and unknown-command failure
only. Product command flows, prompts, clipboard integration, storage CLI
behavior, shell execution, dynamic selections, and desktop/interface behavior
remain future implementation scope.

The source basis is `docs/product/product-specification.md`,
`docs/roadmap/roadmap-analysis.md`, ADR 0002, ADR 0003, ADR 0008,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`, and the umbrella roadmap issue as
planning context.

## Decision

Commandary normal product flows should be no-flags-first. The CLI should guide
users through product workflows with prompts, choices, defaults, dynamic
options where scoped, redacted previews, safety warnings, and confirmations
instead of requiring long Commandary flag chains.

Illustrative future normal flows include:

- `cmdry`
- `cmdry add`
- `cmdry run deploy`
- `cmdry copy api-call`
- `cmdry search django`
- `cmdry pack add django`

These examples express product direction only. They do not document currently
implemented commands or final command syntax.

Standard CLI conventions such as help and version flags may remain available:

- `cmdry --help`
- `cmdry --version`

No-flags-first is a UX direction, not a claim that flags are impossible
forever. Future automation or advanced modes may use flags only after separate
design, documentation, and security review. Product workflows should not
depend on long chains such as:

- `cmdry run deploy --env staging --service api --token value`
- `cmdry add name --template "..." --tag x --workspace y`

Underlying tool flags should be modeled as guided options where practical.
For example, a boolean option may render an underlying flag, a choice option
may render a selected tool option, a number option may render a worker count,
and a text option may render a message, label, or path. Users should select
these through prompts or future UI controls instead of remembering tool flags
where practical.

The assisted command flow is:

1. The user selects a command.
2. Commandary resolves known non-sensitive defaults.
3. Commandary prompts for missing non-sensitive values.
4. Commandary prompts hidden for sensitive values when no vault value exists.
5. Commandary uses secret references if available and explicitly unlocked.
6. Commandary presents dynamic choices/options where defined and scoped.
7. Commandary produces a redacted preview.
8. Commandary shows safety warnings and required confirmations.
9. The user chooses copy, run, or cancel.
10. Commandary materializes sensitive values only after explicit approval.
11. Commandary prevents hidden mutation between preview and action.

Shared core/domain behavior should own product rules for variable and option
resolution, default handling, prompt planning, redaction, safety decisions,
copy/run preparation, and no-hidden-mutation checks where practical. CLI and
future desktop/interface adapters should own presentation and local
integration only.

Dynamic selections are future-capable and explicitly scoped. Examples include
Git branches, Docker Compose services, npm scripts, Django apps or management
commands, project workspaces, environment labels, and command pack options.
Dynamic selection adapters may inspect workspace files or tool outputs only
when separately scoped. They must not silently read arbitrary files,
environment variables, or secrets.

This ADR does not implement CLI product commands, prompt rendering, option
rendering, dynamic selection adapters, clipboard integration, shell execution,
storage CLI behavior, import/export CLI behavior, or desktop/interface
behavior.

## Consequences

- Commandary product design favors guided, inspectable command assistance over
  flag-heavy command wrappers.
- CLI and future desktop/interface adapters can present different interaction
  styles while consuming shared product rules.
- CLI help/version flags remain compatible with normal command-line
  conventions.
- Advanced automation remains possible, but it is not the default product UX
  and requires separate scope.
- Dynamic selection behavior needs explicit workspace inspection boundaries
  before implementation.
- Shared core/domain contracts may need future expansion for option
  definitions, prompt plans, default resolution, dynamic choice planning,
  redaction, copy preparation, and run preparation.

## Alternatives Considered

- Flag-heavy CLI wrapper: rejected because it would force users to remember
  long Commandary flags and would not match the assisted command product
  direction.
- CLI-only prompt behavior: rejected because future desktop/interface flows
  must consume the same product rules rather than duplicating CLI logic.
- No-flags-first assisted UX with shared core/domain ownership: accepted
  because it preserves CLI-first sequencing while keeping Commandary a
  product-wide assisted command system.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
