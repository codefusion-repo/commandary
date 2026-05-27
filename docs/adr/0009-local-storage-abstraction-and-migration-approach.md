# ADR 0009: Local Storage Abstraction and Migration Approach

## Status

Accepted

## Context

Commandary is a local-first command library. User command-library data is
owned locally by the user and may include command text, workspace paths,
environment metadata, variable defaults, safety metadata, and sensitivity
markers. Storage therefore affects product behavior, security posture, data
ownership, migration safety, and future CLI plus desktop/interface
consistency.

The source basis is `docs/product/product-specification.md`,
`docs/roadmap/roadmap-analysis.md`, ADR 0001, ADR 0002, ADR 0003, ADR 0006,
ADR 0007, ADR 0008, `docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`, and
`docs/operations/local-development.md`.

The current implementation phase needs shared storage contracts before a
concrete local storage adapter is selected. Choosing a file format, database,
library, filesystem location, encryption strategy, backup mechanism, or
import/export format too early would collapse deferred decisions into the
shared domain boundary.

## Decision

Local command-library storage must be accessed through shared core storage
contracts. CLI and future desktop/interface adapters must consume those
contracts instead of depending on storage implementation details.

The shared core storage boundary defines adapter-neutral contracts for:

- loading a command-library storage snapshot
- saving a command-library storage snapshot
- checking storage availability or initialization state
- structured success and failure results
- structured storage errors
- versioned command-library storage snapshots/envelopes
- explicit, testable storage migrations

Concrete adapter implementation is deferred to a later storage adapter
decision and issue. The shared contracts do not select an exact storage
library, storage format, filesystem location, database engine, encryption or
keychain strategy, backup implementation, or import/export format.

Storage must remain local-first and user-owned. Storage snapshots must carry a
storage version and adapter-neutral metadata needed for migration. Product
created or updated metadata may be represented only when it describes the
stored command library or snapshot; durable docs must not store live issue,
PR, branch, validation, release, or roadmap state.

Migrations must be explicit and testable. A migration contract must declare a
migration id, name, description, source version, target version, destructive
behavior classification, input shape, and structured success or failure result.
Normal migration failures should be returned as structured results, not hidden
exceptions. Destructive migration behavior must not be hidden.

Raw prompted sensitive runtime values must not be stored by default. Storage
may store command templates, non-secret defaults, sensitivity markers, safety
metadata, workspace metadata, and environment metadata. Stored, exported, or
synced command libraries can expose command text, paths, metadata, variable
defaults, and sensitivity markers, so future adapters and user-facing flows
must present that sensitivity boundary clearly.

## Consequences

- CLI and future desktop/interface adapters can share storage semantics
  without knowing the concrete persistence mechanism.
- Future storage adapters have a stable contract for load/save availability,
  snapshot versioning, structured failures, validation issues, and migrations.
- Migration behavior can be unit tested before real local data is touched.
- The product avoids premature lock-in to a storage library, format,
  filesystem location, database engine, encryption strategy, backup behavior,
  or import/export format.
- Storage contracts still need future adapter implementation, runtime
  validation, migration execution rules, documentation of the selected storage
  location, recovery behavior, and user-facing sensitivity warnings.
- Local storage remains sensitive even when raw prompted sensitive runtime
  values are not stored by default.

## Alternatives Considered

- Define storage directly in the CLI adapter: rejected because it would make
  CLI-first sequencing look like CLI-only ownership and would force future
  desktop/interface behavior to duplicate or wrap CLI storage assumptions.
- Select a concrete storage library and format now: rejected because the
  current decision only needs shared contracts and migration approach; format,
  library, filesystem location, backup, and encryption choices require later
  scoped evidence.
- Treat storage snapshots as unversioned command library data: rejected
  because local user data needs explicit migration boundaries before storage
  adapters begin writing durable data.
- Store raw prompted sensitive runtime values as part of command definitions:
  rejected because product and security requirements require prompted
  sensitive values to remain runtime material by default, with markers and
  metadata stored instead.
- Shared core storage contracts with deferred adapter implementation:
  accepted because it preserves local-first ownership, shared product
  semantics, adapter neutrality, and explicit migration planning.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
