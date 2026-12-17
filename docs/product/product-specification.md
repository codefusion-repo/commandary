# Commandary Product Specification

## 1. Product Summary

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.
Commandary should be an assisted command system, not a flag-heavy wrapper
around long shell commands.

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
help/version behavior, explicit command-library storage initialization,
minimal command add, safe initialized-library inspection, safe command summary
listing with safe returned-command metadata summaries, workspace-filtered
command summary listing, tag-filtered command summary listing, safe command
id/title search with safe returned-command metadata summaries,
workspace-filtered command id/title search, tag-filtered command id/title
search, environment-filtered command summary listing, environment-filtered
command id/title search, selected command detail show with safe metadata detail, minimal
command edit, minimal command delete,
read-only
command pack JSON inspection,
explicit-path workspace create/list/show/edit/delete, explicit-path tag
create/list/show/edit/delete, explicit-path environment metadata
create/list/show/edit/delete, explicit-path environment source
create/list/show, explicit-path command workspace set/clear, explicit-path
command tags set/add/remove/clear, explicit-path command environment
set/clear, explicit-path command environment-source set/clear, and
unknown-command failure; broader product commands remain future behavior. The
implemented metadata commands are local-first CLI behavior over explicit
caller-provided storage files.

## 2. Product Goals

- Provide local-first data ownership for a user-owned command library.
- Let users save and reuse project commands instead of rediscovering or
  copying them from scattered notes.
- Organize commands by workspace so project context is explicit.
- Support tags and environment metadata for filtering, discovery, and safety
  context.
- Keep command copy and command run flows separate and explicit.
- Resolve variables before copy or run in a way users can inspect.
- Support guided options, defaults, and future dynamic selections so users do
  not need to memorize underlying tool flags where practical.
- Make normal CLI product flows no-flags-first while preserving standard
  help/version conventions.
- Support sensitive prompted values and future secret references without
  storing real secrets in command templates.
- Introduce an encrypted secrets vault as a future implementation surface for
  reusable sensitive values.
- Support command packs as reviewable templates and metadata, not executable
  scripts.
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
- Command pack marketplace or plugin system.
- OpenAPI contracts or `docs/api/`.
- HTTP API, local daemon API, backend API, sync API, or plugin API.
- Mobile application.
- Package distribution or release process.
- Implementing product CLI commands beyond the current explicit command-library
  storage initialization, minimal command add/edit/delete, safe command summary
  listing with safe returned-command metadata summaries, workspace-filtered
  list, tag-filtered list, environment-filtered list, safe command id/title
  search with safe returned-command metadata summaries, workspace-filtered
  command id/title search, tag-filtered command id/title search,
  environment-filtered command id/title search, selected command detail show
  with safe metadata detail, read-only pack inspection, explicit-path workspace
  metadata CRUD foundation, explicit-path tag metadata CRUD foundation,
  explicit-path environment metadata CRUD foundation, explicit-path environment
  source create/list/show, explicit-path command workspace set/clear,
  explicit-path command tags set/add/remove/clear, explicit-path command
  environment set/clear, and explicit-path command environment-source
  set/clear; environment-source list/search filters, multi-filter behavior,
  add/edit metadata collection, metadata import/export CLI behavior, copy/run,
  shell execution, clipboard integration, process environment discovery, env
  file reading, secrets vault behavior, backend/API/sync/plugin/OpenAPI,
  desktop/interface behavior, package publication, and release behavior remain
  out of scope unless separately authorized.
- Selecting cryptography beyond the approved initial passphrase-only vault
  profile, keychain integration, external secret manager integration, command
  pack file format, or dynamic selection adapter contract in this
  specification.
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
  option/default/prompt planning, safety classification, import/export rules,
  storage rules, redaction, and copy/run semantics belong in shared product
  logic where practical.
- Assisted command UX: Commandary should guide users through prompts, choices,
  defaults, dynamic options where scoped, previews, warnings, and
  confirmations.
- No-flags-first normal CLI flows: standard help/version flags may remain, but
  normal product workflows should not depend on long Commandary flag chains.
- Secrets by reference: command templates and command records must not store
  raw secret defaults for sensitive variables; future reusable sensitive
  defaults use secret references.
- Command packs are reviewable templates and metadata; installing or adding a
  pack must not execute hidden scripts or include real secrets.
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
- Select guided options: choose product-modeled options that may later render
  underlying tool flags, arguments, or values.
- Use defaults: accept known non-sensitive defaults or future secret
  references instead of re-entering values.
- Resolve dynamic selections: choose from future scoped choices such as Git
  branches, Docker Compose services, npm scripts, Django commands, workspace
  labels, environment labels, or command pack options.
- Provide sensitive prompted value: supply a value at runtime that is redacted
  by default and materialized only for the approved action.
- Manage secret references: associate sensitive variables with future vault
  entries without storing raw values in command templates.
