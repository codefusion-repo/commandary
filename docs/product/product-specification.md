# Commandary Product Specification

## 1. Product Summary

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.

Commandary is a long-term product. First milestone scope controls delivery
sequence only and must not lower the quality bar for architecture, safety,
security, maintainability, documentation, validation, future extensibility, or
interface quality.

The first implementation path is CLI-first. CLI-first is sequencing only, not a
CLI-only product boundary. A future visual desktop/interface is a first-class
product direction and must consume the same shared core/domain product rules.

The implementation foundation uses a pnpm workspace with `packages/core`,
`packages/storage-node`, and `apps/cli`. The shared core package contains
domain, validation, safety, variable, storage, and import/export contracts and
behavior. The Node storage package provides a JSON file persistence adapter
behind the shared storage contract. The CLI foundation currently exposes
help/version behavior and unknown-command failure only; product commands remain
future behavior.

## 2. Product Goals

- Provide local-first data ownership for a user-owned command library.
- Let users save and reuse project commands instead of rediscovering or
  copying them from scattered notes.
- Organize commands by workspace so project context is explicit.
- Support tags and environment metadata for filtering, discovery, and safety
  context.
- Keep command copy and command run flows separate and explicit.
- Resolve variables before copy or run in a way users can inspect.
- Support sensitive prompted values without storing real secrets by default.
- Provide import/export portability for backup, migration, and controlled
  sharing.
- Treat command execution safety as a product-level requirement.
- Deliver the first implementation path through a CLI.
- Preserve a future visual desktop/interface as a first-class product
  direction.
- Keep shared core/domain consistency across CLI and future visual adapters.

## 3. Non-Goals

The following surfaces are excluded unless separately authorized:

- Backend or SaaS product scope.
- Accounts, authentication, authorization, sessions, OAuth/OIDC, or user
  identity systems.
- Cloud sync, remote backup, or multi-device conflict handling.
- Team collaboration.
- Marketplace features.
- AI command generation.
- Plugin system.
- Remote execution.
- Terminal emulator.
- OpenAPI contracts or `docs/api/`.
- HTTP API, local daemon API, backend API, sync API, or plugin API.
- Mobile application.
- Package distribution or release process.
- Desktop implementation in Cycle 1.
- Implementation code changes or changes to accepted implementation
  language/runtime, package manager, repository package boundaries, storage
  adapter boundaries, or desktop framework selection in this specification.

## 4. Product Principles

- Local-first by default: Commandary must work without assuming a backend,
  account, network service, or cloud storage.
- User-owned data: command-library data belongs to the local user and selected
  storage adapter behavior must be documented without implying a default app
  data location or hidden storage discovery.
- Copy and run are separate intents: copying command text must never imply
  execution.
- Command execution is risky and explicit: run flows require visible context,
  preview, shared safety decisions, and deliberate user intent.
- Shared core/domain owns product semantics: validation, variable resolution,
  safety classification, import/export rules, storage rules, redaction, and
  copy/run semantics belong in shared product logic where practical.
- CLI-first is sequencing, not CLI-only: CLI delivery must not narrow the
  product architecture.
- Future visual interface consumes shared core/domain behavior and must not
  fork security-critical or product-defining rules.
- No hidden scope expansion: sync, API, backend, plugin, marketplace, AI, team,
  account, package distribution, and release surfaces require separate scope.
- No speculative API docs: OpenAPI and `docs/api/` wait until an HTTP API or
  equivalent API surface exists or is explicitly authorized.
- No live traceability in durable docs: product docs must not store issue
  state, PR state, branch state, validation output, roadmap progress, release
  readiness, approval history, or implementation progress.

## 5. User Personas / Users

This specification uses source-backed user categories only and does not claim
market research.

- Individual developer: saves commands they repeatedly use across local
  projects and wants fast search, copy, and explicit run behavior.
