# ADR 0016: Command Packs Contract

## Status

Accepted

## Context

ADR 0014 accepts command packs as reviewable template packs, not executable
installation scripts. ADR 0014 intentionally left the concrete pack contract,
source/trust model, versioning, compatibility rules, and validation
expectations for a later decision.

Commandary now needs that durable contract before built-in packs, pack
validation, pack installation, pack browsing, CLI pack flows, or future visual
adapter pack flows are implemented. The contract must preserve the existing
local-first, shared core/domain, command execution safety, import/export,
secret-reference, no-flags-first, and adapter-boundary decisions.

The current implementation has shared command, variable, safety, storage, and
import/export contracts, a Node JSON storage adapter, and CLI command CRUD
foundation behavior. It does not implement command pack files, pack parsing,
pack validation, pack installation, pack browsing, import/export CLI commands,
copy, run, shell execution, clipboard integration, secrets vault behavior,
desktop/interface behavior, backend/API/sync/plugin behavior, OpenAPI
contracts, package publication, or release behavior.

## Decision

Command packs use a durable data-artifact contract. A command pack is a
reviewable collection of command templates and metadata. It is not an
executable installer, plugin, storage snapshot, import/export bundle,
marketplace package, backend artifact, API contract, or sync payload.

Pack installation, import, review, or use must not execute commands, shell
scripts, package-manager scripts, lifecycle hooks, plugin code, network calls,
or hidden setup behavior. Pack content is untrusted until validated and
reviewed by the user. Source metadata, signatures, or future built-in status
may help users evaluate provenance, but they must not bypass validation,
redaction, safety review, or explicit user approval.

### Pack Artifact Structure

The command pack contract is a JSON-compatible data envelope. This ADR defines
the logical artifact contract, not a parser implementation or a built-in pack
file. Future implementation may choose a safe concrete serialization only if
it preserves this envelope, avoids executable parser modes, and is separately
validated.

The top-level envelope has these required logical fields:

```text
kind: "commandary.command-pack"
contractVersion: 1
pack:
  id
  name
  version
  family
  description
  source
  compatibility
commands
```

The top-level envelope may include:

- `tags`
- `workspaces`
- `environments`
- `environmentSources`
- `examples`
- `safety`
- `security`
- `license`
- `maintainers`
- `notes`

Pack artifacts must be plain data. They must not contain executable
installation scripts, generated code to run, lifecycle hooks, plugin modules,
binary payloads, backend/API/sync behavior, marketplace behavior, OpenAPI
contracts, storage snapshots as the pack format, raw secret values, or hidden
side effects.

### Pack Envelope Metadata

Required envelope metadata:

- `contractVersion`: the command pack contract version. Version `1` is the
  version defined by this ADR.
- `pack.id`: a stable pack identifier. It must be non-empty, pack-scoped, and
  suitable for namespacing future local command ids.
- `pack.name`: user-visible pack name.
- `pack.version`: pack content version. It should follow semantic versioning
  where practical, but compatibility is determined by explicit compatibility
  metadata, not by name alone.
- `pack.family`: ecosystem or category family, such as git, database, web,
  cloud, terminal/system, or another reviewed category.
- `pack.description`: concise reviewable description of the pack purpose.
- `pack.source`: provenance metadata.
- `pack.compatibility`: contract and product compatibility metadata.
- `commands`: non-empty command template entry list.

Optional envelope metadata may describe pack-level tags, suggested workspace
labels, environments, environment sources, examples, safety notes, security
notes, license, maintainers, or other reviewable metadata. Optional metadata
must remain data-only and safe to display.

### Source, Trust, Versioning, and Compatibility

`pack.source` must identify where the pack came from at the level known by the
pack artifact. It should support:

- source type, such as built-in, local file, internal organization, third
  party, or unknown
- source name or publisher when known
- source URL or repository when known
- revision, digest, or signature metadata when available
- license and maintainer/contact metadata when available
- human-readable provenance notes