- Review or add command pack: inspect reusable templates and metadata before
  adding them to the local command library.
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
| Environment | Product metadata that describes the context where a command is intended or resolved, such as local, development, staging, production, or test if supported by later product decisions. Production-like metadata is advisory context only. |
| Variable | A placeholder in a command template that is resolved before copy or run. |
| Sensitive variable | A variable whose resolved value must be hidden or redacted except when explicitly materialized by the user for an approved action. |
| Option | A guided product choice that may render an underlying tool flag, argument, or value when a command is prepared. |
| Default | A preselected value source for a variable or option. Non-sensitive defaults may be literal; sensitive defaults use secret references when vault support exists. |
| Dynamic selection | A future scoped choice list derived from explicit metadata, workspace inspection, or tool output after that adapter behavior is authorized. |
| Secret reference | A reference to a future vault entry that identifies a sensitive value by stable id and user-visible alias without storing the raw value in command templates. |
| Secrets vault | A future encrypted local store for real secret values kept separate from command templates and normal export. |
| Command pack | A reviewable collection of command templates, variables, options, metadata, defaults, sensitive markers, safety metadata, descriptions, and examples without real secrets. |
| Environment source | Metadata context that declares where command-affecting values may come from, such as user-provided values, local environment variables, or a future authorized environment-file integration. Current environment source behavior does not resolve values, read `process.env`, or read env files. |
| Copy intent | A user action to place command text on the clipboard without execution. |
| Run intent | A user action to execute a command through an explicit local shell/terminal path. |
| Safety classification | Shared product output describing risk signals, warnings, required confirmations, and whether an action can proceed. |
| Import/export bundle | A portable command-library exchange artifact defined by the shared core import/export contract. Storage JSON is not the import/export format. |
| Local storage | User-owned storage for the command library. Shared storage contracts and a Node JSON file adapter exist, but no default app data location is selected. |
| Shared core/domain | Product logic that owns validation, variable resolution, safety, import/export, storage rules, redaction, and copy/run semantics where practical. |
| CLI adapter | First user-facing adapter over shared core/domain behavior. The current foundation supports help/version, explicit command-library storage initialization, minimal command add/edit/delete/list/search/show, workspace/tag/environment-filtered list/search, safe initialized-library inspection, safe list/search returned-command metadata summaries, read-only pack inspection, explicit-path workspace create/list/show/edit/delete, explicit-path tag create/list/show/edit/delete, explicit-path environment metadata create/list/show/edit/delete, explicit-path environment source create/list/show, explicit-path command workspace set/clear, explicit-path command tags set/add/remove/clear, explicit-path command environment set/clear, explicit-path command environment-source set/clear, and unknown-command failure. |
| Future visual desktop/interface adapter | Future visual adapter that consumes shared core/domain behavior and presents command CRUD, filtering, copy, run, prompts, warnings, and confirmations. |

Relationships:

- A command library contains commands and related metadata.
- A command may be associated with a workspace, tags, environment metadata,
  variables, options, defaults, sensitivity metadata, and safety metadata.
- Variables are resolved before copy or run; sensitive variables use redacted
  previews by default.
- Options and dynamic selections guide users toward valid underlying tool
  flags or values where practical.
- Secret references point to future vault entries; command templates do not
  store raw secret values.
- Command packs provide templates and metadata that are validated and reviewed
  before use.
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
- Option definitions and option metadata where product behavior supports
  guided underlying tool choices.
- Default behavior for variables and options.
- Secret references for sensitive defaults when secrets vault support exists.
- Sensitivity metadata, including sensitive variable markers.
- Safety metadata, including risk classification hints or required review
  markers where product rules support them.
- Command pack provenance only when useful as stable metadata; pack metadata
  must not replace validation or user review.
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

## 11. Assisted Variables, Options, Defaults, and Dynamic Selections

Commandary command templates defer values until copy or run time. The product
model should help users resolve those values through prompts, choices,
defaults, dynamic selections where scoped, redacted previews, safety warnings,
and confirmations.

The future assisted flow is:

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

Variable definitions should support these product-level concepts:

- Name.
- Type.
- Sensitive marker.
- Prompt requirement.
- Default behavior.
- Validation requirements.
- Redaction behavior.
- Materialization behavior.
- Source of value.
- Whether the value is safe to log.

Variable types to consider include:

- Text.
- Choice.
- Boolean option.
- Number.
- Path.
- Secret.

This specification does not lock a final schema for these concepts. The
existing implementation models variable definitions, literal defaults,
sensitivity markers, prompt requirements, placeholder extraction, redacted
preview planning, explicit materialization modes, and a CLI `preview` route
that shows safe broad planning status for one saved command. The core also
validates sensitive text defaults of kind `secret-reference`. A reference is
metadata only. The CLI counts it as a configured default without printing its
contents. When a referenced variable requires no prompt and relies on this
default, planning and preview block with `prompt_plan.secret_reference.unavailable`
until secret resolution is supported. A required prompt still needs explicit
input. Neither path reads a vault.

Library validation checks stored structure for compatibility, including the
shape of secret references. It does not establish that a command is usable.
Strict command validation rejects sensitive literals and missing sources for
referenced sensitive variables that skip prompting.

Defaults:

- Non-sensitive variables may use literal defaults.
- Non-sensitive variables may use choice defaults where the variable type and
  allowed choices support it.
- Non-sensitive defaults may be overridden through assisted prompt or future
  UI flows.
- Sensitive variables must not use raw literal defaults.
- Sensitive variables may use secret references as defaults when the secrets
  vault exists.
