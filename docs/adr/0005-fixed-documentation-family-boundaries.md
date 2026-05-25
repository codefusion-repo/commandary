# ADR 0005: Fixed Documentation Family Boundaries

## Status

Accepted

## Context

Commandary uses multiple durable documentation families: product entry points,
agent adapters, research, architecture narrative, architecture diagrams, ADRs,
security requirements, operations guidance, and roadmap analysis. Without clear
ownership boundaries, these documents can duplicate each other, contradict each
other, or accidentally store live issue, PR, branch, validation, roadmap
progress, release, or approval state as durable truth.

The source basis is `AGENTS.md`, `CLAUDE.md`, `README.md`,
`docs/research/fixed-documentation-foundations.md`,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`, `docs/adr/README.md`,
`docs/adr/0000-template.md`, `docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`, `docs/roadmap/roadmap-analysis.md`, and
the umbrella roadmap issue as planning context.

## Decision

Commandary fixed docs have distinct ownership boundaries:

- `README.md` is the product entry point and stable user-facing summary. It
  does not own architecture decision history, execution boundaries, or live
  state.
- `AGENTS.md` is the repository-wide terminal-agent adapter, branch preflight,
  write boundary, reporting boundary, and security bootloader. It stays compact
  and does not duplicate durable product or architecture docs. It preserves
  browser chat and PM Central browser chat as draft-only/no-write surfaces.
- `CLAUDE.md` is the Claude-specific adapter. It points Claude back to
  `AGENTS.md` for repository-wide terminal-agent behavior and does not grant
  write permission.
- `docs/research/` contains source-backed research and evaluation. It is not
  final source of truth after durable docs or accepted ADRs exist.
- `docs/architecture/arc42/` contains architecture narrative: goals,
  constraints, context, strategy, crosscutting concepts, quality requirements,
  risks, and glossary. It does not own roadmap progress, validation evidence,
  or issue progress.
- `docs/architecture/c4/` contains C4 architecture diagrams and diagram source.
  It does not own implementation logs or detailed module contracts unless a
  component view is explicitly introduced later.
- `docs/adr/` contains durable decision records. It does not own
  implementation logs, branch state, PR state, validation output, roadmap
  progress, release readiness, or approval history.
- `docs/security/` contains security requirements and command-execution safety
  guidance. It does not own vulnerability tickets, incident reports, secrets,
  or live audit status.
- `docs/operations/` contains repeatable local procedures and operational
  expectations once real tooling or procedures exist. It does not store
  one-time validation output.
- `docs/roadmap/` contains roadmap analysis only. The umbrella roadmap issue is
  the development-order reference. Neither location authorizes work or stores
  live progress as durable truth.

Durable documentation must not store live issue state, PR state, branch state,
validation output as durable truth, review verdicts, closure state, roadmap
execution state, release readiness, implementation progress, PM approval
history, secrets, credentials, tokens, private keys, or sensitive operational
data.

## Consequences

- Future documentation changes have clearer destinations and review criteria.
- ADRs remain durable decisions instead of implementation journals.
- Architecture docs can describe stable constraints without becoming roadmap
  or progress trackers.
- Operations docs can later include real commands without inventing tooling.
- Future issues should cite the correct document family or accepted ADR instead
  of expanding scope from ambiguous documentation.
- Maintaining boundaries adds editorial overhead, but reduces conflicting
  sources of truth and hidden scope expansion.

## Alternatives Considered

- Single broad documentation area: rejected because it would blur research,
  architecture, decisions, security, operations, and roadmap responsibilities.
- Store issue and validation history in durable docs: rejected because durable
  docs must not become live traceability or progress records.
- Fixed documentation family boundaries: accepted because they keep each
  document family small, reviewable, source-backed, and durable.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
