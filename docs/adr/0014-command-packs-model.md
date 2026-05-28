# ADR 0014: Command Packs Model

## Status

Accepted

## Context

Commandary should help users start from useful reusable command templates
without treating those templates as executable installation scripts. Common
project ecosystems often need similar command shapes, variable definitions,
options, tags, environment metadata, and safety metadata.

Command packs need durable product boundaries before implementation because
they affect import validation, storage, safety review, sensitive markers,
secret handling, future CLI UX, and future desktop/interface UX.

No command pack implementation, command pack format, command pack installer,
built-in pack files, remote marketplace, plugin system, backend, sync service,
or pack registry exists in the current foundation.

The source basis is `docs/product/product-specification.md`,
`docs/roadmap/roadmap-analysis.md`, ADR 0001, ADR 0002, ADR 0003, ADR 0004,
ADR 0011, ADR 0012, ADR 0013, `docs/architecture/arc42/index.md`,
`docs/architecture/c4/container.md`,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`, and the umbrella roadmap issue as
planning context.

## Decision

Command packs are a first-class product feature. They are reviewable template
packs, not executable installation scripts.

Command packs may include:

- Command templates.
- Variable definitions.
- Option definitions.
- Non-sensitive defaults.
- Sensitive markers.
- Secret-reference placeholders or guidance without real secret values.
- Safety metadata.
- Tags.
- Workspace or environment metadata.
- Descriptions.
- Examples without real secrets.
- Pack metadata such as pack name, version, family, source, and compatibility
  when a pack contract is designed.

Command packs must not include:

- Real secrets.
- Executable installation scripts.
- Hidden side effects.
- Unreviewed shell execution.
- Backend, sync, plugin, marketplace, or API behavior unless separately
  authorized.

Pack installation must not execute anything. Packs must be validated and
reviewable before use. Imported pack templates should be treated as untrusted
until validated, normalized, and reviewed. Risky commands or
production-affecting templates from packs should carry safety metadata or
require review before run behavior is allowed.

Initial desired pack families may include:

- git
- github
- python
- django
- postgres
- php
- java
- javascript
- typescript
- react
- next
- tailwind
- flutter
- expo
- docker
- docker compose
- cloud
- terminal/system

The pack model should support CLI and future desktop/interface adapters. The
CLI may guide pack selection and review through prompts. The future visual
interface may provide richer browsing, review, forms, and previews. Both
adapters must consume shared validation, redaction, safety, import/export, and
secret-reference rules where practical.

This ADR does not implement packs, define the final pack file format, add
built-in pack files, add a pack registry, add a marketplace, add plugin
architecture, add backend/API/sync behavior, or implement pack installation
commands.

## Consequences

- Commandary can provide reusable ecosystem templates without executing
  unreviewed code at install time.
- Pack content remains inspectable and portable as templates and metadata.
- Pack validation must account for variables, options, defaults, sensitive
  markers, safety metadata, and examples.
- Pack examples must avoid real secrets and raw sensitive values.
- Future pack implementation needs a separate contract, validation behavior,
  source/trust model, versioning, compatibility rules, and user review flow.
- Packs may overlap with import/export behavior, but they are not the same as
  raw storage snapshots or plugins.

## Alternatives Considered

- Treat packs as executable installers: rejected because it would introduce
  hidden side effects and shell execution before user review.
- Treat packs as plugins: rejected because plugin architecture is outside the
  current product boundary and requires separate scope.
- Treat packs as raw storage snapshots: rejected because packs need a
  reviewable template and metadata contract, not persistence internals.
- Reviewable template packs: accepted because they support guided command
  reuse while preserving validation, redaction, safety, and no-execution
  boundaries.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