Source metadata is evidence for review, not an authorization mechanism. Packs
from unknown, third-party, local, or network-derived sources remain untrusted
until validation and user review are complete. Future built-in packs also
remain data artifacts and must pass the same structural, safety, and no-secret
checks.

`pack.compatibility` must state the command pack contract version or version
range the pack targets. It may also state minimum Commandary product version,
maximum tested Commandary product version, required shared-core capabilities,
optional capabilities, platform assumptions, or adapter assumptions.

Compatibility rules:

- Unsupported major contract versions are errors.
- Missing required compatibility metadata is an error.
- Unknown required capabilities are errors.
- Unknown optional capabilities are warnings.
- Newer minor metadata that can be ignored without changing command semantics
  may be a warning.
- Compatibility metadata must not cause commands to run, files to be read, or
  remote resources to be fetched.

Pack content versioning is separate from contract versioning. A pack content
version changes when the templates or metadata change. A contract version
changes when Commandary changes the pack artifact semantics.

### Command Entry Semantics

Each command entry is a reviewable template entry. It must include:

- pack-scoped command id
- title
- command template
- description
- variables list, which may be empty
- safety metadata

Each command entry may include:

- option definitions
- non-sensitive defaults
- sensitive markers
- secret-reference placeholders
- tags
- workspace metadata
- environment metadata
- environment source metadata
- examples
- pack-local notes

Command ids are unique within a pack. A future pack add/install flow must
detect duplicates inside the pack as errors. A duplicate between a pack entry
and an existing local library command must never overwrite silently. Future
behavior may reject the duplicate, require user-selected namespacing, or
require explicit conflict resolution before adding the command.

Pack-scoped command ids are not automatically local storage ids. Future
implementation may preserve them, prefix them with `pack.id`, or map them to a
local user-approved id, but the mapping must be reviewable and must not hide
conflicts.

Command templates are data. They are not run during pack validation, review,
installation, or import. Future copy or run behavior must still go through
shared variable/default/option resolution, redacted preview, safety warnings,
and explicit copy or run approval.

### Variable Definition Rules

Pack variables define placeholders that may be resolved before copy or run.
Variable names must be stable within a command and should follow the existing
Commandary variable-name shape: start with a letter or underscore and contain
only letters, numbers, and underscores.

Variable definitions must state:

- name
- type or expected value shape
- prompt requirement
- sensitive marker
- default behavior
- validation expectations when applicable
- redaction/materialization expectations when applicable

Variables referenced by a command template must have a matching variable
definition unless a later contract revision explicitly supports a different
placeholder mechanism. Undefined referenced variables are validation errors.
Defined variables that are not referenced may be warnings unless the variable
is intentionally used by future option rendering metadata.

Sensitive variables must be marked sensitive. Sensitive variables must not use
raw literal defaults. They may include secret-reference placeholders, aliases,
labels, or guidance only.

### Option and Default Rules

Options are guided product choices that may later render underlying tool
flags, arguments, or values. Options are data definitions, not executable code
and not an adapter-specific flag parser.

Option definitions should state:

- option id or name
- type, such as boolean, choice, number, text, path, or secret
- prompt label or description
- allowed choices or value constraints where applicable
- how the selected value affects the command template or rendered argument
  when future preparation behavior exists
- default behavior
- sensitivity and redaction behavior

Defaults must declare their source:

- no default
- non-sensitive literal default
- non-sensitive choice default
- secret-reference placeholder for sensitive defaults
- future dynamic source declaration, only after that source is separately
  scoped and validated

Non-sensitive literal and choice defaults are allowed when they are safe to
display and export. Sensitive defaults must use secret-reference placeholders
only. Defaults must not read `process.env`, hidden config, local files, keychain
entries, vault entries, or external services during validation or review.

### Sensitive Marker and Secret-Reference Rules

Packs must not contain real secrets, raw sensitive values, private keys,
tokens, passwords, credential-bearing URLs, raw connection strings, or
materialized sensitive examples.

