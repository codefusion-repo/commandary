# Commandary Roadmap Analysis

This document is historical roadmap analysis only. It is not the live roadmap,
does not define the current development order, does not record implementation
progress, and does not authorize work.

## 1. Canonical roadmap

The canonical operational roadmap for Commandary is the GitHub roadmap issue
`codefusion-repo/commandary#151`, maintained under the project-os-v2-min
operating model and updated by superseding. Development order, phases, exit
criteria, and kill criteria live there and are read live from GitHub at task
time.

The cycle maps and issue plans that earlier versions of this document carried
as development order have been removed. They informed the original umbrella
roadmap issue and remain available in git history, but they are not
operational ordering truth.

What remains below is the durable analysis basis: the source-document mapping,
the product completion definition, the roadmap principles, and the
decision/ADR maps, kept as historical analysis context for the canonical
roadmap.

## 2. Executive summary

This analysis defined a source-backed development basis for Commandary before
implementation issues were expanded. Its purpose is to prevent hallucinated
implementation by requiring future issues to cite fixed documentation, ADRs,
security requirements, architecture constraints, or explicit PM decisions.

The analysis keeps the first implementation sequence CLI-first without
narrowing Commandary into a CLI-only product. Commandary remains a long-term
local-first command library with a future visual desktop/interface as a
first-class product direction. CLI and future desktop/interface work should
consume shared core/domain logic for validation, variables, safety,
import/export, storage, and execution decisions.

This analysis is planning context. It is not write authorization, progress
tracking, release readiness, issue state, PR state, branch state, or
validation evidence.

## 3. Source documents reviewed

The roadmap analysis is based on these fixed documents:

| Source document | Contribution to roadmap analysis |
| --- | --- |
| `docs/research/fixed-documentation-foundations.md` | Establishes the documentation foundation, comparable tool findings, selected standards, ADR candidates, security documentation direction, no API placeholder guidance, and first-milestone quality expectations. |
| `docs/architecture/arc42/index.md` | Defines product goals, constraints, local-first direction, CLI-first sequencing, future desktop/interface direction, shared core/domain expectations, quality goals, risks, and glossary terms. |
| `docs/architecture/c4/system-context.md` | Defines Commandary as one product system with CLI first, future desktop/interface as first-class future-facing surface, and local integrations such as filesystem, clipboard, terminal/shell, and workspaces. |
| `docs/architecture/c4/container.md` | Defines expected high-level containers and boundaries: CLI, future desktop/interface, shared core/domain layer, local storage, command execution adapter, import/export adapter, and deferred sync/API boundary. |
| `docs/adr/README.md` | Defines when ADRs should and should not be created, accepted statuses, live traceability boundaries, and future ADR candidates. |
| `docs/adr/0000-template.md` | Provides the compact ADR structure and confirms ADRs are not issue logs, validation logs, roadmap progress, or approval history. |
| `docs/security/technical-security-requirements.md` | Defines ASVS-derived security requirements for command execution, validation, import handling, secrets, sensitive data, local storage, logging, and future API/security surfaces. |
| `docs/security/command-execution-safety.md` | Defines shared core responsibility for validation, variable resolution, sensitive handling, risky command detection, safety classification, import safety, redaction, and no hidden mutation. |
| `docs/operations/local-development.md` | Defines local development and operations expectations without selecting tooling, including one product codebase, reproducible setup, explicit dependencies, environment policy, validation expectations, storage/migration, import/export, and diagnostics. |
| `AGENTS.md` | Repository terminal-agent adapter; resolves operating behavior from the project-os-v2-min kernel and defines repository identity and project-specific notes. |
| `CLAUDE.md` | Claude-specific adapter; points back to `AGENTS.md` and the project-os-v2-min kernel for terminal-agent behavior. |

Live issue, PR, branch, and validation state are not source documents for this
roadmap analysis and must not be stored as durable truth.

## 4. Product completion definition

Completing Commandary as requested by the fixed documentation means delivering
a local-first command library that lets users save, organize, find, copy, and
run reusable project commands by workspace, tags, and environment while
preserving safety, portability, and future interface quality.

At a high level, completion requires:

- A local-first command library owned by the user.
- A CLI foundation as the first implementation path.
- A future visual desktop/interface path represented as a first-class product
  direction.
- Shared core/domain logic consumed by CLI and future desktop/interface
  adapters.
- Command CRUD for reusable shell commands or command templates.
- Workspaces, tags, and environment metadata for organization and context.
- Variables, variable defaults, sensitive prompted values, and redaction rules.
- Clear copy vs run separation.
- Command execution safety based on preview, context display, risk
  classification, confirmation, and no hidden mutation.
- Local storage with explicit ownership, portability, import/export behavior,
  and migration expectations.
- Import/export contracts that validate untrusted input and preserve safety and
  sensitivity metadata.
- Documentation, security, and operations baselines that remain source-backed
  and avoid live traceability.