- Full-stack developer: works across application, database, infrastructure,
  test, and deployment-adjacent commands where environment context matters.
- Developer working across multiple projects/workspaces: needs project-aware
  organization so commands are not mixed across unrelated repositories or
  local contexts.
- Future visual-interface user: wants command CRUD, filtering, copy, and run
  flows without memorizing CLI commands, while receiving the same safety and
  redaction decisions.

## 6. Core User Problems

- Developers reuse long, risky, project-specific commands.
- Commands are hard to remember, especially when they include flags, paths,
  environment choices, or command chaining.
- Commands vary by workspace and environment.
- Copying commands from notes, chat, docs, or old files can be unsafe, stale,
  or missing context.
- Running commands without seeing shell, working directory, workspace, or
  environment source can be risky.
- Secrets, sensitive prompted values, workspace paths, environment metadata,
  and resolved command values must not leak through storage, previews, logs,
  diagnostics, exports, or clipboard output by default.

## 7. User Intents

Commandary must distinguish these product intents:

- Save command: add a reusable command or command template to the local
  command library.
- Edit command: modify command metadata, command text/template, variables,
  workspace association, tags, environment metadata, sensitivity metadata, or
  safety metadata.
- Delete command: remove a command from the local command library through an
  explicit destructive action.
- List/search commands: discover commands by title/name, description,
  workspace, tags, environment metadata, or other supported metadata.
- Show command details: inspect command text/template, variables, workspace,
  tags, environment metadata, safety metadata, and sensitivity markers.
- Copy command: materialize command text for clipboard use without executing
  it.
- Run command: execute a previewed command through an explicit local
  shell/terminal path.
- Define/manage workspace: represent a project or local context used to group
  and filter commands.
- Define/use tags: apply flexible labels for discovery and grouping.
- Define/use environment metadata: record explicit environment context such as
  local, development, staging, production, or test where product decisions
  allow.
- Resolve variables: turn placeholders into concrete values before copy or
  run.
- Provide sensitive prompted value: supply a value at runtime that is redacted
  by default and materialized only for the approved action.
- Import command library: bring external command-library data into Commandary
  only after validation and review.
- Export command library: write command-library data for backup, migration, or
  controlled sharing while preserving safety and sensitivity metadata where
  applicable.

## 8. Domain Model

The domain model is product-level. It does not choose a storage schema,
database, serialization format, programming language, module layout, or UI
framework.

| Concept | Product definition |
| --- | --- |
| Command | A reusable shell command or command template managed by Commandary. |
| Command library | The local collection of saved commands and metadata owned by the user. |
| Workspace | A project or local context where commands are organized and used. |
| Tag | A flexible label used to classify, search, and filter commands. |
| Environment | Product metadata that describes the context where a command is intended or resolved, such as local, development, staging, production, or test if supported by later product decisions. |
| Variable | A placeholder in a command template that is resolved before copy or run. |
| Sensitive variable | A variable whose resolved value must be hidden or redacted except when explicitly materialized by the user for an approved action. |
| Environment source | The declared source of environment values that may affect a command, such as user-provided values, local environment variables, or a future authorized environment-file integration. |
| Copy intent | A user action to place command text on the clipboard without execution. |
| Run intent | A user action to execute a command through an explicit local shell/terminal path. |
| Safety classification | Shared product output describing risk signals, warnings, required confirmations, and whether an action can proceed. |
| Import/export bundle | A portable command-library exchange artifact defined by the shared core import/export contract. Storage JSON is not the import/export format. |
| Local storage | User-owned storage for the command library. Shared storage contracts and a Node JSON file adapter exist, but no default app data location is selected. |
| Shared core/domain | Product logic that owns validation, variable resolution, safety, import/export, storage rules, redaction, and copy/run semantics where practical. |
| CLI adapter | First user-facing adapter over shared core/domain behavior. The current foundation supports help/version and unknown-command failure only. |
| Future visual desktop/interface adapter | Future visual adapter that consumes shared core/domain behavior and presents command CRUD, filtering, copy, run, prompts, warnings, and confirmations. |

