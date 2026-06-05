# Architecture Decision Records

Commandary uses Architecture Decision Records (ADRs) to capture durable
architecture and product decisions. ADRs should be compact, source-backed, and
useful after the issue or PR that introduced the decision is no longer active.

ADR practice is based on the general ADR guidance at
[adr.github.io](https://adr.github.io/) and Michael Nygard's
[Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

## Numbering

- Use four-digit sequential numbers: `0001-title.md`, `0002-title.md`, and so
  on.
- `0000-template.md` is a template and is not a decision.
- Do not renumber existing ADRs.

## Statuses

Allowed statuses:

- Proposed: under discussion and not yet binding.
- Accepted: current durable decision.
- Superseded: replaced by a later ADR.
- Deprecated: no longer recommended, but not replaced by a single later ADR.

## When to Create an ADR

Create an ADR for decisions that materially affect:

- Product boundaries.
- Architecture structure.
- Local-first data ownership.
- Command execution safety.
- Security posture.
- Public or internal contracts.
- Storage and import/export semantics.
- UI adapter responsibilities between CLI and future desktop/interface.
- Documentation family boundaries.
- Significant dependencies or technology choices after they are actually
  selected.

## When Not to Create an ADR

Do not create ADRs for:

- Implementation progress.
- Issue status.
- PR status.
- Branch state.
- Validation output.
- Roadmap progress.
- Release readiness.
- PM approval history.
- One-off tactical choices that do not change durable architecture.
- Speculative technology choices before constraints and requirements exist.

## Superseding ADRs

To supersede an ADR:

- Create a new ADR with the new decision and rationale.
- Mark the old ADR as Superseded.
- Add cross-links in both ADRs.
- Preserve the old ADR as historical context.

Do not rewrite accepted history to make old decisions look current.

## Live Traceability Boundary

ADRs must not store live traceability. They may reference stable source
documents, standards, and durable product constraints, but they must not store
issue state, PR state, branch state, validation logs, roadmap execution state,
release readiness, or approval history.

## Proposed ADR Index

| ADR | Status | Decision area |
| --- | --- | --- |
| [0018](0018-dynamic-selection-adapter-boundary.md) | Proposed | Dynamic selection adapter boundary. |

## Accepted ADR Index

| ADR | Status | Decision area |
| --- | --- | --- |
| [0001](0001-local-first-product-and-data-ownership.md) | Accepted | Local-first product and data ownership. |
| [0002](0002-shared-core-domain-boundary.md) | Accepted | Shared core/domain boundary for CLI and future desktop/interface adapters. |
| [0003](0003-command-execution-safety-architecture-constraint.md) | Accepted | Command execution safety as a product-level architecture constraint. |
| [0004](0004-no-openapi-until-http-api-exists.md) | Accepted | No OpenAPI or `docs/api/` until an HTTP API or equivalent API surface exists. |
| [0005](0005-fixed-documentation-family-boundaries.md) | Accepted | Fixed documentation family boundaries and live traceability exclusions. |
| [0006](0006-implementation-language-and-runtime.md) | Accepted | TypeScript on Node.js LTS for the implementation foundation. |
| [0007](0007-package-manager-and-workspace-strategy.md) | Accepted | pnpm workspace strategy. |
| [0008](0008-repository-structure-for-shared-core-cli-and-future-interface.md) | Accepted | Repository structure for shared core, CLI, and future interface. |
| [0009](0009-local-storage-abstraction-and-migration-approach.md) | Accepted | Shared local storage contracts and migration approach. |
| [0010](0010-node-json-file-storage-adapter.md) | Accepted | Node JSON file storage adapter in `packages/storage-node`. |
| [0011](0011-commandary-import-export-contract.md) | Accepted | Commandary import/export bundle contract and planning boundary. |
| [0012](0012-assisted-command-ux-and-no-flags-cli.md) | Accepted | Assisted command UX and no-flags-first CLI direction. |
| [0013](0013-encrypted-secrets-vault-and-sensitive-defaults.md) | Accepted | Encrypted secrets vault model and sensitive defaults through secret references. |
| [0014](0014-command-packs-model.md) | Accepted | Command packs as reviewable template packs. |
| [0015](0015-cli-command-naming-and-executable-strategy.md) | Accepted | CLI command naming and executable strategy. |
| [0016](0016-command-packs-contract.md) | Accepted | Command packs data-artifact contract. |
| [0017](0017-cli-metadata-ux.md) | Accepted | CLI workspace, tag, and environment metadata UX. |

## Future ADR Candidates

Potential future ADRs, if and when the decisions are made:

- Shell execution adapter and process invocation strategy.
- Default storage location, storage UX, backup, recovery, full-library
  encryption, vault encryption implementation, or keychain strategy.
- Command pack validation implementation, built-in pack ownership, or adapter
  UX if architecture-significant.
- Advanced CLI automation mode if product workflows later need flag-based
  non-interactive behavior.
- Desktop/interface framework, package boundary, and OS integration strategy.
- Package distribution and release process.
- Sync, API, backend, plugin, or OpenAPI ownership only if those surfaces are
  explicitly introduced.

Do not create additional ADRs until a concrete decision needs durable capture.