Completion does not require backend, remote sync, HTTP API, plugin system,
marketplace, team collaboration, AI command generation, or `docs/api/` unless
those surfaces are explicitly scoped later.

## 5. Roadmap principles

- Every future issue must cite fixed docs, ADRs, security requirements,
  architecture constraints, or explicit PM decisions.
- Roadmap order is planning guidance, not write authorization.
- No issue may introduce hidden scope expansion.
- Backend, sync, API, plugin, AI, marketplace, authentication, team, or cloud
  features are out of scope unless explicitly authorized.
- CLI-first is implementation sequencing only and must not be interpreted as
  CLI-only product architecture.
- The future desktop/interface must remain a first-class product direction.
- The future desktop/interface must consume shared core/domain behavior.
- UI adapters must not duplicate validation, safety classification, variable
  resolution, import/export, storage, or execution rules.
- Security-sensitive behavior should live in shared core/domain logic where
  practical.
- Durable docs must not store live issue state, PR state, branch state,
  validation output, review verdicts, closure state, roadmap progress, release
  readiness, or implementation evidence.
- `docs/api/` and OpenAPI contracts must not be created until an HTTP API or
  equivalent API surface is explicitly introduced.
- ADRs must record durable decisions, not implementation logs or roadmap state.

## 6. Decision map

This map records the analysis-time view of decision readiness. Accepted
decisions now live as ADRs under `docs/adr/`; deferred decisions are decided
through the canonical roadmap issue and its phase gates.

### A. Decisions stable enough to record at analysis time