Relationships:

- A command library contains commands and related metadata.
- A command may be associated with a workspace, tags, environment metadata,
  variables, sensitivity metadata, and safety metadata.
- Variables are resolved before copy or run; sensitive variables use redacted
  previews by default.
- Copy and run intents consume a resolved command payload produced by shared
  core/domain logic.
- Safety classification applies to copy/run preparation, imports, risky
  commands, production context, and sensitive value materialization.
- CLI and future visual adapters consume shared core/domain decisions instead
  of owning product semantics independently.

## 9. Command Model

A command record must be understandable as product data before any storage
implementation exists. Likely product-level fields or concepts include:

- Stable identity, such as an `id`, without defining storage mechanics.
- Title or name.
- Command text or command template.
- Description.
- Workspace association.
- Tags.
- Environment metadata.
- Variables and variable metadata.
- Sensitivity metadata, including sensitive variable markers.
- Safety metadata, including risk classification hints or required review
  markers where product rules support them.
- Product-level timestamps or audit-like metadata only when they describe the
  command itself, such as command creation or update metadata. They must not
  store repository issue state, PR state, branch state, validation output, or
  roadmap progress.

The command model must not be treated as a database schema, file format, API
contract, OpenAPI schema, or implementation module design.

## 10. Workspace, Tags, and Environment Model

Workspaces are project or context organization boundaries. A workspace should
help users keep commands tied to the local project, repository, directory, or
context where those commands make sense. Workspace metadata also contributes to
run context because working directory and project context must be visible
before execution.

Tags are flexible labels. They support user-defined organization and search
without replacing workspaces. Tags can represent areas such as database,
testing, deployment, cleanup, dependency management, or any later product
category, but this specification does not lock a fixed taxonomy.

Environment metadata is explicit command context. Product examples include
local, development, staging, production, and test, unless later product
decisions change the allowed model. Environment metadata must support safety
decisions, especially production warnings and confirmations when production
context is declared or inferable.

Environment source is distinct from environment metadata. It describes where
the values that affect a command come from. Run flows must show the
environment source before execution.

## 11. Variables and Sensitive Prompted Values

Variables let command templates defer specific values until copy or run time.
Shared core/domain logic should validate variable names, defaults, sensitive
markers, and resolved values.

Required behavior:

- Variable placeholders are declared in command templates and resolved before
  copy or run when required.
- Defaults may be supported only when product and implementation decisions
  define safe behavior for them.
- Future runtime prompt flows collect values that are not already resolved.
- Sensitive prompted values are marked as sensitive and are redacted by default
  in previews, logs, diagnostics, exports, and clipboard output unless the user
  explicitly materializes them for the approved action.
- Before copy or run, Commandary must show the final command or an appropriate
  redacted preview.
- Materialization of sensitive values must be explicit when needed for copy or
  run.
- Commandary must not store real secrets in command definitions by default.
- Raw sensitive values must not appear in logs, diagnostics, or exports by
  default.
- Commands must not silently pull secrets from hidden sources.
- If a command cannot be safely resolved, the run flow must not proceed.

External secret manager, OS keychain, or environment-injection integrations are
future decisions and are not selected here.

## 12. Copy vs Run Behavior

Copy and run are separate product intents.

Copy behavior:

- Copy places command text on the clipboard.
- Copy does not execute the command.
- Copy must show the final command or appropriate redacted preview before the
  user copies it.
- Copy must follow shared variable resolution, sensitivity, and redaction
  decisions.

Run behavior:

- Run requires explicit execution intent.
- Run must show the final command or appropriate redacted preview before
  execution.
- Run must show shell or execution context before execution.
- Run must show working directory before execution.
- Run must show workspace context before execution.
- Run must show environment source before execution.
- Run must use shared safety decisions, including risk warnings and required
  confirmations.
