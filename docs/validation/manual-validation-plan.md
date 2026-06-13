# Commandary Manual Validation Plan

## Purpose

This document defines a reusable manual validation plan for Commandary's
current implemented foundations and reusable validation scenarios. It gives
human reviewers and future implementation agents a stable way to decide what to
run, what to inspect, and what evidence to collect outside durable docs.

This plan is not evidence that validation passed. It must not be updated with
one-time command output, issue state, pull request state, branch names, commit
SHAs, release readiness, roadmap progress, or approval history.

Future pull requests may cite commands and scenarios from this plan, but the
run output and pass/fail evidence belongs in pull request bodies, review
comments, terminal reports, or scoped validation output, not in this file.

## Source Basis

Use this plan with the stable product, architecture, security, operations, and
implementation surfaces that define current validation scope:

- `AGENTS.md`
- `CLAUDE.md`
- `docs/product/product-specification.md`
- `docs/roadmap/roadmap-analysis.md`
- `docs/adr/0001-local-first-product-and-data-ownership.md`
- `docs/adr/0002-shared-core-domain-boundary.md`
- `docs/adr/0003-command-execution-safety-architecture-constraint.md`
- `docs/adr/0004-no-openapi-until-http-api-exists.md`
- `docs/adr/0005-fixed-documentation-family-boundaries.md`
- `docs/adr/0006-implementation-language-and-runtime.md`
- `docs/adr/0007-package-manager-and-workspace-strategy.md`
- `docs/adr/0008-repository-structure-for-shared-core-cli-and-future-interface.md`
- `docs/adr/0009-local-storage-abstraction-and-migration-approach.md`
- `docs/adr/0010-node-json-file-storage-adapter.md`
- `docs/adr/0011-commandary-import-export-contract.md`
- `docs/adr/0012-assisted-command-ux-and-no-flags-cli.md`
- `docs/adr/0013-encrypted-secrets-vault-and-sensitive-defaults.md`
- `docs/adr/0014-command-packs-model.md`
- `docs/adr/0016-command-packs-contract.md`
- `docs/adr/0017-cli-metadata-ux.md`
- `docs/security/technical-security-requirements.md`
- `docs/security/command-execution-safety.md`
- `docs/operations/local-development.md`
- `packages/core/src/domain/`
- `packages/core/src/validation/`
- `packages/core/src/safety/`
- `packages/core/src/variables/`
- `packages/core/src/storage/`
- `packages/core/src/import-export/`
- `packages/storage-node/src/`
- `apps/cli/src/`
- package-local tests under `packages/*/test/` and `apps/cli/test/`

## Scope

This plan covers repeatable validation for:

- repository setup and existing workspace validation commands
- shared core/domain model
- validation model
- command execution safety engine
- variable resolution and sensitive materialization behavior
- future encrypted secrets vault boundaries
- shared storage contracts and migration contracts
- Node JSON file storage adapter
- import/export contract and behavior
- CLI foundation behavior
- security and sensitivity checks
- durable documentation boundary checks

## Non-Goals

This plan does not:

- record validation pass/fail evidence
- implement product behavior
- add CLI product commands
- execute or authorize shell command execution through Commandary
- add clipboard integration, prompts, storage CLI behavior, or import/export
  CLI behavior
- add CI, automation, lint, coverage, build, package, publish, release, or docs
  validation tooling
- create `docs/api/`, OpenAPI contracts, or `apps/desktop`
- create release gates or release readiness claims
- store roadmap progress, issue progress, PR state, branch state, commit SHAs,
  one-time command output, or PM approval history

## Prerequisites

Before running this plan, reviewers should have:

- a local checkout of the repository
- a maintained Node.js runtime compatible with the workspace
- `pnpm` available for workspace commands
- network access only when dependency installation is needed
- no secrets, credentials, private keys, or sensitive runtime values placed in
  docs, examples, test fixtures, terminal transcripts, or command-line
  arguments
- a disposable temporary path for storage-adapter manual checks, when those are
  exercised outside the automated tests

Reviewers should run commands from the repository root unless a package-level
working directory is explicitly required by a future issue.

## Setup Commands

Install workspace dependencies:

