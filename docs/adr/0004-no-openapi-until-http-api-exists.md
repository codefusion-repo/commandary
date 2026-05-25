# ADR 0004: No OpenAPI Until an HTTP API Exists

## Status

Accepted

## Context

OpenAPI is useful for real HTTP APIs and equivalent machine-readable HTTP
contracts. Commandary currently has no accepted HTTP API, local daemon API,
plugin API over HTTP, sync API, backend API, or external integration API.

The source basis is `docs/research/fixed-documentation-foundations.md`,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`,
`docs/security/technical-security-requirements.md`,
`docs/operations/local-development.md`, `docs/roadmap/roadmap-analysis.md`,
and the umbrella roadmap issue as planning context.

Creating API placeholders before an API exists would produce false durable
documentation and could imply backend, sync, plugin, or service scope that has
not been authorized.

## Decision

Commandary must not create `docs/api/` or OpenAPI contracts until an HTTP API
or equivalent API surface exists or is explicitly authorized.

API absence should be documented as an architecture constraint and roadmap
boundary, not as an empty API documentation family. Future API documentation is
gated by explicit scope and source evidence for one of these surfaces:

- Local HTTP API or local daemon API.
- Plugin API exposed over HTTP.
- Sync API.
- Backend API.
- Documented HTTP integration API for external clients.

If a non-HTTP plugin or extension contract is introduced later, it should use a
contract format appropriate to that mechanism rather than stretching OpenAPI
beyond HTTP semantics.

## Consequences

- The repository avoids speculative API contracts and stale placeholders.
- Roadmap and architecture docs can state API absence without creating
  `docs/api/`.
- Future API work must first establish ownership, purpose, threat model,
  versioning, security model, schemas, examples, and validation expectations.
- API, sync, plugin, and backend design remain deferred until explicitly
  scoped.
- Future documentation updates may add `docs/api/` and OpenAPI files only when
  an authorized API surface exists.

## Alternatives Considered

- Speculative API placeholder docs: rejected because placeholders can become
  stale source-of-truth claims without an actual API.
- OpenAPI-first: rejected because Commandary has no accepted HTTP API surface
  to describe.
- Defer OpenAPI until an API exists: accepted because it keeps documentation
  true to product scope and avoids hidden API, backend, sync, or plugin
  expansion.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
