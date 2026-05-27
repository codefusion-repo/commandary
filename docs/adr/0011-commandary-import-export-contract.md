# ADR 0011: Commandary Import/Export Contract

## Status

Accepted

## Context

Commandary is a local-first command library. Users need import/export for
backup, migration, and controlled sharing, but command libraries may contain
command text, workspace paths, environment metadata, non-secret defaults,
safety metadata, and sensitivity markers.

The source basis is `docs/product/product-specification.md`,
`docs/roadmap/roadmap-analysis.md`, ADR 0001, ADR 0002, ADR 0003, ADR 0004,
ADR 0006, ADR 0007, ADR 0008, ADR 0009, ADR 0010,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`, and
`docs/operations/local-development.md`.

ADR 0010 selects JSON only for the first Node local storage adapter. That local
persistence format is not automatically suitable as a portable import/export
contract because imports are untrusted input and exports need explicit
sensitivity and safety boundaries.

## Decision

Commandary import/export uses shared core contracts before behavior
implementation.

Import/export bundles are versioned, adapter-neutral portable exchange
artifacts. A Commandary bundle contract records bundle kind, bundle version,
product-level metadata, command library payload, sensitivity policy, safety
policy, storage boundary, and compatibility metadata.

Imports are untrusted by default. Import planning must happen before applying
imported data, and import planning must not mutate storage, execute commands,
resolve variables, access the filesystem, access the clipboard, or call storage
adapters. Normal invalid input must be represented as structured result and
issue data rather than as hidden exceptions.

Export planning must warn about sensitivity before creating a portable bundle.
Raw prompted sensitive runtime values must be excluded by default. Exports may
still expose command text, workspace paths, metadata, non-secret defaults,
safety metadata, and sensitivity markers, so future CLI and visual adapters
must surface that boundary before export or import.

Storage snapshots remain local persistence artifacts. JSON used by
`@commandary/storage-node` is not the import/export contract. Future
import/export behavior may choose serialization under separate scope, but it
must conform to the shared portable contract rather than treating the storage
adapter JSON shape as public exchange format.

Concrete import/export behavior implementation is deferred to a later issue.

This ADR does not select CLI command syntax, desktop UI behavior, file picker
behavior, sync format, API/OpenAPI format, plugin format, backend format,
marketplace/share format, encryption/keychain strategy, backup strategy, or
release/package strategy.

## Consequences

- CLI and future visual adapters can consume one shared import/export contract.
- Portable bundles can evolve through explicit version and compatibility
  metadata.
- Future import behavior has a required planning step before mutation.
- Future export behavior has a required sensitivity-warning step before bundle
  creation.
- The storage adapter remains local persistence only, reducing pressure to make
  storage JSON a public exchange format.
- The contract adds up-front structure before concrete import/export behavior,
  but reduces the risk of leaking adapter details, unsafe imports, or raw
  prompted sensitive runtime values.

## Alternatives Considered

- Reuse storage JSON as the import/export contract: rejected because local
  persistence and portable exchange have different validation, compatibility,
  and sensitivity-warning needs.
- Implement import/export behavior first: rejected because behavior would have
  to invent contracts while handling untrusted input.
- Define the contract in the CLI adapter: rejected because import/export rules
  are product-defining shared core behavior and must be reusable by future
  adapters.
- Versioned shared core import/export contract with deferred behavior:
  accepted because it preserves adapter neutrality, local-first ownership,
  compatibility planning, and sensitivity boundaries.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