- Sensitive defaults show an alias or `[REDACTED]`, never the raw value.
- Raw sensitive values must not appear in normal views, previews, logs,
  diagnostics, exports, errors, or examples.

Command options are first-class product concepts. They represent guided user
choices that may later render underlying tool flags, arguments, or values.
Examples:

- A boolean option renders an underlying flag.
- A choice option renders the selected tool option.
- A number option renders a worker count or similar numeric argument.
- A text option renders a message, label, or path where appropriate.

Users should select options through prompts or future UI forms instead of
remembering tool flags where practical. This specification does not implement
option rendering.

Dynamic selections are future-capable and explicitly scoped. Examples include:

- Git branches.
- Docker Compose services.
- npm scripts.
- Django apps or management commands.
- Project workspaces.
- Environment labels.
- Command pack options.

Dynamic selections may inspect workspace files or tool outputs in the future,
but each adapter requires separate scope. Dynamic selections must not silently
read arbitrary files, environment variables, hidden configuration, or secrets.
If a dynamic selection cannot be produced safely, Commandary should fall back
to an explicit prompt or block the assisted flow, depending on product rules.

Sensitive values:

- Sensitive prompted values are marked as sensitive and redacted by default in
  previews, logs, diagnostics, exports, and clipboard output unless the user
  explicitly materializes them for the approved action.
- Before copy or run, Commandary must show the final command or an appropriate
  redacted preview.
- Materialization of sensitive values must be explicit when needed for copy or
  run.
- Commandary must not store real secrets in command templates or command
  definitions by default.
- Commands must not silently pull secrets from hidden sources.
- If a command cannot be safely resolved, the run flow must not proceed.

Inline secret policy:

- Raw secret literal defaults are rejected for sensitive variables.
- Obvious inline secrets in templates should be blocked or warned strongly
  when detection exists.
- Commandary may offer to convert a raw secret-like value into a vault entry
  when vault support exists.
- Passing secrets as command-line arguments should not be recommended.
- Hidden prompts or vault references are preferred.

External secret manager, environment-injection, and dynamic selection
integrations are future decisions and are not selected here. OS keychain
integration is optional/deferred and not part of the first vault
implementation.

## 12. Secrets Vault and Secret References

The secrets vault is a first-class future implementation surface. It is not
implemented by this specification.

The vault model:

- Stores real secret values separately from command templates and command
  records.
- Stores encrypted secret values when implemented.
- The initial vault is passphrase-only and uses Node built-in `crypto.scrypt`
  with `N=2^17`, `r=8`, `p=1`, `keyLength=32`, a fresh random 32-byte vault
  salt, and explicit `maxmem` above `128 * N * r` with safe margin.
- Encrypted secret records use AES-256-GCM with a fresh random 12-byte
  nonce/IV per record and a 16-byte GCM authentication tag.
- The vault format records explicit versioned metadata for vault version,
  record version, crypto profile, KDF parameters, salt, nonce/IV, auth tag,
  and AAD metadata boundary.
- Allows command records to store secret references or aliases, not raw
  secret values.
- Supports a stable internal secret id and a user-visible alias.
- May support optional scope, association, or metadata that is safe to show.
- Requires explicit unlock behavior.
- Does not support passphrase recovery.
- Requires explicit save, update, and delete flows.
- Materializes values only in memory for approved copy or run actions.
- Excludes raw vault values from normal export.

The UI and CLI display aliases or `[REDACTED]`, never raw values, outside final
approved materialization. Full-library encryption may be designed separately,
but it does not replace the secrets vault model because sensitive defaults
need references, aliases, redaction, export exclusion, and materialization
rules.

Argon2id is deferred until a separate Node runtime/dependency decision
authorizes it. OS keychain integration is optional/deferred and not part of the
first vault implementation. This specification does not select external secret
manager integration, environment injection, vault migration behavior beyond
explicit versioning requirements, or full-library encryption behavior.

## 13. Command Packs

Command packs are a first-class product feature. They are reviewable template
packs and metadata, not executable installation scripts.

Command packs may include:

- Command templates.
- Variable definitions.
- Option definitions.
- Non-sensitive defaults.
- Sensitive markers.
- Safety metadata.
- Tags.
- Environment metadata.
- Descriptions.
- Examples without real secrets.

Command packs must not include:

- Real secrets.
- Executable installation scripts.
- Hidden side effects.
- Unreviewed shell execution.

Packs should be validated and reviewed before use. Installing or adding a pack
must not execute anything. Imported pack templates are untrusted until
validated, normalized, and reviewed.

The durable command pack contract is a data-artifact contract. It defines the
pack envelope, pack metadata, command entry semantics, variables, options,
defaults, sensitive markers, secret-reference placeholders, safety metadata,
examples policy, source/trust model, versioning, compatibility, future
validation expectations, and review-before-use expectations. Command packs are
not local storage JSON and are not import/export bundles.

Initial desired pack families may include git, github, python, django,
postgres, php, java, javascript, typescript, react, next, tailwind, flutter,
expo, docker, docker compose, cloud, and terminal/system.

The current implementation foundation includes shared core command pack
validation, shared core command pack JSON parsing, Node explicit-path command
pack JSON file loading, and a read-only CLI `pack inspect` workflow that prints
a safe load, parse, and validation summary. This specification does not
implement command pack installation, add/apply behavior, built-in pack files, a
pack registry, marketplace/plugin/backend/API/sync behavior, or command pack
copy/run behavior.