```sh
pnpm install
```

Do not add setup commands to this plan unless they exist in repository tooling
or are standard local prerequisites. Do not add build, lint, CI, release,
coverage, package, publish, docs validation, link-check, or e2e commands until
real repository scripts or procedures exist for those categories.

## Validation Command Matrix

The command matrix names existing commands only.

| Command | Purpose | Expected stable behavior | Future evidence to collect |
| --- | --- | --- | --- |
| `pnpm install` | Install workspace dependencies from the lockfile. | Completes dependency setup without requiring hidden global project tools beyond documented prerequisites. | Command run, exit status, and dependency-install summary in the PR or terminal report. |
| `pnpm typecheck` | Run TypeScript validation across workspace packages. | TypeScript checks complete across package scripts. | Command run and summarized result. |
| `pnpm test` | Run tests across workspace packages. | Package-local tests complete through the root recursive test script. | Command run, package summary, and any failing test names if failure occurs. |
| `pnpm --filter @commandary/core test` | Run shared core package tests. | Core domain, validation, safety, variables, storage contracts, and import/export tests complete. | Command run and summarized result. |
| `pnpm --filter @commandary/core typecheck` | Run shared core package TypeScript validation. | Core package TypeScript checks complete. | Command run and summarized result. |
| `pnpm --filter @commandary/cli test` | Run CLI package tests. | CLI foundation tests complete for help, version, parser failure, output, storage commands, command CRUD/search/show/preview, pack inspection, workspace metadata CRUD, tag metadata CRUD, environment metadata CRUD, environment source create/list/show, command workspace association, command tag association, command environment association, and core dependency boundary. | Command run and summarized result. |
| `pnpm --filter @commandary/cli typecheck` | Run CLI package TypeScript validation. | CLI package TypeScript checks complete. | Command run and summarized result. |
| `pnpm --filter @commandary/storage-node test` | Run Node storage adapter tests. | Storage-node tests complete for adapter contract, round trip, missing file, invalid JSON, unsupported version, and sensitivity handling. | Command run and summarized result. |
| `pnpm --filter @commandary/storage-node typecheck` | Run Node storage adapter package TypeScript validation. | Storage-node package TypeScript checks complete. | Command run and summarized result. |
| `pnpm --silent --filter @commandary/cli commandary --help` | Smoke-test CLI foundation help output. | Help output is produced and advertises only implemented foundation commands. | Command run, exit status, and concise help-output summary. |
| `pnpm --silent --filter @commandary/cli cmdry --help` | Smoke-test CLI foundation help output through the short executable name. | Help output is produced and advertises only implemented foundation commands. | Command run, exit status, and concise help-output summary. |
| `pnpm --silent --filter @commandary/cli commandary --version` | Smoke-test CLI foundation version output. | Version output is produced without extra product behavior. | Command run, exit status, and concise version-output summary. |

## Manual Validation Scenarios

Use these scenarios to review the implementation and test coverage. Evidence
from scenario execution should be stored only in the active PR, review, or
terminal report.

### Core/Domain

- Confirm command records represent title, command template, tags, workspace
  association, environment metadata, environment source metadata, variables,
  sensitivity metadata, and safety metadata.
- Confirm command libraries compose commands, workspaces, tags, environments,
  environment sources, a local storage reference, and an import/export bundle
  placeholder.
- Confirm copy and run intents remain separate domain concepts.
- Confirm shared core remains adapter-neutral: `packages/core` must not depend
  on CLI presentation, Node filesystem APIs, clipboard APIs, shell execution,
  prompts, or `@commandary/storage-node`.

### Validation Model

- Confirm invalid command records return structured validation issues with
  codes, paths, messages, and severity.
- Confirm invalid variable definitions return structured validation issues,
  including invalid names, defaults, sensitivity markers, and prompt markers.
- Confirm command library validation aggregates nested issues from commands,
  workspaces, tags, environments, storage references, and import/export
  placeholders.
- Confirm validation failures are data returned to callers for normal invalid
  input, not normal thrown exceptions.

### Safety Engine

- Confirm low-risk command data can be classified as allowed with low risk.
- Confirm destructive signals such as obvious file deletion tokens produce
  warnings and confirmation requirements for run intent.