- Production-affecting commands or commands resolved in declared/inferable
  production context require deliberate confirmation.
- Hidden mutation between preview and execution is forbidden. Any changed
  payload, variable value, shell context, working directory, workspace, or
  environment source requires a new preview and confirmation cycle.

## 13. Command Execution Safety Requirements

Command execution safety is a product-level architecture constraint. Commandary
can reduce hidden or accidental risk, but it cannot make arbitrary shell
commands safe.

Required safety behavior:

- No automatic execution.
- No sandboxing claim.
- Copy and run remain separate actions.
- Run flows require explicit intent.
- Final command preview is visible before copy or run.
- Shell or execution context is visible before run.
- Working directory is visible before run.
- Workspace context is visible before run.
- Environment source is visible before run.
- Risky command detection is performed by shared core/domain logic where
  practical and surfaced consistently by adapters.
- Risk signals may include destructive file operations, privilege escalation,
  network transfer, package/dependency mutation, database migration or
  deletion, production environment names or endpoints, disabled safeguards,
  shell chaining, command substitution, redirection, or other constructs that
  can hide behavior.
- Production confirmation is required when production context is declared or
  inferable.
- Variable substitution must be validated, previewable, and designed to avoid
  hidden injection paths.
- Sensitive prompted values are redacted by default and materialized only for
  explicitly approved actions.
- Imported command libraries are untrusted until parsed, validated, normalized,
  and reviewed.
- Logs and diagnostics redact or omit sensitive values and hidden environment
  values.
- The execution payload previewed and approved is the payload handed to the
  execution boundary.

## 14. Local-First Storage and Data Ownership Expectations

Commandary is local-first by default. User command-library data is owned
locally by the user. The product foundation must not assume SaaS accounts,
backend services, remote storage, team collaboration, or cloud sync.

Storage expectations:

- Shared storage contracts exist in `packages/core` for versioned snapshots,
  structured storage results, availability checks, and migration contracts.
- The first concrete adapter exists in `packages/storage-node` as a Node.js
  JSON file adapter behind the shared storage contract.
- The Node storage adapter persists local JSON snapshots through an explicit
  caller-provided file path.
- No default app data directory, environment-variable discovery, CLI
  configuration, hidden storage location, encryption, keychain, backup, or
  recovery mechanism is selected.
- Storage JSON is local persistence only. It is not the portable
  import/export contract, sync format, public API format, OpenAPI contract, or
  plugin format.
- Local storage preserves command templates, non-secret defaults, command
  metadata, safety metadata, sensitivity markers, workspace metadata, and
  environment metadata as required by product behavior.
- Raw prompted sensitive runtime values are not stored by default.
- Local files can still expose sensitive data if users store secrets, use
  sensitive defaults, or place libraries in synced, shared, or public
  locations.
- Synced folders, shared drives, Git repositories, remote APIs, and cloud
  accounts must not be treated as private or safe by default.
- Export/import portability is a product expectation.
- Sync remains future-facing and requires explicit scope, threat modeling,
  architecture decisions, and security requirements before design or
  implementation.

## 15. Import/Export Expectations

Import/export supports portability, backup, migration, and controlled sharing.
The shared core implementation defines a versioned, adapter-neutral
Commandary import/export bundle contract and planning behavior. File
serialization, CLI command syntax, desktop UI, sync format, API format, and
plugin format remain deferred.

Import expectations:

- Imports are untrusted input.
- Import must not execute commands.
- Import must validate structure, permitted fields, field types, size limits,
  paths, command metadata, variable metadata, safety metadata, and sensitivity
  markers according to the shared core bundle contract.
- Import should reject or quarantine unknown unsafe fields by default.
- Import must avoid unsafe deserialization and parser modes that can execute
  code.
- Imported risky or production-affecting commands must be marked for review
  before run behavior is allowed.
