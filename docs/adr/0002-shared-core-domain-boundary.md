# ADR 0002: Shared Core/Domain Boundary

## Status

Accepted

## Context

Commandary is CLI-first as implementation sequencing, but it is not a CLI-only
product. A future visual desktop/interface is a first-class product direction.
Both CLI and future visual adapters need consistent product semantics for
commands, workspaces, tags, variables, storage, import/export, copy behavior,
run behavior, safety classification, and redaction.

The source basis is `AGENTS.md`, `docs/architecture/arc42/index.md`,
`docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`, `docs/roadmap/roadmap-analysis.md`,
and the umbrella roadmap issue as planning context.

Security-sensitive and product-defining rules are not presentation details.
If each adapter implements its own validation or safety behavior, CLI and
future visual flows can diverge and weaken safety, portability, and user trust.

## Decision

Commandary must have shared core/domain logic for product semantics consumed by
the CLI and by future visual desktop/interface adapters.

Shared core/domain logic should own validation, variable resolution, safety
classification, import/export rules, storage rules, redaction decisions,
sensitivity metadata handling, and copy/run semantics where practical.

UI adapters should own interaction, presentation, local I/O integration, and
adapter-specific ergonomics. They must consume shared core/domain decisions
instead of duplicating validation, safety classification, variable resolution,
import/export behavior, storage rules, redaction decisions, or copy/run
semantics.

This ADR does not select a package manager, programming language, runtime,
repository layout, desktop framework, storage library, or implementation
module names.

## Consequences

- CLI and future visual desktop/interface flows can present different UIs while
  preserving the same product behavior.
- Validation, risky-command classification, redaction, import/export, and
  storage semantics become easier to test outside UI adapters.
- Repository structure and implementation planning must reserve an explicit
  shared core/domain boundary before adapters grow substantial behavior.
- Future desktop/interface work must integrate with the shared boundary instead
  of copying CLI logic.
- The boundary adds up-front design pressure, but reduces future divergence and
  security drift.
- Exact module layout and technology choices remain deferred until their own
  accepted decision or implementation scope.

## Alternatives Considered

- CLI-only logic: rejected because it would make CLI sequencing look like a
  product boundary and would make future visual integration harder.
- Duplicated desktop logic: rejected because duplicated validation and safety
  behavior would create inconsistent product semantics and security outcomes.
- Shared core/domain boundary: accepted because it centralizes product rules
  while allowing multiple adapters over time.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