- Confirm privilege escalation signals such as elevated execution tokens
  produce warnings and confirmation requirements for run intent.
- Confirm production context, whether declared through environment metadata or
  production-like terms, requires confirmation.
- Confirm sensitive value materialization requires confirmation for run intent
  and for copy intent when sensitive materialization is requested.
- Confirm invalid command data or invalid intent data blocks safety evaluation
  with validation-linked blocked reasons.
- Confirm safety evaluation treats command text as data and does not execute
  commands or invoke a shell.

### Variable Resolution

- Confirm placeholder extraction recognizes `{{variable_name}}` and trims
  whitespace inside placeholders while reporting invalid placeholder names.
- Confirm provided non-sensitive values resolve in preview mode.
- Confirm literal defaults resolve when no provided value exists.
- Confirm missing referenced values block resolution with structured issues.
- Confirm unknown placeholders are reported and remain unresolved.
- Confirm sensitive values are redacted in previews and structured result data
  does not expose raw sensitive values during preview.
- Confirm materialized command text appears only when materialization is
  explicitly requested.
- Confirm variable resolution does not read `process.env`, prompt users, parse
  shells, access storage, access the clipboard, or call filesystem APIs.

### Future Secrets Vault

- Confirm vault implementation remains passphrase-only for the first vault
  scope unless a later decision changes it.
- Confirm key derivation uses Node `crypto.scrypt` with `N=2^17`, `r=8`,
  `p=1`, `keyLength=32`, a random 32-byte vault salt, and explicit `maxmem`
  above `128 * N * r` with safe margin.
- Confirm encrypted secret records use AES-256-GCM with a fresh random 12-byte
  nonce/IV per record and a 16-byte authentication tag.
- Confirm vault format records versioned vault format, record version, crypto
  profile, KDF parameters, salt, nonce/IV, authentication tag, and AAD
  metadata boundary.
- Confirm Argon2id and OS keychain integration are not required for the first
  vault implementation and are not presented as existing behavior.
- Confirm lost passphrases cannot be recovered by Commandary; users must
  restore from backup or recreate the vault.
- Confirm command templates and command records store secret references only,
  never raw vault values.
- Confirm normal export excludes raw vault values while preserving only safe
  references, aliases, metadata, and sensitivity markers where designed.
- Confirm authentication failure is handled as passphrase mismatch,
  corruption, or tampering without partial silent recovery.

### CLI Redacted Preview Planning

- Confirm `cmdry preview <storage-path> <command-id>` requires an explicit
  storage path and command id.
- Confirm preview output reports only broad planning status, counts, unresolved
  prompts, redaction counts, and safe blocking issue codes.
- Confirm preview output does not print raw defaults, prompt values, sensitive
  values, option selections, command templates, rendered commands, storage JSON,
  environment values, env-file contents, shell payloads, or clipboard payloads.
- Confirm preview is read-only and does not mutate the selected storage file.
- Confirm unresolved prompts are reported as planning state and do not start an
  interactive prompt runner.

### Storage Contracts

- Confirm command library storage snapshots are versioned envelopes with
  metadata and a sensitive-data policy.
- Confirm storage success and failure results use structured `ok` shapes with
  warnings, errors, operation names, recoverability, and validation issues.
- Confirm migration contracts expose migration id, source version, target
  version, destructive behavior, result data, warnings, errors, and recovery
  metadata.
- Confirm raw prompted sensitive runtime values are not modeled as stored by
  default; storage may store command templates, non-secret defaults,
  sensitivity markers, and safety metadata.

### Node Storage Adapter

- Confirm `@commandary/storage-node` exposes a JSON file adapter that satisfies
  `CommandLibraryStorageAdapter`.
- Confirm save/load round trip uses an explicit caller-provided file path.
- Confirm missing file load returns a structured `storage.not-initialized`
  result.
- Confirm invalid JSON returns a structured `storage.snapshot.invalid` result
  without echoing raw invalid file contents.
- Confirm unsupported storage version returns a structured
  `storage.migration.required` or equivalent migration-required failure.