| Decision | Source basis | Notes |
| --- | --- | --- |
| Commandary is local-first. | `AGENTS.md`, `docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`, `docs/operations/local-development.md` | Default product model does not assume SaaS, accounts, backend, or remote sync. |
| CLI-first is sequencing, not CLI-only architecture. | `AGENTS.md`, `docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`, `docs/operations/local-development.md` | Future desktop/interface remains first-class. |
| Shared core/domain should own product rules. | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md` | CLI and future desktop/interface adapters consume shared validation, safety, variables, storage, and import/export rules. |
| Command execution safety is a product-level architecture constraint. | `docs/security/command-execution-safety.md`, `docs/security/technical-security-requirements.md`, `docs/architecture/arc42/index.md` | Copy/run separation, preview, context display, confirmation, redaction, and no hidden mutation are required. |
| No OpenAPI or `docs/api/` until an API exists or is explicitly authorized. | `docs/research/fixed-documentation-foundations.md`, `docs/architecture/arc42/index.md`, `docs/security/technical-security-requirements.md` | Avoid speculative API placeholders. |
| Fixed documentation families have distinct boundaries. | `docs/research/fixed-documentation-foundations.md`, `docs/adr/README.md`, `AGENTS.md`, `docs/operations/local-development.md` | Durable docs must avoid live traceability and progress tracking. |
| ADRs are decision records, not implementation logs. | `docs/adr/README.md`, `docs/adr/0000-template.md`, `docs/research/fixed-documentation-foundations.md` | ADRs should be source-backed and durable. |

### B. Decisions not ready at analysis time

| Deferred decision | Evidence needed before deciding |
| --- | --- |
| Exact programming language and runtime | Product specification, CLI needs, cross-platform requirements, shared core reuse needs, future desktop compatibility, available maintainability/test tooling. |
| Exact package manager and tooling | Selected language/runtime, reproducible setup requirements, validation command expectations, packaging path. |
| Exact repository/module layout | Stack decision, shared core/domain boundary, CLI adapter needs, future desktop/interface constraints. |
| Exact storage format or storage library | Storage requirements, portability needs, migration strategy, sensitivity handling, backup/export relationship, performance needs. |
| Local encryption or OS keychain integration | Threat model, sensitive value policy, user data classification, OS support expectations, explicit PM scope. |
| Desktop framework | Desktop product requirements, target platforms, shared core integration model, security implications, packaging constraints. |
| Exact shell execution adapter | Safety engine contract, structured process invocation needs, shell compatibility, preview/execution payload identity requirements. |
| Import/export file format | Domain model, validation requirements, portability goals, migration/versioning approach, sensitivity metadata needs. |
| Sync architecture | Explicit PM-approved sync scope, threat model, conflict model, account/backend decisions, local-first impact. |
| Plugin system | Explicit product need, threat model, extension boundary, contract format, permission model. |
| Backend/API design | Explicit API or service scope, product use cases, security requirements, versioning, authentication/authorization if needed. |
| OpenAPI ownership | Existence or authorization of an HTTP API, source contract location, validation tooling, security schemes. |
| Release process and distribution strategy | Implementation stack, package targets, supported platforms, PM authorization for releases/tags/settings. |

## 7. ADR candidate map

This map records the analysis-time ADR candidates. The current ADR set under
`docs/adr/` is the authority on which decisions have actually been recorded.

| Proposed ADR title | Why it matters | Source docs | Recommended timing | Evidence still missing |
| --- | --- | --- | --- | --- |
| Adopt local-first product and data ownership | Anchors product scope and prevents accidental SaaS/backend assumptions. | `AGENTS.md`, `docs/architecture/arc42/index.md`, `docs/operations/local-development.md`, `docs/research/fixed-documentation-foundations.md` | Before first implementation. | None if PM accepts the fixed-doc decision as durable. |
| Use shared core/domain logic for CLI and future desktop/interface | Prevents duplicated validation, safety, variable, storage, and import/export behavior. | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md` | Before shared core/domain implementation. | None if PM accepts this as durable architecture. |
| Treat command execution safety as a product-level architecture constraint | Ensures run flows are explicit, previewed, redacted, and consistent across adapters. | `docs/security/command-execution-safety.md`, `docs/security/technical-security-requirements.md`, `docs/architecture/arc42/index.md` | Before run-flow or CLI execution implementation. | Detailed execution adapter choice can remain deferred. |
| Do not create OpenAPI contracts until an HTTP API exists | Prevents false API documentation and speculative `docs/api/` state. | `docs/research/fixed-documentation-foundations.md`, `docs/architecture/arc42/index.md`, `docs/security/technical-security-requirements.md` | Before any API-doc or integration issue. | None unless PM explicitly authorizes an API surface. |
| Define fixed documentation family boundaries | Keeps architecture, ADR, security, operations, API, roadmap, and agent docs from storing live traceability. | `docs/research/fixed-documentation-foundations.md`, `docs/adr/README.md`, `AGENTS.md`, `docs/operations/local-development.md` | Before durable docs expand further. | None if PM accepts the current documentation boundary. |
| Select implementation language and package manager | Impacts maintainability, testing, packaging, desktop reuse, and dependency management. | `docs/operations/local-development.md`, `docs/architecture/c4/container.md`, `docs/adr/README.md` | Before bootstrap implementation structure. | Stack comparison and PM acceptance. |
| Select local storage format and migration strategy | Affects user data ownership, portability, sensitive data handling, import/export, and migrations. | `docs/security/technical-security-requirements.md`, `docs/operations/local-development.md`, `docs/architecture/c4/container.md` | Before storage adapter implementation. | Storage requirements and alternatives. |
| Select desktop/interface framework | Affects future visual interface quality, packaging, OS integrations, and shared core reuse. | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md` | Before detailed desktop/interface issues. | Desktop requirements, target platforms, packaging constraints. |
| Define optional sync/API/plugin boundary | Prevents hidden expansion into networked or extensibility surfaces. | `docs/research/fixed-documentation-foundations.md`, `docs/architecture/arc42/index.md`, `docs/security/technical-security-requirements.md` | Only if sync/API/plugin exploration is authorized. | Explicit PM-approved product need, threat model, and scope. |

## 8. Issue creation rules

- No issue may be created without fixed docs, ADRs, security requirements,
  architecture constraints, or explicit PM decisions as source basis.
- No issue may silently expand scope beyond its source basis.
- No issue may introduce backend, sync, API, plugin, AI, marketplace,
  authentication, team collaboration, cloud services, labels, milestones,
  settings, tags, releases, or automation unless explicitly authorized.
- No `docs/api/` or OpenAPI contract may be created until an API surface exists
  or is explicitly authorized.
- No implementation may begin before dependency issues are complete or
  explicitly waived.
- No closure, merge, label, milestone, settings, release, tag, or external
  mutation may happen without separate exact authorization.
- No durable doc may store live issue state, PR state, branch state,
  validation output, review verdict, closure state, roadmap progress, release
  readiness, or implementation evidence as durable truth.
- No issue may interpret CLI-first as CLI-only.
- No future desktop/interface issue may bypass shared core/domain validation or
  safety decisions.
- No UI adapter issue may reimplement validation, safety, variable resolution,
  import/export, storage, or execution rules instead of consuming shared
  core/domain behavior.
- No issue may claim implementation progress or validation results before
  evidence exists.

## 9. Risks and trade-offs

- Overplanning before implementation evidence can create false precision.
- Underplanning can let agents invent scope, files, packages, APIs, or feature
  boundaries.
- CLI-first can be misread as CLI-only if future desktop/interface remains
  hidden from planning.
- Desktop/interface work can be delayed too long or built without shared core
  reuse.
- Command execution safety can be treated as CLI-only instead of product-level
  architecture.
- UI adapters can fork validation or safety logic if shared core/domain
  contracts are weak.
- Docs can become stale if implementation evidence is not reflected later.
- A roadmap can become a progress tracker if it stores issue/PR/branch or
  validation state.
- ADRs created too early can lock in weak decisions; ADRs created too late can
  leave implementation issues without durable guidance.
- Storage and import/export decisions can expose sensitive data if local-first
  portability is not paired with classification, redaction, and user warnings.
- Optional sync/API/plugin exploration can distort the local-first product if
  introduced without explicit authorization and threat modeling.