## 14. Assisted Copy and Run Behavior

Copy and run are separate product intents.

The current CLI can show redacted preview planning status for one saved command
with `cmdry preview <storage-path> <command-id>`. This route is read-only broad
planning output: it reports status, counts, unresolved prompts, redaction
counts, and blocking issue codes, but it does not copy, run, invoke a shell,
access the clipboard, read environment values, read env files, or print a
materialized command payload.

Future copy behavior:

- Resolve variables and guided options.
- Use non-sensitive defaults and secret references where available.
- Prompt missing values.
- Show a redacted preview.
- Warn about sensitive materialization.
- Require explicit approval before materializing sensitive values.
- Copy the final command only after approval.
- Never execute during copy.

Clipboard integration remains a future implementation detail.

Future run behavior:

- Resolve variables and guided options.
- Use non-sensitive defaults and secret references where available.
- Prompt missing values.
- Show a redacted preview.
- Show shell or execution context before execution.
- Show working directory before execution.
- Show workspace context before execution.
- Show environment source before execution.
- Show shared safety warnings.
- Require confirmation for risky actions.
- Production-affecting commands or commands resolved in declared/inferable
  production context require deliberate confirmation.
- Materialize final command text only after approval.
- Execute exactly the approved payload.
- Hidden mutation between preview and execution is forbidden. Any changed
  payload, variable value, shell context, working directory, workspace, or
  environment source requires a new preview and confirmation cycle.

Shell execution remains a future implementation detail.

## 15. Command Execution Safety Requirements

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

## 16. Local-First Storage and Data Ownership Expectations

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
- Command records may preserve secret references and aliases when vault support
  exists, but raw secret values remain separate from command templates.
- Raw prompted sensitive runtime values are not stored by default.
- Sensitive literal defaults are not allowed. Local files can still expose
  sensitive data if users store secret-like data in command text, metadata, or
  synced, shared, or public locations.
- Synced folders, shared drives, Git repositories, remote APIs, and cloud
  accounts must not be treated as private or safe by default.
- Export/import portability is a product expectation.
- Sync remains future-facing and requires explicit scope, threat modeling,
  architecture decisions, and security requirements before design or
  implementation.

## 17. Import/Export Expectations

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
- Command pack imports or pack-like template sources must be treated as
  untrusted until a pack contract and validation behavior exist.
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
  text, workspace paths, metadata, non-sensitive defaults, secret references or
  aliases, and sensitive markers.
- Raw sensitive prompted values and vault secret values must not be exported by
  default.
- Export planning must include sensitivity warning metadata before creating a
  portable bundle.

## 18. CLI Product Behavior

The CLI is the first implementation path. CLI product behavior should expose
the core command-library workflows while delegating product semantics to shared
core/domain logic. Normal future product workflows should be no-flags-first:
the user starts the workflow and Commandary guides missing values through
prompts, defaults, choices, dynamic selections where scoped, redacted previews,
warnings, and confirmations.

The current CLI foundation supports:

- Both `cmdry` and `commandary` as executable names that point to the same
  CLI entrypoint. `cmdry` is the short recommended daily-use name for future
  CLI examples, while `commandary` remains the long descriptive executable for
  clarity, discoverability, and package identity.
- `help` and `--help`.
- `version` and `--version`.
- `init <storage-path>` to create an empty command-library storage snapshot at
  an explicit caller-provided file path.
- `add <storage-path> <command-id> <title> <command-template>` to append one
  minimal command record to an initialized command-library storage snapshot at
  an explicit caller-provided file path.
- `inspect <storage-path>` to read an initialized command-library storage
  snapshot from an explicit caller-provided file path and print safe summary
  metadata only.
- `list <storage-path>` to read an initialized command-library storage
  snapshot from an explicit caller-provided file path and print safe command
  summaries with command id, title, and safe returned-command metadata summary
  lines.
- `list workspace <storage-path> <workspace-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  filter returned command summaries to one existing workspace association, and
  print safe returned-command metadata summaries only.
- `list tag <storage-path> <tag-id>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path, filter returned
  command summaries to one existing tag association, and print safe
  returned-command metadata summaries only.
- `list environment <storage-path> <environment-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  filter returned command summaries to one existing environment association,
  and print safe returned-command metadata summaries only.
- `search <storage-path> <query>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path, match command
  id and title only with a case-insensitive substring query, and print safe
  command summaries with match count, matching command id/title lines, and safe
  returned-command metadata summary lines.
- `search workspace <storage-path> <workspace-id> <query>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, apply one workspace association filter, preserve
  command id/title query semantics, and print safe returned-command metadata
  summaries only.
- `search tag <storage-path> <tag-id> <query>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  apply one tag association filter, preserve command id/title query semantics,
  and print safe returned-command metadata summaries only.
- `search environment <storage-path> <environment-id> <query>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, apply one environment association filter, preserve
  command id/title query semantics, and print safe returned-command metadata
  summaries only.
- `show <storage-path> <command-id>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path and print one
  selected command's id, title, command template, and safe selected-command
  metadata detail or deterministic `Metadata: none`, plus safe command-local
  variable, option, prompt requirement, sensitivity, and default-state
  metadata summaries.