- Confirm Node filesystem APIs remain isolated to `packages/storage-node`.
- Confirm no default app data directory, environment-variable discovery, or
  hidden storage location is selected.

### Import/Export Contract And Behavior

- Confirm export planning includes sensitivity warnings and user-warning
  metadata.
- Confirm export bundles are versioned, adapter-neutral portable artifacts.
- Confirm invalid export input is blocked with structured issues.
- Confirm import bundle validation treats input as untrusted and rejects
  unsupported kinds, unsupported versions, invalid shape, and forbidden raw
  sensitive runtime value fields.
- Confirm import planning detects conflicts and review-required command
  changes before apply.
- Confirm apply behavior is pure in-memory and does not mutate the input
  bundle or target library.
- Confirm import/export behavior does not depend on `@commandary/storage-node`.
- Confirm storage JSON is not treated as the import/export format.

### Command Pack Contract

- Confirm command packs are defined as reviewable data artifacts, not
  executable installers, plugin packages, storage snapshots, import/export
  bundles, marketplace artifacts, backend/API/sync payloads, or OpenAPI
  contracts.
- Confirm command pack contract docs define pack envelope metadata, command
  entry semantics, variables, options, defaults, sensitive markers,
  secret-reference placeholders, safety metadata, tags, workspace metadata,
  environment metadata, examples, source/trust, versioning, compatibility,
  future validation, and review-before-use expectations.
- Confirm pack validation expectations fail closed before adding pack content
  to a user library: no storage mutation, shell execution, clipboard access,
  hidden source reads, or command materialization occurs for invalid packs.
- Confirm command packs are distinguished from local storage JSON and from
  import/export bundles.
- Confirm future CLI and visual pack flows must consume shared contract and
  validation behavior instead of duplicating validation, redaction, safety,
  import/export, storage, or secret-reference rules.

### CLI Foundation

- Confirm help output works through the existing CLI package script.
- Confirm version output works through the existing CLI package script.
- Confirm `workspace create <storage-path> <workspace-id> <name>` requires an
  explicit storage path, normalizes the workspace id and name through shared
  core helpers, rejects invalid and duplicate ids before saving, validates the
  updated command library, saves only after successful validation, and prints
  only the created workspace id and name.
- Confirm `workspace list <storage-path>` is read-only, preserves stored
  workspace order, handles an empty workspace collection, and prints safe
  workspace summaries only.
- Confirm `workspace show <storage-path> <workspace-id>` is read-only,
  normalizes the workspace id, fails safely for missing workspaces, and does
  not print workspace context.
- Confirm `workspace edit <storage-path> <workspace-id> <name>` updates only
  the selected workspace name, preserves workspace id, description, context,
  unrelated commands, other metadata collections, and storage policy, validates
  before saving, and fails safely for invalid or missing input.
- Confirm `workspace delete <storage-path> <workspace-id>` removes only one
  unreferenced workspace metadata record, blocks deletion when saved commands
  reference the workspace, does not cascade, force, disassociate, or rewrite
  command references, validates before saving, and fails safely for missing
  workspaces.
- Confirm workspace command output does not print command templates, workspace
  context, raw JSON, storage snapshots, hidden paths, secrets, validation
  objects, or unrelated command details.
- Confirm `command workspace set <storage-path> <command-id> <workspace-id>`
  requires an explicit storage path, command id, and workspace id; plans the
  association through shared core helpers; fails safely when the command or
  workspace is missing; updates only the selected command workspace
  association; validates before saving; and prints only the command id and
  workspace id.
- Confirm `command workspace clear <storage-path> <command-id>` requires an
  explicit storage path and command id; plans the disassociation through shared
  core helpers; fails safely when the command is missing; removes only the
  selected command workspace association; validates before saving; and prints
  only the command id.
- Confirm command workspace association output does not print command
  templates, raw environment values, raw environment-source values, raw JSON,
  storage snapshots, hidden paths, secrets, validation objects, or unrelated
  command details.
- Confirm `command tags set <storage-path> <command-id> <tag-id>...` requires
  an explicit storage path, command id, and one or more tag ids; plans the
  association through shared core helpers; rejects duplicate normalized
  requested tag ids; fails safely when the command or requested tag is missing;
  replaces only the selected command tag associations; validates before saving;
  preserves library tag records; and prints only the command id and normalized
  requested tag ids.