- Import should preserve safety metadata and sensitive markers where present.
- Import planning must happen before apply and must not mutate storage,
  execute commands, resolve variables, access the filesystem, access the
  clipboard, or call storage adapters.

Export expectations:

- Export should preserve safety metadata and sensitivity markers where
  applicable.
- Export must make content and sensitivity implications clear to the user.
- Export must warn that exported or synced command libraries can expose command
  text, workspace paths, metadata, variable defaults, and sensitive markers.
- Raw sensitive prompted values must not be exported by default.
- Export planning must include sensitivity warning metadata before creating a
  portable bundle.

## 16. CLI Product Behavior

The CLI is the first implementation path. CLI product behavior should expose
the core command-library workflows while delegating product semantics to shared
core/domain logic.

The current CLI foundation supports:

- `help` and `--help`.
- `version` and `--version`.
- Unknown-command and unexpected-argument failure through structured CLI
  result data.

Current CLI foundation behavior does not execute commands, use the clipboard,
prompt for variables, call storage behavior, or call import/export behavior.

Future CLI behavior at product level includes:

- Add/create command.
- Edit/update command.
- Delete command.
- List/search commands.
- Show command details.
- Copy command.
- Run command with preview, context display, safety warnings, variable prompts,
  redaction, and required confirmations.
- Import command library.
- Export command library.
- Filter or scope commands by workspace, tags, and environment metadata.
- Present validation and safety results returned by shared core/domain logic.

This specification does not define final command syntax. Any future command
examples in implementation issues must be source-backed or explicitly marked
as illustrative and non-final.

## 17. Future Visual Desktop/Interface Expectations

The future visual desktop/interface is a first-class product direction but is
not a Cycle 1 implementation.

Expected future interface capabilities:

- Visual command CRUD.
- Workspace, tag, and environment filtering.
- Clear copy vs run UI separation.
- Safety warnings and deliberate confirmations.
- Variable prompt UI.
- Sensitive value redaction UI.
- Command detail views that show command text/template, workspace, tags,
  environment metadata, variables, sensitivity markers, and safety metadata.
- Import/export UI only through the same shared rules used by other adapters.

The future visual desktop/interface must consume shared core/domain logic for
validation, safety classification, variable resolution, import/export rules,
storage rules, redaction decisions, and copy/run semantics. It must not
duplicate or fork those rules in UI-only behavior.

Desktop framework, packaging, OS integration, notifications, keychain use, and
platform support remain deferred decisions.

## 18. Shared Core/Domain Ownership

Shared core/domain logic owns product-defining and security-sensitive
semantics where practical. Adapters own interaction, presentation, local I/O
integration, and adapter-specific ergonomics.

The current `packages/core` implementation owns:

- Domain types and constructors for command libraries, commands, workspaces,
  tags, environments, variables, copy/run intents, safety metadata, storage
  references, and import/export placeholders.
- Structured validation results with issue codes, paths, messages, and
  severity.
- Variable placeholder extraction, resolution, redacted previews, explicit
  materialization modes, and sensitive value metadata.
- Advisory command safety classification, warning, blocking, and confirmation
  result data.
- Storage contracts for snapshots, adapters, results, availability, and
  migrations.
- Import/export bundle contracts, validation, export planning, import
  planning, and pure in-memory import apply behavior.

Future adapters must still implement user interaction, prompts, clipboard
integration, shell handoff, storage command UX, import/export command UX, and
desktop/interface presentation only when separately scoped.

CLI and future visual desktop/interface adapters must consume these shared
decisions so product behavior remains consistent across interfaces.

## 19. Security and Privacy Requirements Summary

Commandary security requirements use selected OWASP ASVS v5.0.0 topics as a
baseline source. This is not an ASVS compliance claim, certification claim,
audit result, or complete ASVS profile.

Security and privacy expectations:

- Shell command execution is dangerous functionality.
- Command execution must be explicit, previewed, context-aware, and separate
  from copy behavior.