The implemented `list`, `search`, and `show` flows are read-only. The
implemented list/search metadata filters support one filter per invocation and
only for workspace, tag, or environment associations. Environment-source
filters and multi-filter behavior are not implemented.
- `edit <storage-path> <command-id> <title> <command-template>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, replace one selected command's title and command
  template, validate the updated library, save the valid updated snapshot, and
  print the command id and replacement title only.
- `delete <storage-path> <command-id>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path, remove one
  selected command by id, validate the updated library, save the valid updated
  snapshot, and print the deleted command id only.
- `workspace create <storage-path> <workspace-id> <name>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, append one normalized workspace metadata record,
  validate the updated library, save the valid updated snapshot, and print the
  workspace id and name only.
- `workspace list <storage-path>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path and print safe
  workspace summaries only, preserving stored workspace order.
- `workspace show <storage-path> <workspace-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path
  and print safe selected workspace detail only.
- `workspace edit <storage-path> <workspace-id> <name>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  update only the selected workspace name, validate the updated library, save
  the valid updated snapshot, and print the workspace id and replacement name
  only.
- `workspace delete <storage-path> <workspace-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  remove one unreferenced workspace metadata record, block deletion when saved
  commands reference the workspace, validate the updated library, save the
  valid updated snapshot, and print the deleted workspace id only.
- `tag create <storage-path> <tag-id> <label>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  append one normalized tag metadata record, validate the updated library, save
  the valid updated snapshot, and print the tag id and label only.
- `tag list <storage-path>` to read an initialized command-library storage
  snapshot from an explicit caller-provided file path and print safe tag
  summaries only, preserving stored tag order.
- `tag show <storage-path> <tag-id>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path and print safe
  selected tag detail only.
- `tag edit <storage-path> <tag-id> <label>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  update only the selected tag label, validate the updated library, save the
  valid updated snapshot, and print the tag id and replacement label only.
- `tag delete <storage-path> <tag-id>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path, remove one
  unreferenced tag metadata record, block deletion when saved commands
  reference the tag, validate the updated library, save the valid updated
  snapshot, and print the deleted tag id only.
- `environment create <storage-path> <environment-id> <name>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, append one normalized environment metadata
  record, validate the updated library, save the valid updated snapshot, and
  print the environment id and name only.
- `environment list <storage-path>` to read an initialized command-library
  storage snapshot from an explicit caller-provided file path and print safe
  environment summaries only, preserving stored environment order.
- `environment show <storage-path> <environment-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path
  and print safe selected environment detail only.
- `environment edit <storage-path> <environment-id> <name>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, update only the selected environment name,
  validate the updated library, save the valid updated snapshot, and print the
  environment id and replacement name only.
- `environment delete <storage-path> <environment-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  remove one unreferenced environment metadata record, block deletion when
  saved commands reference the environment, validate the updated library, save
  the valid updated snapshot, and print the deleted environment id only.
- `environment source create <storage-path> <source-id> <kind> <label>` to read an
  initialized command-library storage snapshot from an explicit caller-provided
  file path, append one normalized environment source metadata record, validate
  the updated library, save the valid updated snapshot, and print the source id,
  kind, and label only.
- `environment source list <storage-path>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path and
  print safe environment source summaries only, preserving stored environment
  source order.
- `environment source show <storage-path> <source-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path
  and print safe selected environment source detail only.
- `command workspace set <storage-path> <command-id> <workspace-id>` to read
  an initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the workspace association through shared core
  behavior, update only the selected command workspace association, validate
  the updated library, save the valid updated snapshot, and print the command
  id and workspace id only.
- `command workspace clear <storage-path> <command-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  plan the workspace disassociation through shared core behavior, remove only
  the selected command workspace association, validate the updated library,
  save the valid updated snapshot, and print the command id only.
- `command tags set <storage-path> <command-id> <tag-id>...` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the tag association replacement through
  shared core behavior, replace only the selected command tag associations,
  validate the updated library, save the valid updated snapshot, and print the
  command id and requested normalized tag ids only.
- `command tags add <storage-path> <command-id> <tag-id>...` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the tag association addition through shared
  core behavior, append only requested new tags to the selected command while
  preserving existing selected-command tag order, validate the updated
  library, save the valid updated snapshot, and print the command id and
  requested normalized tag ids only.
- `command tags remove <storage-path> <command-id> <tag-id>...` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the tag association removal through shared
  core behavior, remove only requested tags from the selected command while
  preserving remaining selected-command tag order, validate the updated
  library, save the valid updated snapshot, and print the command id and
  requested normalized tag ids only.
- `command tags clear <storage-path> <command-id>` to read an initialized
  command-library storage snapshot from an explicit caller-provided file path,
  plan the tag disassociation through shared core behavior, remove only the
  selected command tag associations, validate the updated library, save the
  valid updated snapshot, preserve library tag records, and print the command
  id only.
- `command environment set <storage-path> <command-id> <environment-id>` to
  read an initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the environment association through shared
  core behavior, update only the selected command environment association,
  validate the updated library, save the valid updated snapshot, and print the
  command id and environment id only.