- Confirm `command tags add <storage-path> <command-id> <tag-id>...` requires
  an explicit storage path, command id, and one or more tag ids; plans through
  shared core helpers; rejects duplicate normalized requested tag ids; fails
  safely when the command or requested tag is missing; appends requested new
  tags while preserving existing selected-command tag order; validates before
  saving; preserves library tag records; and prints only the command id and
  normalized requested tag ids.
- Confirm `command tags remove <storage-path> <command-id> <tag-id>...`
  requires an explicit storage path, command id, and one or more tag ids; plans
  through shared core helpers; rejects duplicate normalized requested tag ids
  where shared helper semantics require it; fails safely when the command is
  missing; removes only requested selected-command tag associations; preserves
  remaining selected-command tag order; validates before saving; preserves
  library tag records; and prints only the command id and normalized requested
  tag ids.
- Confirm `command tags clear <storage-path> <command-id>` requires an
  explicit storage path and command id; plans through shared core helpers;
  fails safely when the command is missing; removes only the selected command
  tag associations; validates before saving; preserves library tag records;
  and prints only the command id.
- Confirm command tags association output does not print command templates, raw
  environment values, raw environment-source values, raw JSON, storage
  snapshots, hidden paths, secrets, validation objects, or unrelated command
  details.
- Confirm `command environment set <storage-path> <command-id>
  <environment-id>` requires an explicit storage path, command id, and
  environment id; plans through shared core helpers; fails safely when the
  command or target environment is missing; updates only the selected command
  environment association; validates before saving; preserves library
  environment records; and prints only the command id and environment id.
- Confirm `command environment clear <storage-path> <command-id>` requires an
  explicit storage path and command id; plans through shared core helpers;
  fails safely when the command is missing; removes only the selected command
  environment association; validates before saving; preserves library
  environment records; and prints only the command id.
- Confirm command environment association output does not print command
  templates, raw environment values, raw environment-source values, raw JSON,
  storage snapshots, hidden paths, secrets, validation objects, or unrelated
  command details.
- Confirm `command environment-source set <storage-path> <command-id>
  <source-id>` requires an explicit storage path, command id, and source id;
  plans through shared core helpers; fails safely when the command or target
  environment source is missing; updates only the selected command environment
  source association; validates before saving; preserves library environment
  source records; and prints only the command id and source id.
- Confirm `command environment-source clear <storage-path> <command-id>`
  requires an explicit storage path and command id; plans through shared core
  helpers; fails safely when the command is missing; removes only the selected
  command environment source association; validates before saving; preserves
  library environment source records; and prints only the command id.
- Confirm command environment-source association output does not print command
  templates, raw environment values, raw environment-source values, env file
  contents, raw JSON, storage snapshots, hidden paths, secrets, validation
  objects, or unrelated command details, and does not imply environment values
  were read or resolved.
- Confirm `tag create <storage-path> <tag-id> <label>` requires an explicit
  storage path, normalizes the tag id and label through shared core helpers,
  rejects invalid and duplicate ids before saving, validates the updated
  command library, saves only after successful validation, and prints only the
  created tag id and label.
- Confirm `tag list <storage-path>` is read-only, preserves stored tag order,
  handles an empty tag collection, and prints safe tag summaries only.
- Confirm `tag show <storage-path> <tag-id>` is read-only, normalizes the tag
  id, fails safely for missing tags, and prints safe selected tag detail only.
- Confirm `tag edit <storage-path> <tag-id> <label>` updates only the selected
  tag label, preserves tag id, description, unrelated commands, other metadata
  collections, and storage policy, validates before saving, and fails safely
  for invalid or missing input.
- Confirm `tag delete <storage-path> <tag-id>` removes only one unreferenced
  tag metadata record, blocks deletion when saved commands reference the tag,
  does not cascade, force, disassociate, or rewrite command references,
  validates before saving, and fails safely for missing tags.
- Confirm tag command output does not print command templates, raw JSON,
  storage snapshots, hidden paths, secrets, validation objects, or unrelated
  command details.
