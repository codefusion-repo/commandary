# ADR 0010: Node JSON File Storage Adapter

## Status

Accepted

## Context

Commandary is local-first and stores user-owned command-library data through
the shared storage contracts created by ADR 0009. The first concrete adapter
needs durable implementation choices without moving Node filesystem behavior
into `packages/core` or selecting deferred storage, import/export, sync,
backup, encryption, desktop, API, or release decisions.

The source basis is `docs/product/product-specification.md`,
`docs/roadmap/roadmap-analysis.md`, ADR 0001, ADR 0002, ADR 0003, ADR 0006,
ADR 0007, ADR 0008, ADR 0009,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`, and
`docs/operations/local-development.md`.

## Decision

The first concrete command-library storage adapter is a Node.js filesystem
adapter in `packages/storage-node`, published inside the workspace as
`@commandary/storage-node`.

The adapter persists and loads `CommandLibraryStorageSnapshot` values through
the shared `CommandLibraryStorageAdapter` contract. Callers must provide an
explicit file path. No global app data directory, default storage location,
CLI config, environment variable, OS app data directory, or hidden discovery
mechanism is selected.

JSON is selected only as this adapter's local persistence serialization. It is
not the final import/export format, public API contract, sync protocol,
OpenAPI contract, or plugin format.

`packages/core` remains adapter-neutral. Node filesystem code belongs outside
`packages/core`, and future CLI or desktop/interface adapters can consume this
Node adapter through the shared storage contract when separately scoped.

This decision does not select encryption, keychain integration, backup or
recovery strategy, desktop storage strategy, package publication strategy,
sync format, import/export format, API format, or migration orchestration for
real user files.

## Consequences

- The first durable storage implementation can write local user-owned
  snapshots without coupling shared core/domain logic to Node filesystem APIs.
- CLI and future desktop/interface code can depend on a concrete adapter later
  without making storage behavior part of CLI command parsing or UI behavior.
- JSON is easy to inspect and test, but local files remain sensitive because
  they may expose command text, workspace paths, metadata, defaults, safety
  markers, and sensitivity markers.
- Explicit caller-provided paths keep storage ownership visible and defer
  global app data directory selection until a future scoped decision.
- Migration handling remains structured version detection only until explicit
  migrations are designed and authorized.

## Alternatives Considered

- Put filesystem persistence in `packages/core`: rejected because ADR 0002 and
  ADR 0009 require shared core/domain behavior to remain adapter-neutral.
- Select a default global storage location now: rejected because it would
  choose app data directory behavior before CLI or desktop storage UX is
  scoped.
- Treat JSON as import/export or sync format: rejected because import/export
  and sync need separate contracts, validation, threat modeling, and product
  decisions.
- Add encryption, keychain, backup, or recovery behavior now: rejected because
  those strategies require separate scope and security decisions.
- Node JSON file adapter in a separate workspace package: accepted because it
  gives Commandary its first concrete local adapter while preserving the
  shared core/domain boundary.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