- `command environment clear <storage-path> <command-id>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the environment disassociation through shared
  core behavior, remove only the selected command environment association,
  validate the updated library, save the valid updated snapshot, preserve
  library environment records, and print the command id only.
- `command environment-source set <storage-path> <command-id> <source-id>` to
  read an initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the environment source association through
  shared core behavior, update only the selected command environment source
  association, validate the updated library, save the valid updated snapshot,
  preserve library environment source records, and print the command id and
  source id only.
- `command environment-source clear <storage-path> <command-id>` to read an
  initialized command-library storage snapshot from an explicit
  caller-provided file path, plan the environment source disassociation through
  shared core behavior, remove only the selected command environment source
  association, validate the updated library, save the valid updated snapshot,
  preserve library environment source records, and print the command id only.
- `pack inspect <pack-json-path>` to load one explicit command pack JSON file
  through the Node adapter, delegate parse and validation behavior to shared
  core, and print a safe deterministic load, parse, and validation summary
  without installing, adding, copying, running, importing, exporting, executing,
  or mutating command pack or command-library storage data.
- Unknown-command and unexpected-argument failure through structured CLI
  result data.

Current CLI foundation behavior uses deterministic safe plain-text output. It
does not execute commands, use the clipboard, prompt for variables, select a
default storage path, read an environment variable for a storage path, print
full command content in inspect output, print command templates in normal add
success output, print command templates or other command detail in list or
search output, use command templates or metadata fields as search query targets
beyond command id/title, print raw variable/default values, raw environment
values, raw environment-source values, env file contents, or unrelated command
metadata in show output, print command templates in normal edit or delete success output,
print command templates or workspace context in workspace metadata output,
print command templates or unrelated command details in tag metadata output,
print command templates, raw environment values, raw environment-source values,
or unrelated command details in environment metadata output, copy or run from
show output, copy or run from edit output, copy or run from delete output,
print command templates or unrelated command details in command workspace
association output, print command templates or unrelated command details in
command tags association output, print command templates, raw environment
values, raw environment-source values, or unrelated command details in command
environment association output, print command templates, raw environment
values, raw environment-source values, env file contents, or unrelated command
details in command environment-source association output, collect metadata
through `add` or `edit`, implement environment-source list/search metadata
filter subcommands, implement multi-filter behavior, implement metadata
import/export CLI behavior, install command packs, add/apply command packs,
select a default pack path, read an environment variable for pack path
discovery, implement a secrets vault, implement
backend/API/sync/plugin/OpenAPI/desktop behavior, or implement package
publication and release behavior.

Future CLI behavior at product level includes:

- No-flags-first normal flows such as adding, searching, copying, running, or
  adding a command pack through guided interaction. Future syntax examples are
  illustrative only, such as `cmdry add`, `cmdry run deploy`,
  `cmdry copy api-call`, `cmdry search django`, and `cmdry pack add django`.
- Richer guided add/create command creation beyond the current minimal
  positional add foundation.
- Richer edit/update command behavior beyond the current minimal title and
  command-template replacement foundation.
- Richer delete behavior beyond the current minimal explicit-id delete
  foundation.
- Richer search behavior beyond the current minimal id/title search
  foundation.
- Richer show command details beyond current selected id/title/template and
  safe selected-command metadata detail, such as variable, validation, and
  safety metadata detail.
- Guided variable and option prompts.
- Non-sensitive default selection and override.
- Sensitive hidden prompts and future secret-reference resolution.
- Dynamic selections only after explicit adapter scope.
- Copy command.
- Run command with preview, context display, safety warnings, variable prompts,
  redaction, and required confirmations.
- Command pack review/add flows.
- Import command library.
- Export command library.
- Richer metadata filtering or command scoping beyond the current one-filter
  workspace, tag, and environment list/search filters, such as future
  multi-filter behavior or broader scoped workflows after separate design.
- Present validation and safety results returned by shared core/domain logic.

Standard help/version flags may remain as CLI conventions. Product workflows
should not depend on long flag chains for normal use. Future automation or
advanced flag modes require separate design and security review.

This specification does not define final command syntax. Any future product
command examples are illustrative unless a later implementation issue makes
them source-backed and implemented.

## 19. Future Visual Desktop/Interface Expectations

The future visual desktop/interface is a first-class product direction but is
not a Cycle 1 implementation.

Expected future interface capabilities:

- Visual command CRUD.
- Richer forms for variables and options.
- Workspace, tag, and environment filtering.
- Command organization, drafting, and review.
- Clear copy vs run UI separation.
- Redacted command previews.
- Safety warnings and deliberate confirmations.
- Variable prompt UI.
- Dynamic selection UI only when scoped adapter behavior exists.
- Secrets vault UI only when vault implementation is scoped.
- Command packs browser/review/add UI only when pack implementation is scoped.
- Sensitive value redaction UI.
- Command detail views that show command text/template, workspace, tags,
  environment metadata, variables, sensitivity markers, and safety metadata.
- Import/export UI only through the same shared rules used by other adapters.

The future visual desktop/interface must consume shared core/domain logic for
validation, safety classification, variable resolution, option/default
planning, import/export rules, storage rules, redaction decisions, secrets,
command packs, and copy/run semantics. It must not duplicate or fork those
rules in UI-only behavior.

The initial visual interface may focus on organizing, drafting, previewing,
and copying commands before direct execution. Direct execution from the visual
interface is future-capable only through the same shared execution and safety
model used by the CLI.

Desktop framework, packaging, OS integration, notifications, keychain use, and
platform support remain deferred decisions.

## 20. Shared Core/Domain Ownership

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

Future shared core/domain behavior should own product rules for option
definitions, default handling, prompt plans, secret references, redaction,
secrets vault boundaries, command pack validation, dynamic selection planning,
copy preparation, run preparation, and no-hidden-mutation checks where
practical.

Future adapters must still implement user interaction, prompts, clipboard
integration, shell handoff, storage command UX, import/export command UX,
secrets vault UI/CLI flows, command pack UI/CLI flows, dynamic selection local
inspection adapters, and desktop/interface presentation only when separately
scoped.

CLI and future visual desktop/interface adapters must consume these shared
decisions so product behavior remains consistent across interfaces.

## 21. Security and Privacy Requirements Summary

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
- Raw secrets must not be stored in command templates or command definitions.
- Sensitive literal defaults are rejected; sensitive defaults use secret
  references when vault support exists.
- Sensitive variables and prompted values must be classified, redacted by
  default, and materialized only for approved actions.
- The future secrets vault stores real values separately from command
  templates, encrypted with the approved initial passphrase-only scrypt and
  AES-256-GCM profile when implemented, and excluded from normal export.
- Command packs must not include real secrets or executable installation
  scripts and must be validated before use.
- Local storage is sensitive because it may contain command text, workspace
  paths, metadata, non-sensitive defaults, secret references or aliases,
  safety markers, and sensitivity markers.
- Logs and diagnostics must redact or omit raw sensitive values and hidden
  environment values.
- Clipboard materialization can expose sensitive values and must follow the
  user's explicit copy/materialization intent.
- Future API, authentication, authorization, OAuth/OIDC, session, transport,
  sync, backend, plugin, and web security surfaces are out of scope until those
  surfaces are explicitly introduced.

## 22. Operations and Local Development Expectations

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
- Sensitive values should be supplied through hidden runtime prompts, future
  vault references, OS keychains, external secret managers, or environment
  injection only when those integrations are designed.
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

## 23. Out-of-Scope Surfaces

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
- Secrets vault implementation, encryption implementation, keychain
  integration, or external secret manager integration.
- Command pack implementation, built-in pack files, pack registry,
  marketplace, or plugin architecture.
- Dynamic selection adapter implementation.
- Shell execution or clipboard integration.
- Changes to the selected implementation language/runtime, package manager,
  repository package boundaries, or storage adapter boundaries without a
  separate accepted decision.
- Desktop framework selection.
- CI, release tags, releases, settings changes, labels, or milestones.
- Live roadmap progress tracking.

## 24. Product Acceptance Criteria

Product-level acceptance criteria:

- The command library can model reusable commands and command templates.
- Workspace, tags, and environment metadata are defined as product concepts.
- Variable placeholders, runtime prompts, sensitive prompted values, redaction,
  and explicit materialization are defined.
- Assisted command UX is defined with prompts, choices, defaults, dynamic
  selections where scoped, redacted previews, warnings, and confirmations.
- No-flags-first is defined as a normal CLI product direction while
  preserving standard help/version conventions and future advanced automation
  as separately scoped.
- Options and defaults are defined as product concepts.
- Sensitive defaults are defined as secret references when vault support
  exists, not raw literal values.
- The secrets vault is defined as a future encrypted implementation surface
  that stores real values separately from command templates.
- Command packs are defined as reviewable templates and metadata, not
  executable scripts with secrets.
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
  import/export, storage rules, option/default/prompt planning, redaction,
  secrets, command packs, and copy/run semantics where practical.
- Security and privacy expectations are summarized from the selected security
  baseline without creating unsupported requirements.
- Operations expectations avoid fake tooling and document only commands backed
  by real repository tooling.
- Out-of-scope surfaces are explicit.
- Major product requirements trace to fixed documentation, accepted ADRs, or
  roadmap analysis.

## 25. Future Decision Points

| Deferred decision | Evidence needed before deciding |
| --- | --- |
| Node.js version pinning policy | Maintained LTS support window, local development ergonomics, package manager compatibility, and future distribution expectations. |
| Desktop framework | Desktop product requirements, target platforms, shared core integration model, security implications, storage/clipboard/keychain considerations, and packaging constraints. |
| Default storage location and user storage UX | CLI and future desktop storage workflows, platform conventions, permission expectations, backup/recovery guidance, and sensitive data handling. |
| Storage migrations beyond version detection | Real migration scenarios, recovery expectations, destructive behavior policy, backup requirements, and validation coverage. |
| Import/export file serialization and adapter UX | Portable bundle contract, parser safety, user warning UX, CLI command syntax, desktop file picker behavior, and compatibility needs. |
| Secrets vault encryption and unlock model | Threat model, local storage constraints, key derivation, recovery expectations, platform support, redaction rules, export exclusion, and explicit unlock behavior. |
| Full-library encryption | Threat model, user recovery expectations, storage adapter impact, migration behavior, and relationship to the separate secrets vault model. |
| Command pack validation implementation and adapter UX | Shared validator behavior, parser safety, size limits, CLI and future visual review flows, built-in pack ownership, and failure-safe add behavior. |
| Dynamic selection adapters | Explicit workspace inspection scope, permitted files or tool outputs, failure modes, redaction, no hidden environment reads, and adapter ownership. |
| Advanced CLI automation flags | Product need, non-interactive safety model, secret handling, confirmation alternatives, and documentation that keeps normal flows no-flags-first. |
| Shell execution adapter | Safety engine contract, shell compatibility, structured process invocation options, preview/execution payload identity requirements, working-directory handling, environment handling, and redaction constraints. |
| Package distribution strategy | Implementation stack, target platforms, local installation expectations, update model, support expectations, and explicit release authorization. |
| Release process | Distribution strategy, validation evidence model, versioning policy, changelog needs, maintainer workflow, and explicit authorization for tags/releases/settings. |
| Sync design | Explicit product problem statement, threat model, conflict model, local-first impact, account/backend decisions, security requirements, and architecture decisions. |
| API design | Explicit API use case, ownership, threat model, authentication/authorization model if needed, versioning, validation strategy, and authorization for the API surface. |
| Plugin/backend design | Explicit product need, permission model, threat model, extension or service boundary, contract format, validation strategy, and security requirements. |
| OpenAPI ownership | Existence or authorization of an HTTP API or equivalent HTTP contract, source contract location, validation process, security schemes, examples, and versioning policy. |
| External secret manager or OS keychain integration | Threat model, user data classification, supported platforms, materialization rules, failure behavior, and explicit product scope. |

## 26. Traceability Matrix to Source Docs and ADRs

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
| Assisted command UX and no-flags-first normal CLI flows | ADR 0012; `docs/security/command-execution-safety.md`; `docs/architecture/arc42/index.md`; roadmap analysis; umbrella roadmap issue |
| Variables, options, defaults, dynamic selections, and sensitive prompted values | ADR 0002; ADR 0003; ADR 0012; `docs/security/command-execution-safety.md`; `docs/security/technical-security-requirements.md`; `docs/architecture/arc42/index.md`; roadmap analysis |
| Secrets vault, secret references, and sensitive defaults | ADR 0013; ADR 0003; `docs/security/technical-security-requirements.md`; `docs/security/command-execution-safety.md`; `docs/architecture/arc42/index.md`; umbrella roadmap issue |
| Command packs as reviewable template packs | ADR 0014; ADR 0016; ADR 0011; ADR 0012; ADR 0013; `docs/security/technical-security-requirements.md`; `docs/security/command-execution-safety.md`; roadmap analysis; umbrella roadmap issue |
| CLI executable naming strategy for `cmdry` and `commandary` | ADR 0015; ADR 0012; `docs/operations/local-development.md`; roadmap analysis |
| Local storage ownership, shared storage contracts, and Node JSON adapter boundary | ADR 0001; ADR 0009; ADR 0010; `docs/architecture/arc42/index.md`; `docs/architecture/c4/container.md`; `docs/security/technical-security-requirements.md`; `docs/operations/local-development.md`; roadmap analysis |
| Import/export portability and untrusted import handling | ADR 0001; ADR 0002; ADR 0003; `docs/security/command-execution-safety.md`; `docs/security/technical-security-requirements.md`; `docs/operations/local-development.md`; roadmap analysis |
| OpenAPI and `docs/api/` exclusion until API exists | ADR 0004; `docs/research/fixed-documentation-foundations.md`; `docs/architecture/arc42/index.md`; `docs/security/technical-security-requirements.md`; roadmap analysis |
| Documentation family boundaries and no live traceability | ADR 0005; `docs/adr/README.md`; `AGENTS.md`; `CLAUDE.md`; `docs/operations/local-development.md`; `docs/roadmap/roadmap-analysis.md` |
| ADR practice and future ADR boundaries | `docs/adr/README.md`; ADR 0005; `docs/research/fixed-documentation-foundations.md`; roadmap analysis |
| Security baseline as selected ASVS-derived requirements, not compliance | `docs/security/technical-security-requirements.md`; `docs/research/fixed-documentation-foundations.md`; roadmap analysis |
| Secrets, sensitive data, logs, diagnostics, and redaction | `docs/security/technical-security-requirements.md`; `docs/security/command-execution-safety.md`; `docs/operations/local-development.md`; ADR 0003; ADR 0013 |
| Operations and local development expectations without invented tooling | `docs/operations/local-development.md`; `docs/research/fixed-documentation-foundations.md`; `docs/architecture/arc42/index.md`; roadmap analysis |
| Out-of-scope backend, SaaS/accounts, cloud sync, team, marketplace, AI, plugin, remote execution, mobile, API, and release surfaces | ADR 0001; ADR 0004; `docs/architecture/arc42/index.md`; `docs/architecture/c4/system-context.md`; `docs/security/technical-security-requirements.md`; roadmap analysis; umbrella roadmap issue |
| Future decision points for Node version pinning, default storage UX, migration behavior, import/export serialization and UX, shell adapter, desktop framework, distribution, release, sync/API/plugin/backend | `docs/roadmap/roadmap-analysis.md`; `docs/operations/local-development.md`; `docs/architecture/arc42/index.md`; `docs/architecture/c4/container.md`; `docs/adr/README.md` |