- Confirm `environment create <storage-path> <environment-id> <name>` requires
  an explicit storage path, normalizes the environment id and name through
  shared core helpers, rejects invalid and duplicate ids before saving,
  validates the updated command library, saves only after successful
  validation, and prints only the created environment id and name.
- Confirm `environment list <storage-path>` is read-only, preserves stored
  environment order, handles an empty environment collection, and prints safe
  environment summaries only.
- Confirm `environment show <storage-path> <environment-id>` is read-only,
  normalizes the environment id, fails safely for missing environments, and
  prints safe selected environment detail only.
- Confirm `environment edit <storage-path> <environment-id> <name>` updates
  only the selected environment name, preserves environment id, kind,
  description, advisory metadata fields, unrelated commands, other metadata
  collections, and storage policy, validates before saving, and fails safely
  for invalid or missing input.
- Confirm `environment delete <storage-path> <environment-id>` removes only
  one unreferenced environment metadata record, blocks deletion when saved
  commands reference the environment, does not cascade, force, disassociate,
  or rewrite command references, validates before saving, and fails safely for
  missing environments.
- Confirm `environment source create <storage-path> <source-id> <kind> <label>`
  requires an explicit storage path, source id, kind, and label, normalizes
  source id, kind, and label through shared core helpers, rejects invalid and
  duplicate source ids before saving, validates the updated command library,
  saves only after successful validation, and prints only the source id, kind,
  and label.
- Confirm `environment source list <storage-path>` is read-only, preserves stored
  environment source order, handles an empty environment source collection, and
  prints safe environment source summaries only.
- Confirm `environment source show <storage-path> <source-id>` is read-only,
  normalizes the source id, fails safely for missing sources, and prints safe
  selected environment source detail only.
- Confirm environment command output does not print command templates, raw
  environment values, environment-source values, raw JSON, storage snapshots,
  hidden paths, secrets, validation objects, or unrelated command details.
- Confirm environment source command output does not print command templates, raw
  environment values, environment-source values, raw JSON, storage snapshots,
  hidden paths, secrets, validation objects, or unrelated command details.
- Confirm production-like environment metadata is shown only as advisory
  context and does not imply environment values were read or resolved.
- Confirm `list <storage-path>` is read-only, preserves stored command order,
  preserves the command count line, and prints deterministic safe metadata
  summary lines only for returned commands. Commands without metadata should
  have deterministic output. Metadata summaries may include workspace id and
  safe workspace name, tag ids and safe tag labels, environment id/name/kind
  with production-like advisory context, and environment source id/kind with a
  safe source label.
- Confirm `list workspace <storage-path> <workspace-id>` is read-only,
  requires an explicit storage path and workspace id, validates the workspace
  id through shared core metadata filtering behavior, fails safely for invalid
  or missing workspace metadata, preserves stored command order for returned
  commands, preserves the command count line with the filtered count, and
  prints deterministic safe metadata summary lines only for returned commands.
- Confirm `list tag <storage-path> <tag-id>` is read-only, requires an
  explicit storage path and tag id, validates the tag id through shared core
  metadata filtering behavior, fails safely for invalid or missing tag
  metadata, preserves stored command order for returned commands, preserves
  the command count line with the filtered count, and prints deterministic safe
  metadata summary lines only for returned commands.
- Confirm `list environment <storage-path> <environment-id>` is read-only,
  requires an explicit storage path and environment id, validates the
  environment id through shared core metadata filtering behavior, fails safely
  for invalid or missing environment metadata, preserves stored command order
  for returned commands, preserves the command count line with the filtered
  count, and prints deterministic safe metadata summary lines only for returned
  commands.
- Confirm `search <storage-path> <query>` is read-only, requires an explicit
  query, preserves existing command id/title matching semantics and result
  ordering, does not search metadata fields, and prints deterministic safe
  metadata summary lines only for returned commands.
- Confirm `search workspace <storage-path> <workspace-id> <query>` is
  read-only, requires an explicit storage path, workspace id, and query,
  validates the workspace id through shared core metadata filtering behavior,
  fails safely for invalid or missing workspace metadata, preserves existing
  command id/title matching semantics and result ordering, does not search
  command templates or metadata fields, preserves the match count line with the
  filtered match count, and prints deterministic safe metadata summary lines
  only for returned commands.