- OS command injection risk must shape variable resolution, preview behavior,
  execution adapter decisions, and validation.
- Input validation applies to command names, command bodies, tags, workspace
  identifiers, variable names, variable defaults, environment metadata, paths,
  import metadata, and export metadata.
- Import validation must treat external command libraries as untrusted.
- Secrets should not be stored in command definitions by default.
- Sensitive variables and prompted values must be classified, redacted by
  default, and materialized only for approved actions.
- Local storage is sensitive because it may contain command text, workspace
  paths, metadata, variable defaults, safety markers, and sensitivity markers.
- Logs and diagnostics must redact or omit raw sensitive values and hidden
  environment values.
- Clipboard materialization can expose sensitive values and must follow the
  user's explicit copy/materialization intent.
- Future API, authentication, authorization, OAuth/OIDC, session, transport,
  sync, backend, plugin, and web security surfaces are out of scope until those
  surfaces are explicitly introduced.

## 20. Operations and Local Development Expectations

Implementation tooling uses TypeScript on Node.js with a pnpm workspace. This
specification does not own the full operations command list; stable local
commands belong in `docs/operations/local-development.md`.

Operational expectations:

- Local setup should remain reproducible through declared workspace package
  files and the workspace lockfile.
- Setup documentation should identify required runtime versions, system
  dependencies, optional dependencies, supported operating systems or shells,
  local user data location, and safe reset or migration procedures.
- Dependencies must be explicit and must not rely on hidden global project
  tools beyond documented local prerequisites.
- Secrets must not be committed to repository files, documentation, examples,
  fixtures, or sample command libraries.
- Environment variables are runtime inputs, not durable product state or
  committed secrets.
- Validation commands should be documented only when real tooling exists.
- Local storage and migration behavior should document access expectations,
  backup, migration, invalid-data recovery, and sensitive value handling as
  storage UX is introduced. No default app data directory is selected.
- Import/export operations should be repeatable, explicit, validating, and
  non-executing.
- Diagnostics and logging should use useful stable metadata while redacting or
  omitting sensitive values and hidden environment values.
- One-off maintenance operations should state purpose, scope, preconditions,
  expected local data touched, rollback or recovery guidance where practical,
  and required confirmations for destructive actions.

## 21. Out-of-Scope Surfaces

The following surfaces are outside this product specification and first
implementation foundation unless separately authorized:

- Backend.
- SaaS/accounts.
- Cloud sync.
- Team collaboration.
- Marketplace.
- AI command generation.
- Plugin system.
- Remote execution.
- Terminal emulator.
- OpenAPI contracts.
- `docs/api/`.
- HTTP API, local daemon API, backend API, sync API, or plugin API.
- Mobile app.
- Package distribution or release process.
- Desktop implementation in Cycle 1.
- Sync architecture.
- Plugin architecture.
- Backend/API design.
- Changes to the selected implementation language/runtime, package manager,
  repository package boundaries, or storage adapter boundaries without a
  separate accepted decision.
- Desktop framework selection.
- CI, release tags, releases, settings changes, labels, or milestones.
- Live roadmap progress tracking.

## 22. Product Acceptance Criteria

Product-level acceptance criteria:

- The command library can model reusable commands and command templates.
- Workspace, tags, and environment metadata are defined as product concepts.
- Variable placeholders, runtime prompts, sensitive prompted values, redaction,
  and explicit materialization are defined.
- Copy and run behavior are distinct and explicit.
- Run behavior includes command preview, shell/execution context, working
  directory, workspace, environment source, safety warnings, and required
  confirmations.
- Command execution safety behavior is defined as product-level architecture,
  including no automatic execution and no sandboxing claim.
- Local-first ownership is defined without assuming backend, account, or cloud
  sync.
- Import/export expectations are defined with untrusted imports, no execution
  during import, validation, and preservation of safety/sensitivity metadata.
