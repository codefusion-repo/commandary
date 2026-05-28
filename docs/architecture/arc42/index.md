# Commandary Architecture

This document is the arc42 architecture index for Commandary. It follows the
[arc42 overview](https://arc42.org/overview) as a stable documentation
structure and records durable product and implementation boundaries without
turning architecture docs into implementation progress tracking.

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.
Commandary should be an assisted command system, not a flag-heavy wrapper
around long shell commands.
The CLI is the first implementation path. CLI-first is implementation
sequencing only; it is not a CLI-only architecture. A future visual
desktop/interface is a first-class product direction and should consume the
same shared core/domain logic as the CLI.

## Introduction and Goals

Commandary helps developers keep reusable commands close to the projects and
workspaces where they are needed. It should make commands searchable,
portable, explicit about execution context, and safe to copy or run.

Primary goals:

- Provide a local-first command library owned by the user.
- Support CLI workflows first while keeping the product architecture ready for
  a future visual desktop/interface.
- Keep command definitions, variables, tags, workspace metadata, import/export
  rules, and execution safety in shared core/domain logic.
- Guide command use through prompts, choices, defaults, dynamic options where
  scoped, redacted previews, safety warnings, and confirmations.
- Keep normal CLI product flows no-flags-first while preserving standard
  help/version conventions.
- Separate user interfaces from security-critical validation and execution
  decisions so CLI and future desktop/interface behavior does not fork.
- Treat command execution as a risky action that requires explicit user intent.

Quality goals:

| Goal | Architectural expectation |
| --- | --- |
| Safety | Copy and run flows are separate, visible, and explicit. |
| Maintainability | Core rules are centralized and documented before adapters depend on them. |
| Local-first portability | User data remains inspectable, exportable, and portable across local environments where possible. |
| Security | Validation, command execution safety, secrets handling, import safety, and redaction are cross-cutting concerns. |
| Testability | Shared domain rules and safety decisions are testable independently of UI adapters. |
| UX clarity | Users can understand selected options, values, command preview, workspace, shell, environment source, and working directory before copy or execution. |
| Future extensibility | Future desktop/interface, sync, API, and import/export surfaces can reuse core behavior without changing product semantics. |

Commandary is a long-term product. First milestone scope controls delivery
sequence only and does not lower the quality bar for architecture, safety,
security, maintainability, validation, documentation, or future interface
quality.

## Architecture Constraints

- Commandary is local-first. The default product model does not assume SaaS,
  accounts, remote sync, or a backend service.
- CLI is the first implementation path, but the architecture must remain
  product-wide and include a future visual desktop/interface as a first-class
  future-facing surface.
- Shared core/domain logic should own command validation, variable resolution,
  option/default/prompt planning, secret-reference rules, command pack
  validation, safety classification, import/export rules, storage rules, and
  durable product semantics where practical.
- UI adapters, including the CLI and future desktop/interface, should consume
  shared core/domain decisions instead of duplicating validation or safety
  behavior.
- Command execution safety is a cross-cutting concept that affects command
  storage, preview, variable substitution, environment handling, import,
  logging, and UI behavior.
- TypeScript on Node.js, pnpm workspaces, `packages/core`,
  `packages/storage-node`, and `apps/cli` are the current implementation
  foundation.
- `packages/core` must remain adapter-neutral and must not depend on CLI
  presentation, Node filesystem APIs, clipboard APIs, shell execution,
  prompts, desktop UI, or `@commandary/storage-node`.
- `packages/storage-node` owns Node-specific JSON file persistence behind the
  shared storage contract and requires an explicit caller-provided file path.
- `apps/cli` owns CLI process parsing and output for the foundation only.
  Current CLI behavior supports help/version and unknown-command failure.
- No OpenAPI contract or `docs/api/` documentation exists until an HTTP API or
  equivalent API surface is explicitly introduced.
- No HTTP API, backend service, sync implementation, plugin system, command
  execution adapter, clipboard integration, storage CLI behavior,
  import/export CLI behavior, secrets vault implementation, command pack
  implementation, dynamic selection adapter, or desktop/interface
  implementation exists in the current foundation.
- Durable documentation must not store live issue state, PR state, branch
  state, validation output, roadmap progress, release readiness, or PM approval
  history.

## System Scope and Context

The system boundary is Commandary as a product, not only its first CLI
implementation. The initial C4 views describe this boundary:

- [System Context](../c4/system-context.md)
- [Container](../c4/container.md)

External actors and systems include:

- Developer/user.
- Terminal/shell.
- Local filesystem.
- Clipboard.
- Project repositories and workspaces.

The future desktop/interface is part of the product direction but is not
documented as an implemented application. It should use shared core/domain
logic when introduced. HTTP API, backend, sync, and plugin surfaces do not
exist and are outside the current boundary.

## Solution Strategy

Commandary should be shaped as one local-first product with multiple adapters
over time.

Stable strategy:

- Start with CLI workflows because they are closest to command authoring,
  search, copy, and execution.
- Keep a shared core/domain boundary between UI surfaces and product rules.
- Model assisted command use as prompt/option/default planning, redacted
  preview, safety warnings, and explicit copy/run approval rather than
  flag-heavy Commandary workflows.
- Keep durable implementation package boundaries explicit:
  `packages/core` for shared domain, validation, safety, variables, storage
  contracts, and import/export contracts and behavior;
  `packages/storage-node` for Node JSON file persistence; and `apps/cli` for
  the CLI process boundary.
- Treat local storage as owned user data with explicit import/export behavior.
- Make command execution explicit through preview, shell context, working
  directory, environment source, variable and option review, sensitive
  materialization approval, and confirmation for risky commands.
- Keep secrets as references to a future vault for sensitive defaults, not raw
  values in command templates.
- Treat command packs as reviewable templates and metadata, not executable
  install scripts.
- Keep optional sync, API, plugin, or remote collaboration surfaces deferred
  until real requirements exist.

arc42 describes the Solution Strategy section as a concise explanation of
fundamental decisions and approaches to key quality goals
([arc42 section 4](https://docs.arc42.org/section-4/)). This first pass
therefore records product-level strategy without committing to modules,
libraries, package managers, or desktop frameworks.

## Building Block View

The current implementation foundation has three durable workspace package
boundaries:

| Building block | Responsibility | Current boundary |
| --- | --- | --- |
| `packages/core` (`@commandary/core`) | Shared domain model, validation, advisory safety classification, variable resolution, storage contracts, storage snapshot/migration result types, and import/export bundle, planning, validation, and pure in-memory apply behavior. Future shared behavior should own option/default/prompt planning, secret-reference rules, command pack validation, dynamic selection planning, and copy/run preparation where practical. | Adapter-neutral TypeScript package. It must not use CLI presentation, Node filesystem APIs, shell execution, clipboard APIs, prompts, desktop UI, or the Node storage adapter. |
| `packages/storage-node` (`@commandary/storage-node`) | Node.js JSON file storage adapter implementing the shared storage contract for versioned command-library snapshots. | Node filesystem adapter with explicit caller-provided file path. JSON is local persistence only, not import/export, API, sync, plugin, or OpenAPI format. |
| `apps/cli` (`@commandary/cli`) | CLI foundation process boundary, argument parsing, structured CLI result model, stdout/stderr writing, help/version output, and unknown-command failure. | Current CLI foundation only. Product commands for CRUD, listing/search, copy, run, storage, import/export, prompts, clipboard, and shell execution are not implemented. |

The future visual desktop/interface is not implemented. When introduced, it
must consume shared core behavior rather than duplicating validation, safety,
variables, options, defaults, storage, import/export, redaction, secrets,
command packs, or copy/run rules.

## Runtime View

Current implemented runtime paths are intentionally narrow:

- CLI foundation parsing routes no arguments or `help`/`--help` to help
  output, `version`/`--version` to version output, and unsupported commands or
  flags to structured failure.
- Shared validation functions return structured issue data with codes, paths,
  messages, and severity for normal invalid input.
- Shared variable resolution returns redacted previews by default and exposes
  materialized command text only when an explicit materialization mode is used.
- Shared safety evaluation classifies command data and copy/run intents into
  advisory warnings, blocked reasons, and confirmation requirements. It does
  not execute commands and is not a sandbox.
- Shared import/export planning treats bundles as untrusted, produces review
  and sensitivity warnings, and does not mutate storage, execute commands,
  resolve variables, access the filesystem, access the clipboard, or call
  storage adapters during planning.
- The Node storage adapter loads and saves versioned JSON snapshots at an
  explicit caller-provided file path and reports structured storage results.

Future runtime views should cover product command scenarios once those
workflows exist, such as copying a command, running a command with variables,
using a secret reference, reviewing a command pack, importing a library from a
CLI command or desktop UI, and blocking or confirming risky execution. arc42
frames Runtime View as focused on important scenarios rather than every
workflow
([arc42 section 6](https://docs.arc42.org/section-6/)).

## Deployment View

Commandary runs locally as a TypeScript/Node.js pnpm workspace during the
current foundation. No package distribution, build artifact, release process,
desktop delivery, backend deployment, sync deployment, or HTTP API deployment
is defined.

The Node storage adapter writes to a caller-provided local file path. No
default app data directory, environment-based discovery, encryption, keychain,
backup, or recovery deployment model is selected.

## Crosscutting Concepts

arc42 uses Crosscutting Concepts for practices and patterns that affect
multiple building blocks ([arc42 section 8](https://docs.arc42.org/section-8/)).

Stable crosscutting concepts for Commandary:

- Command execution safety: execution must be explicit, previewed, and tied to
  visible shell, working directory, workspace, and environment context.
- Copy vs run separation: copying a command and executing a command are
  different user intents and must remain distinct in CLI and future
  desktop/interface flows.
- Shared validation: command definitions, variables, tags, workspace paths,
  storage references, imports, and exports are validated by shared core/domain
  logic through structured issue data.
- Assisted command planning: future prompt, option, default, secret-reference,
  dynamic-selection, preview, and confirmation planning should live in shared
  core/domain behavior where practical.
- Advisory safety classification: shared safety evaluation returns warnings,
  blocked reasons, and confirmation requirements. It is not a shell parser,
  sandbox, or compliance guarantee.
- Variable substitution safety: substitution is previewable, redacts
  sensitive values by default, and materializes command text only through an
  explicit materialization mode.
- Secrets and sensitive values: real credentials must not be stored in command
  templates or sensitive literal defaults. Future reusable sensitive defaults
  use secret references to encrypted vault values when vault support exists.
- Command packs: packs are reviewable templates and metadata. They must not
  include real secrets, execute on install, or bypass import, validation,
  redaction, and safety boundaries.
- Local data ownership: shared storage snapshots and the Node JSON adapter keep
  local data user-owned, explicit about file paths, and sensitive because they
  may contain command text, paths, metadata, non-sensitive defaults, secret
  references or aliases, markers, and safety metadata.
- Import/export safety: imported bundles are untrusted until validated and
  planned. Storage JSON is not the import/export contract.
- Diagnostics and logging: logs should help troubleshoot behavior without
  recording raw secrets or sensitive command values.

## Architecture Decisions

Architectural decisions should be recorded in `docs/adr/` when they are
durable product or architecture decisions. ADRs must not be used as issue
logs, validation logs, roadmap progress, PR state, or PM approval history.

See [ADR guidance](../../adr/README.md).

## Quality Requirements

Initial quality scenarios:

| Quality | Scenario |
| --- | --- |
| Safety | Before a command is run, the user can see the final command text, shell, working directory, environment source, and workspace context. |
| UX clarity | Normal product flows guide users through prompts, defaults, choices, redacted previews, and confirmations instead of requiring long Commandary flag chains. |
| Security | Untrusted import bundles are validated and planned before apply behavior, and planning does not mutate storage or execute commands. |
| Maintainability | CLI and future desktop/interface flows call shared core/domain logic for validation and safety classification. |
| Testability | Variable resolution and risky command classification can be tested without a terminal UI or desktop UI. |
| Local-first portability | Local storage uses explicit caller-provided paths, and import/export uses a portable bundle contract separate from storage JSON. |
| Copy/run clarity | Copy and run actions are visually and behaviorally distinct. |
| Future extensibility | A future desktop/interface can reuse command search, validation, variable resolution, import/export, storage, and safety behavior without reimplementing those rules. |

## Risks and Technical Debt

- C4 and arc42 docs can become misleading if they describe future containers as
  completed implementation. Future updates must keep implementation status
  clear.
- Command execution is inherently risky. Convenience features can weaken safety
  if preview, confirmation, environment handling, or logging rules are
  inconsistent.
- Local-first storage can expose sensitive data if users store credentials or
  place command libraries in synced/shared folders without understanding the
  risk.
- Raw inline secrets or sensitive literal defaults would weaken redaction,
  export, and review boundaries.
- Command packs can become hidden execution or plugin surfaces if they are not
  constrained to templates, metadata, validation, and review.
- Dynamic selections can overreach if workspace inspection adapters silently
  read arbitrary files, environment variables, or secrets.
- Duplicating validation or safety logic in UI adapters would create divergent
  behavior between CLI and future desktop/interface flows.
- Adding API, sync, plugin, command execution, clipboard, storage CLI,
  import/export CLI, secrets vault, command packs, dynamic selections, or
  desktop surfaces without shared core ownership could fragment product
  semantics and security behavior.
- Treating CLI foundation behavior as full product CLI behavior would create
  false user-facing claims.

## Glossary

| Term | Meaning |
| --- | --- |
| Command | A reusable shell command or command template managed by Commandary. |
| Command library | The local collection of saved commands and metadata. |
| Workspace | A project or local context where commands are organized and used. |
| Tag | A label used to classify and search commands. |
| Variable | A placeholder resolved before copy or run. |
| Sensitive variable | A variable whose value should be hidden or redacted except when explicitly materialized by the user. |
| Option | A guided product choice that may render an underlying tool flag, argument, or value. |
| Secret reference | A reference to a future vault entry that shows an alias or redaction marker instead of a raw value. |
| Secrets vault | Future encrypted local storage for real secret values kept separate from command templates. |
| Command pack | A future reviewable pack of templates, variables, options, defaults, safety metadata, tags, environment metadata, descriptions, and examples without real secrets. |
| Dynamic selection | A future scoped choice list produced from explicit metadata, workspace inspection, or tool output after adapter authorization. |
| Environment source | The declared source of environment values that may influence a command. |
| Copy | Place command text on the clipboard without executing it. |
| Run | Execute a command through an explicit shell/terminal path. |
| Import | Bring command definitions from an external file or source into the local library after validation. |
| Export | Write command definitions out of the local library for backup, sharing, or migration. |
| Shared core/domain logic | Product rules reused by CLI and future desktop/interface adapters. |
| Execution adapter | Boundary responsible for handing an approved command to the local shell or terminal context. |
| Future desktop/interface | A future visual product surface that should consume shared core/domain behavior; it is not documented here as implemented. |