Packs may include secret-reference placeholders. A secret-reference
placeholder may include:

- a stable placeholder id
- a user-visible alias or label
- optional scope or association metadata
- optional guidance about what kind of secret the user should map

It must not include:

- raw secret value
- encrypted secret value
- vault payload
- environment variable value
- keychain item value
- external secret manager response

Secret-reference placeholders are unresolved until a future authorized vault or
secret-mapping flow lets the user provide or map the value. A placeholder name
such as `GITHUB_TOKEN` is guidance only; Commandary must not silently read an
environment variable or hidden source because that name appears in a pack.

### Safety Metadata Expectations

Pack entries must carry reviewable safety metadata. Safety metadata is an
author-provided hint and cannot mark a command as safe. Shared core/domain
safety classification may add warnings, require confirmations, or block future
copy/run preparation regardless of pack-provided metadata.

Safety metadata should describe:

- expected risk level or review requirement
- known destructive, network, privilege, database, package mutation, or
  production-affecting behavior
- environment assumptions, especially production or staging context
- required user review notes
- commands that should not be run without project-specific adaptation

Commands that affect production, mutate dependencies, delete data, modify
databases, change infrastructure, or use elevated privileges should be marked
review-required. Missing or weak safety metadata may be a validation warning
or error depending on future validation policy and command risk signals.

### Tags, Workspace, and Environment Metadata

Pack-level and command-level tags are suggestions for discovery and review.
They must not replace validation or user review.

Workspace metadata in packs is advisory. It may provide labels, categories, or
expected context, but it must not assume a real local path, repository path, or
working directory exists on the user's machine.

Environment metadata may use accepted baseline names such as local,
development, staging, production, or test, or reviewed custom labels. Declared
production or production-like metadata must influence future safety warnings
and review requirements.

Environment source metadata may describe expected value sources, such as
user-provided values or future explicitly scoped environment-file behavior. It
must not silently read environment variables, hidden files, local config, or
secrets during pack validation, review, installation, copy, or run
preparation.

### Examples Policy

Examples are optional and must be sanitized. They are documentation and review
aid data, not commands to execute.

Examples must not contain:

- real credentials or secret-looking values
- private repository URLs with credentials
- private local paths
- production endpoints that look real
- raw customer, user, or organization data
- command output that exposes sensitive values

Examples should use placeholders, obviously fake domains such as
`example.com`, and non-sensitive illustrative values. Examples that include
sensitive markers must show aliases or redaction placeholders, never raw
values. Future validation should reject or warn on examples that look like
real secrets or raw sensitive data.

### Relationship to Storage JSON

Command packs are not local storage JSON. Storage JSON is local persistence for
a user's command library through the Node storage adapter. Pack artifacts are
reviewable template sources that may later be validated, reviewed, and
normalized into local command records.

A pack must not include storage snapshot envelope fields, migration metadata,
local storage references, adapter metadata, or full command-library
persistence snapshots as its format. Future implementation may reuse shared
domain validation concepts, but it must not treat `@commandary/storage-node`
JSON as a command pack format.

### Relationship to Import/Export Bundles

Command packs are not import/export bundles. Import/export bundles are
portable command-library exchange artifacts for backup, migration, and
controlled sharing. Command packs are template and metadata sources for adding
reviewed commands to a library.

Future implementation may reuse validation, redaction, review planning, and
normalization concepts between packs and import/export, but the contracts have
different purposes and must remain distinct. Pack review/add flows must not
silently become import/export CLI behavior.

### Future Validation Expectations

This ADR defines expectations for future validation. It does not implement a
validator.

Future pack validation should produce structured errors and warnings before
any pack content can be added to a user library. Failure-safe behavior is the
default: invalid pack content is not added, no command is executed, no storage
is mutated, no clipboard is accessed, no shell is invoked, and no hidden
source is read.

Expected errors:

- envelope is not a data object
- unsupported `kind`
- unsupported major `contractVersion`
- missing required metadata
- invalid pack id, name, version, family, description, source, or
  compatibility metadata