- CLI-first is defined as implementation sequencing only.
- Future visual desktop/interface direction is first-class and consumes shared
  core/domain behavior.
- Shared core/domain ownership is defined for validation, variables, safety,
  import/export, storage rules, redaction, and copy/run semantics.
- Security and privacy expectations are summarized from the selected security
  baseline without creating unsupported requirements.
- Operations expectations avoid fake tooling and document only commands backed
  by real repository tooling.
- Out-of-scope surfaces are explicit.
- Major product requirements trace to fixed documentation, accepted ADRs, or
  roadmap analysis.

## 23. Future Decision Points

| Deferred decision | Evidence needed before deciding |
| --- | --- |
| Node.js version pinning policy | Maintained LTS support window, local development ergonomics, package manager compatibility, and future distribution expectations. |
| Desktop framework | Desktop product requirements, target platforms, shared core integration model, security implications, storage/clipboard/keychain considerations, and packaging constraints. |
| Default storage location and user storage UX | CLI and future desktop storage workflows, platform conventions, permission expectations, backup/recovery guidance, and sensitive data handling. |
| Storage migrations beyond version detection | Real migration scenarios, recovery expectations, destructive behavior policy, backup requirements, and validation coverage. |
| Import/export file serialization and adapter UX | Portable bundle contract, parser safety, user warning UX, CLI command syntax, desktop file picker behavior, and compatibility needs. |
| Shell execution adapter | Safety engine contract, shell compatibility, structured process invocation options, preview/execution payload identity requirements, working-directory handling, environment handling, and redaction constraints. |
| Package distribution strategy | Implementation stack, target platforms, local installation expectations, update model, support expectations, and explicit release authorization. |
| Release process | Distribution strategy, validation evidence model, versioning policy, changelog needs, maintainer workflow, and explicit authorization for tags/releases/settings. |
| Sync design | Explicit product problem statement, threat model, conflict model, local-first impact, account/backend decisions, security requirements, and architecture decisions. |
| API design | Explicit API use case, ownership, threat model, authentication/authorization model if needed, versioning, validation strategy, and authorization for the API surface. |
| Plugin/backend design | Explicit product need, permission model, threat model, extension or service boundary, contract format, validation strategy, and security requirements. |
| OpenAPI ownership | Existence or authorization of an HTTP API or equivalent HTTP contract, source contract location, validation process, security schemes, examples, and versioning policy. |
| External secret manager or OS keychain integration | Threat model, user data classification, supported platforms, materialization rules, failure behavior, and explicit product scope. |

## 24. Traceability Matrix to Source Docs and ADRs