- Confirm `search tag <storage-path> <tag-id> <query>` is read-only, requires
  an explicit storage path, tag id, and query, validates the tag id through
  shared core metadata filtering behavior, fails safely for invalid or missing
  tag metadata, preserves existing command id/title matching semantics and
  result ordering, does not search command templates or metadata fields,
  preserves the match count line with the filtered match count, and prints
  deterministic safe metadata summary lines only for returned commands.
- Confirm `search environment <storage-path> <environment-id> <query>` is
  read-only, requires an explicit storage path, environment id, and query,
  validates the environment id through shared core metadata filtering behavior,
  fails safely for invalid or missing environment metadata, preserves existing
  command id/title matching semantics and result ordering, does not search
  command templates, environment names, production-like metadata, environment
  source labels, or other metadata fields, preserves the match count line with
  the filtered match count, and prints deterministic safe metadata summary
  lines only for returned commands.
- Confirm `list` and `search` output does not print command templates,
  unrelated command details, raw environment values, raw environment-source
  values, env file contents, hidden paths, secrets, variables/defaults, raw
  JSON, storage snapshots, or validation objects, and does not imply source
  value reading or value resolution.
- Confirm `list` and `search` only implement the workspace, tag, and
  environment filter subcommands for metadata filtering; environment-source
  filters, multi-filter behavior, flags, JSON output, add/edit metadata
  collection, copy, run, shell execution, clipboard, and source value-reading
  behavior remain unimplemented.
- Confirm `show <storage-path> <command-id>` is read-only, preserves selected
  command template output, prints safe selected-command metadata detail or
  deterministic `Metadata: none`, prints safe command-local variable,
  option, prompt requirement, sensitivity, and default-state metadata
  summaries, and does not print unrelated command details, raw variable/default
  values, raw environment values, raw environment-source values, env file
  contents, hidden paths, secrets, raw JSON, storage snapshots, validation
  objects, or imply run safety enforcement or value resolution.
- Confirm `show` does not change its selected-command detail behavior, does not
  change `list` or `search` workspace filter behavior, does not collect
  metadata through `add` or `edit`, and does not add copy, run, shell
  execution, clipboard, or source value-reading behavior.
- Confirm a deliberately unsupported product command argument returns a
  non-zero exit code and a structured unknown-command failure through the CLI
  result model.
- Confirm help output advertises only implemented commands and does not
  advertise unimplemented metadata list/search filter subcommands, copy, run,
  import, export, unsupported pack workflows, or secret behavior.
- Confirm `pack inspect <pack-json-path>` loads only an explicit command pack
  JSON file path, prints a safe load/parse/validation summary, delegates parse
  and validation to shared core, and does not install, add, execute, copy, run,
  import, export, mutate command-library storage, select a default app data
  directory, or read an environment-variable pack path.
- Confirm the CLI foundation does not execute shell commands, access the
  clipboard, implement prompts, choose a default storage path, or read an
  environment-variable storage path.

## Expected Evidence For Future Reviews

Future reviews should collect evidence outside this file:

- repository and PR or issue reference when applicable
- files changed
- exact validation commands run
- summarized command outcomes and any failing package or test names
- scenario notes for areas reviewed manually
- security and sensitivity checks performed
- documentation boundary checks performed
- risks, limitations, and remaining work

Do not paste raw command output into this plan. Do not store secrets, raw
sensitive runtime values, local private paths, branch names, commit SHAs,
roadmap progress, release readiness, or approval history here.

## Security And Sensitivity Checks

Each review that uses this plan should check:

- no secrets in docs, tests, fixtures, or examples
- no raw prompted sensitive runtime values in committed fixtures
- no raw sensitive literal defaults for sensitive variables
- no command packs or examples containing real secrets
- sensitive values are redacted in previews
- sensitive values are not included in validation, safety, storage,
  import/export, or CLI error messages
- no `process.env` reads unless explicitly scoped in a future issue
- no hidden storage location, default app data directory, or environment-based
  storage discovery
