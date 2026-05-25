# ADR 0001: Local-First Product and Data Ownership

## Status

Accepted

## Context

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.
Command libraries may include command text, workspace paths, environment
metadata, variables, and sensitivity markers, so data ownership, portability,
privacy, and import/export behavior are product-level concerns.

The source basis is `AGENTS.md`, `README.md`,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`,
`docs/security/technical-security-requirements.md`,
`docs/operations/local-development.md`,
`docs/research/fixed-documentation-foundations.md`, and the umbrella roadmap
issue as planning context.

The first milestone is CLI-first implementation sequencing. It does not require
accounts, backend services, team collaboration, cloud sync, remote storage, or
an HTTP API. Future sync or remote services may be explored only after explicit
scope, threat modeling, architecture decisions, and security requirements.

## Decision

Commandary is local-first by default. User command-library data is owned
locally by the user, and the product foundation does not assume SaaS accounts,
backend services, cloud sync, team collaboration, or remote services.

Storage behavior must remain user-owned and documented once selected, including
storage location, access expectations, backup and migration guidance, and
sensitivity handling. This ADR does not select an exact storage library, storage
format, database, runtime, package manager, or desktop framework.

Import and export must be explicit, validated, and portable. Exports should
preserve safety metadata and sensitivity markers where applicable, and imports
must treat external command libraries as untrusted until validated and reviewed.

Optional future sync must preserve the local-first default. Synced folders,
shared drives, Git repositories, remote APIs, or cloud accounts must not be
treated as private or safe by default.

## Consequences

- Users retain default control over where command-library data lives.
- The product can work without network availability, accounts, or remote
  services.
- Storage, backup, migration, import, and export need clear user-facing rules.
- Privacy improves by default, but local files can still expose sensitive data
  if users store secrets or place libraries in shared or synced locations.
- Built-in collaboration, account-backed sync, remote backup, and multi-device
  conflict handling are deferred capabilities, not foundation assumptions.
- Future sync or remote services will require separate scope, threat modeling,
  security requirements, and architecture decisions.

## Alternatives Considered

- SaaS-first: rejected because it would make accounts, backend services, and
  remote ownership foundational before Commandary has accepted evidence for
  those surfaces.
- Cloud-sync-first: rejected because it would make sync semantics, conflict
  handling, remote privacy, and service security early architecture constraints.
- Local-first default with optional future sync: accepted because it matches the
  product identity, protects user ownership, and leaves room for explicitly
  scoped future sync.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