| Product requirement | Source basis |
| --- | --- |
| Local-first command library product identity | `AGENTS.md`; `docs/architecture/arc42/index.md`; `docs/architecture/c4/system-context.md`; ADR 0001; roadmap analysis; umbrella roadmap issue |
| Long-term product quality bar and first milestone sequencing | `AGENTS.md`; `docs/architecture/arc42/index.md`; `docs/research/fixed-documentation-foundations.md`; roadmap analysis; umbrella roadmap issue |
| CLI-first as sequencing, not CLI-only | `AGENTS.md`; `docs/architecture/arc42/index.md`; `docs/architecture/c4/system-context.md`; `docs/architecture/c4/container.md`; ADR 0002; roadmap analysis; umbrella roadmap issue |
| Future visual desktop/interface as first-class direction | `docs/architecture/arc42/index.md`; `docs/architecture/c4/system-context.md`; `docs/architecture/c4/container.md`; ADR 0002; `docs/security/technical-security-requirements.md`; roadmap analysis |
| Shared core/domain ownership | ADR 0002; `docs/architecture/arc42/index.md`; `docs/architecture/c4/container.md`; `docs/security/command-execution-safety.md`; `docs/security/technical-security-requirements.md`; roadmap analysis |
| Command library, command, workspace, tag, variable, sensitive variable, copy, run, import, export glossary | `docs/architecture/arc42/index.md`; `docs/architecture/c4/container.md`; roadmap analysis |
| Workspace, tag, and environment organization | `docs/architecture/arc42/index.md`; `docs/architecture/c4/system-context.md`; `docs/security/technical-security-requirements.md`; roadmap analysis; umbrella roadmap issue |
| Copy vs run separation | ADR 0003; `docs/security/command-execution-safety.md`; `docs/security/technical-security-requirements.md`; `docs/architecture/arc42/index.md`; roadmap analysis |
| Explicit run preview and visible context | ADR 0003; `docs/security/command-execution-safety.md`; `docs/architecture/arc42/index.md`; `docs/architecture/c4/container.md`; `docs/security/technical-security-requirements.md` |
| Risky command detection and production confirmation | ADR 0003; `docs/security/command-execution-safety.md`; `docs/security/technical-security-requirements.md`; roadmap analysis |
| No automatic execution and no sandboxing claim | ADR 0003; `docs/security/command-execution-safety.md`; `docs/architecture/arc42/index.md` |
| Variable resolution and sensitive prompted values | ADR 0002; ADR 0003; `docs/security/command-execution-safety.md`; `docs/security/technical-security-requirements.md`; `docs/architecture/arc42/index.md`; roadmap analysis |
| Local storage ownership, shared storage contracts, and Node JSON adapter boundary | ADR 0001; ADR 0009; ADR 0010; `docs/architecture/arc42/index.md`; `docs/architecture/c4/container.md`; `docs/security/technical-security-requirements.md`; `docs/operations/local-development.md`; roadmap analysis |
| Import/export portability and untrusted import handling | ADR 0001; ADR 0002; ADR 0003; `docs/security/command-execution-safety.md`; `docs/security/technical-security-requirements.md`; `docs/operations/local-development.md`; roadmap analysis |
| OpenAPI and `docs/api/` exclusion until API exists | ADR 0004; `docs/research/fixed-documentation-foundations.md`; `docs/architecture/arc42/index.md`; `docs/security/technical-security-requirements.md`; roadmap analysis |
| Documentation family boundaries and no live traceability | ADR 0005; `docs/adr/README.md`; `AGENTS.md`; `CLAUDE.md`; `docs/operations/local-development.md`; `docs/roadmap/roadmap-analysis.md` |
| ADR practice and future ADR boundaries | `docs/adr/README.md`; ADR 0005; `docs/research/fixed-documentation-foundations.md`; roadmap analysis |
| Security baseline as selected ASVS-derived requirements, not compliance | `docs/security/technical-security-requirements.md`; `docs/research/fixed-documentation-foundations.md`; roadmap analysis |
| Secrets, sensitive data, logs, diagnostics, and redaction | `docs/security/technical-security-requirements.md`; `docs/security/command-execution-safety.md`; `docs/operations/local-development.md`; ADR 0003 |
| Operations and local development expectations without invented tooling | `docs/operations/local-development.md`; `docs/research/fixed-documentation-foundations.md`; `docs/architecture/arc42/index.md`; roadmap analysis |
| Out-of-scope backend, SaaS/accounts, cloud sync, team, marketplace, AI, plugin, remote execution, mobile, API, and release surfaces | ADR 0001; ADR 0004; `docs/architecture/arc42/index.md`; `docs/architecture/c4/system-context.md`; `docs/security/technical-security-requirements.md`; roadmap analysis; umbrella roadmap issue |
| Future decision points for Node version pinning, default storage UX, migration behavior, import/export serialization and UX, shell adapter, desktop framework, distribution, release, sync/API/plugin/backend | `docs/roadmap/roadmap-analysis.md`; `docs/operations/local-development.md`; `docs/architecture/arc42/index.md`; `docs/architecture/c4/container.md`; `docs/adr/README.md` |
