# Commandary Architecture

This document is the first-pass arc42 architecture index for Commandary.
It follows the [arc42 overview](https://arc42.org/overview) as a stable
documentation structure and fills only sections that can be stated without
inventing implementation details.

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.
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
| UX clarity | Users can understand the command, workspace, shell, environment source, and working directory before execution. |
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
  safety classification, import/export rules, storage rules, and durable
  product semantics.
- UI adapters, including the CLI and future desktop/interface, should consume
  shared core/domain decisions instead of duplicating validation or safety
  behavior.
- Command execution safety is a cross-cutting concept that affects command
  storage, preview, variable substitution, environment handling, import,
  logging, and UI behavior.
- Local storage choices, desktop framework, programming language, package
  tooling, sync implementation, and API contracts are not selected here.
- No OpenAPI contract or `docs/api/` documentation exists until an HTTP API or
  equivalent API surface is explicitly introduced.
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
- Optional future sync/API surfaces, which are outside the current boundary.

The future desktop/interface is part of the product direction but is not
documented as an implemented application. It should use shared core/domain
logic when introduced.

## Solution Strategy

Commandary should be shaped as one local-first product with multiple adapters
over time.

Stable strategy:

- Start with CLI workflows because they are closest to command authoring,
  search, copy, and execution.
- Keep a shared core/domain boundary between UI surfaces and product rules.
- Treat local storage as owned user data with explicit import/export behavior.
- Make command execution explicit through preview, shell context, working
  directory, environment source, variable substitution review, and confirmation
  for risky commands.
- Keep optional sync, API, plugin, or remote collaboration surfaces deferred
  until real requirements exist.

arc42 describes the Solution Strategy section as a concise explanation of
fundamental decisions and approaches to key quality goals
([arc42 section 4](https://docs.arc42.org/section-4/)). This first pass
therefore records product-level strategy without committing to modules,
libraries, package managers, or desktop frameworks.

## Building Block View

Placeholder.

The initial building block view should remain high level until implementation
modules exist. Expected top-level containers are described in the
[C4 Container view](../c4/container.md), but those containers must not be read
as completed modules.

## Runtime View

Placeholder.

Future runtime views should cover architecturally relevant scenarios only,
such as copying a command, running a command with variables, importing a
library, and blocking or confirming risky execution. arc42 frames Runtime View
as focused on important scenarios rather than every workflow
([arc42 section 6](https://docs.arc42.org/section-6/)).

## Deployment View

Placeholder.

Commandary is expected to run locally. Packaging, distribution, update,
desktop delivery, and optional sync/API deployment details are intentionally
deferred until those implementation choices exist.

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
  imports, and exports should be validated by shared core/domain logic.
- Variable substitution safety: substitution should be previewable and should
  avoid leaking sensitive prompted values.
- Secrets and sensitive values: real credentials should not be stored in
  command definitions by default and should be redacted from logs, diagnostics,
  exports, and previews where applicable.
- Local data ownership: storage should be documented, portable where possible,
  and explicit about backup, export, and sync risks.
- Import/export safety: imported libraries are untrusted until parsed,
  validated, normalized, and reviewed.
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
| Security | Untrusted imports are validated before they can alter the local command library. |
| Maintainability | CLI and future desktop/interface flows call shared core/domain logic for validation and safety classification. |
| Testability | Variable resolution and risky command classification can be tested without a terminal UI or desktop UI. |
| Local-first portability | The user can understand where local command data lives and how import/export should behave. |
| UX clarity | Copy and run actions are visually and behaviorally distinct. |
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
- Duplicating validation or safety logic in UI adapters would create divergent
  behavior between CLI and future desktop/interface flows.
- Adding API, sync, plugin, or desktop surfaces without shared core ownership
  could fragment product semantics and security behavior.
- Overfilling architecture docs before implementation choices exist would
  create false precision.

## Glossary

| Term | Meaning |
| --- | --- |
| Command | A reusable shell command or command template managed by Commandary. |
| Command library | The local collection of saved commands and metadata. |
| Workspace | A project or local context where commands are organized and used. |
| Tag | A label used to classify and search commands. |
| Variable | A placeholder resolved before copy or run. |
| Sensitive variable | A variable whose value should be hidden or redacted except when explicitly materialized by the user. |
| Environment source | The declared source of environment values that may influence a command. |
| Copy | Place command text on the clipboard without executing it. |
| Run | Execute a command through an explicit shell/terminal path. |
| Import | Bring command definitions from an external file or source into the local library after validation. |
| Export | Write command definitions out of the local library for backup, sharing, or migration. |
| Shared core/domain logic | Product rules reused by CLI and future desktop/interface adapters. |
| Execution adapter | Boundary responsible for handing an approved command to the local shell or terminal context. |
| Future desktop/interface | A future visual product surface that should consume shared core/domain behavior; it is not documented here as implemented. |
