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

## Future ADR Candidates

Potential future ADRs, if and when the decisions are made:

- Local-first product and data ownership.
- Shared core/domain logic for CLI and future desktop/interface.
- Command execution safety as a product-level architecture constraint.
- No OpenAPI contract until an HTTP API exists.
- Fixed documentation family boundaries.

Do not create additional ADRs until a concrete decision needs durable capture.