- no shell execution, process spawning, or terminal handoff behavior
- no clipboard integration
- no secrets vault implementation or encryption claims before implementation
- no command pack executable installation behavior
- no dynamic selection adapter silently reading arbitrary files, environment
  variables, or secrets
- no import execution
- no storage adapter dependency from `packages/core`
- no `docs/api/` directory or OpenAPI contract until authorized under ADR 0004

If a future issue introduces a legitimate sensitive integration, update this
plan only with stable validation scenarios and keep raw sensitive evidence out
of durable docs.

## Documentation Boundary Checks

This plan is reusable validation guidance, not proof that validation passed.

Future PRs may cite the commands and scenarios run from this plan, but this
plan itself must not store run outputs. Implementation evidence belongs in PR
bodies, review comments, terminal reports, or scoped validation output, not in
durable docs.

Roadmap progress must remain in issues and PRs, not fixed docs. CLI-first
remains implementation sequencing only. A future desktop/interface must
consume shared core/domain behavior instead of duplicating validation, safety,
variable resolution, storage, import/export, redaction, or copy/run logic.

Documentation review should also confirm:

- no live issue, PR, branch, commit, test-output, release-readiness, roadmap
  progress, or approval state is stored
- no commands are documented unless they exist
- no CI, workflow, build, lint, coverage, release, package, publish, docs
  validation, link-check, or e2e command is invented
- no implementation code, product behavior, `docs/api/`, OpenAPI contract, or
  `apps/desktop` is added as part of documentation-only validation work
- docs do not imply CLI-only product architecture
- docs define no-flags-first as normal product UX direction, not as a claim
  that all flags are impossible forever
- docs model sensitive defaults as secret references, not literal secret values
- docs model command packs as reviewable templates and metadata, not executable
  scripts with secrets
- future desktop/interface behavior remains protected by shared core/domain
  boundaries

## Known Boundaries And Deferred Behavior

For this validation scope, CLI foundation scenarios cover existing CLI package
behavior and deferred-command boundaries. Product commands for copy, run,
import, export, prompts, clipboard access, shell execution,
command metadata association subcommands other than command workspace
set/clear, command tags set/add/remove/clear, command environment set/clear,
and command environment-source set/clear, metadata list/search filters beyond
workspace, command
packs except read-only explicit-path pack inspection, secrets, default storage
discovery, and package or release
behavior are deferred until separately scoped.

Shared core safety classification is advisory and does not make arbitrary
shell commands safe. It must not be described as a sandbox or execution
guarantee.

The Node JSON file storage adapter is local persistence only. JSON persistence
is not the portable import/export contract, sync format, public API format,
OpenAPI contract, plugin format, or release format.

No default storage directory is selected by current implementation. Desktop/interface
implementation, HTTP API behavior, `docs/api/`, and OpenAPI contracts are
outside this validation scope unless separately authorized.

Secrets vault behavior, command pack add/install/browse/list/apply behavior,
dynamic selection adapters, clipboard integration, shell execution,
import/export CLI behavior, and broader product CLI commands remain deferred
until separately scoped.

## Failure Handling Guidance

If a validation command or manual scenario fails:

- stop before claiming the scope is complete
- record the failing command or scenario and concise failure summary in the PR,
  review, or terminal report
- avoid storing raw output or pass/fail state in durable docs
- check whether the failure is caused by dependency setup, local environment,
  scoped documentation changes, or an implementation defect
- fix only the scoped change when the failure is within the authorized scope
- raise a separate follow-up when the failure requires implementation,
  tooling, CI, release, API, desktop, or product-command work outside the
  active scope
- scrub secrets and raw sensitive values from any report before sharing

If validation reveals missing or misleading commands in durable docs, correct
only the stable command documentation that is in scope and explain the change
in the PR.

## Future Issue Use

Future issues should use this plan by selecting the sections relevant to their
changed surface, running the applicable existing commands, and reporting
evidence outside durable docs.

When future behavior is added, update this plan only after the behavior and
commands exist. Add stable scenarios, prerequisites, or command rows that a
future reviewer can repeat. Do not update this plan with one-time validation
results, roadmap progress, branch state, release readiness, or implementation
history.