- missing or empty command entries
- duplicate pack command ids
- invalid command id, title, command template, description, variables,
  options, defaults, sensitive markers, safety metadata, tags, workspace
  metadata, environment metadata, examples, or source metadata
- template references undefined variables
- sensitive variables with raw literal defaults
- secret-reference placeholders that contain raw or encrypted values
- fields that attempt executable install behavior, plugin code, backend/API
  behavior, sync behavior, marketplace behavior, OpenAPI contracts, storage
  snapshots, shell execution hooks, or hidden side effects
- obvious real secrets or raw sensitive values where detection is available
- incompatible required capabilities

Expected warnings:

- missing optional provenance details
- unknown optional capabilities
- examples that are too sparse for review
- defined variables not referenced by templates
- weak safety notes on commands that otherwise validate
- production-like names or risk signals requiring extra review
- source metadata that is unknown or unverifiable

Future validation must also define size limits, parser safety rules, unknown
field handling, duplicate handling with existing libraries, examples
sanitization, compatibility checks, and warning-versus-error boundaries.
Warnings must be visible during review. Errors must block adding the affected
content unless a later decision defines a more precise quarantine behavior.

### Review-Before-Use Expectations

Future pack flows must show users enough information to review before adding
or using pack content:

- pack identity, source, version, compatibility, and trust state
- commands that would be added
- command templates
- variables, options, defaults, sensitive markers, and secret references
- tags, workspace, environment, and environment source metadata
- safety metadata, warnings, and review-required markers
- examples and sanitization warnings
- local command id mapping and duplicate/conflict handling

Adding a pack to a library is a data mutation and must require explicit user
approval in the future flow. Running a command from a pack remains a separate
future run action with its own preview, context display, safety warnings, and
confirmation requirements.

### CLI and Visual Adapter Boundaries

Future CLI pack flows and future desktop/interface pack flows must consume the
same shared command pack contract and validation behavior. Adapters may differ
in presentation, but they must not duplicate or fork validation, redaction,
safety, import/export, storage, secret-reference, or review-before-use rules.

No `cmdry pack`, `cmdry import`, `cmdry export`, `cmdry copy`, or `cmdry run`
behavior is introduced by this ADR. The future visual adapter may provide
pack browsing or review UI only after separately scoped implementation. Pack
registry, marketplace, plugin, backend/API/sync, shell execution, clipboard,
secrets vault, keychain, package publication, and release behavior remain out
of scope.

## Consequences

- Future pack implementation has a durable contract for envelope metadata,
  command entries, variables, options, defaults, sensitive markers, examples,
  source/trust, versioning, compatibility, review, and validation.
- Command packs remain reviewable data artifacts and cannot become hidden
  installers or plugin packages through this contract.
- Storage JSON, import/export bundles, and command packs remain separate
  artifacts with different purposes.
- CLI and future visual adapters have a shared boundary to consume instead of
  inventing separate pack rules.
- Future validation and review flows have a larger up-front contract to
  implement, but the safety and compatibility rules are clearer before pack
  files or pack UX exist.

## Alternatives Considered

- Reuse storage JSON as the pack format: rejected because storage JSON is
  local persistence and carries storage snapshot semantics, not reviewable
  template-source semantics.
- Reuse import/export bundles as command packs: rejected because bundles are
  portable library exchange artifacts for backup, migration, and controlled
  sharing, while packs are template sources for reviewed addition.
- Treat packs as executable installers: rejected because it would introduce
  hidden side effects and execution before review.
- Treat packs as plugins or marketplace packages: rejected because plugin and
  marketplace architecture is outside the current product boundary.
- Define only prose guidance and no artifact fields: rejected because future
  pack files and validators need stable envelope, entry, compatibility, and
  source/trust semantics.
- Define the contract as shared data semantics with deferred implementation:
  accepted because it makes future pack validation and adapter work actionable
  without adding runtime behavior now.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
