# Commandary Roadmap Analysis

This document is roadmap analysis only. It is not the live roadmap, does not
record implementation progress, and does not authorize work.

## 1. Executive summary

This analysis defines a source-backed development order for Commandary before
implementation issues are expanded. Its purpose is to prevent hallucinated
implementation by requiring future issues to cite fixed documentation, ADRs,
security requirements, architecture constraints, or explicit PM decisions.

The analysis keeps the first implementation sequence CLI-first without
narrowing Commandary into a CLI-only product. Commandary remains a long-term
local-first command library with a future visual desktop/interface as a
first-class product direction. CLI and future desktop/interface work should
consume shared core/domain logic for validation, variables, safety,
import/export, storage, and execution decisions.

The roadmap order below is planning guidance. It is not write authorization,
progress tracking, release readiness, issue state, PR state, branch state, or
validation evidence.

## 2. Source documents reviewed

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
| `AGENTS.md` | Defines terminal-agent execution boundaries, branch preflight, write authorization gates, reporting expectations, durable documentation boundaries, and no-write browser chat constraints. |
| `CLAUDE.md` | Mirrors repository execution boundaries for Claude-specific use and points back to `AGENTS.md` for terminal-agent behavior. |

Live issue, PR, branch, and validation state are not source documents for this
roadmap analysis and must not be stored as durable truth.

## 3. Product completion definition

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

## 4. Roadmap principles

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

## 5. Development cycles / milestones

### Cycle 0 - Governance and fixed documentation

Cycle 0 is established source context only. It is not a progress tracker.

Cycle 0 covers the governance and fixed documentation basis that future roadmap
issues must use:

- License and repository identity.
- `AGENTS.md` and `CLAUDE.md` execution boundaries.
- Fixed documentation research.
- Initial architecture, C4, ADR, security, and operations documentation
  structure.

Cycle 0 must not be expanded into live issue, PR, branch, validation, review,
or release state.

### Cycle 1 - Product foundation and CLI-first implementation

Cycle 1 should turn fixed documentation into the first implementation-ready
product foundation. It should remain CLI-first as delivery sequencing while
preserving shared core/domain ownership for the future desktop/interface.

Cycle 1 should include:

- Durable ADRs for accepted, source-supported product and architecture
  decisions.
- A product specification derived from fixed docs.
- Repository implementation structure and tooling bootstrap after language and
  package manager decisions are accepted.
- Shared core/domain model.
- Command validation model.
- Command execution safety engine.
- Variable resolution and sensitive prompted values.
- Local storage abstraction and migration approach.
- Local storage adapter after storage decisions are accepted.
- Import/export contract.
- Import/export implementation.
- CLI foundation.
- First manual validation plan.
- Documentation updates tied to implementation evidence.

Cycle 1 should not create desktop implementation, sync, API, OpenAPI,
backend, plugin, marketplace, team, AI, package distribution, release process,
or live roadmap progress tracking unless separately scoped.

### Cycle 2 - Visual desktop/interface foundation

Cycle 2 should introduce the first visual desktop/interface foundation after
the shared core/domain, CLI evidence, validation model, safety engine,
storage, and import/export behavior are stable enough to consume.

Likely capabilities:

- Visual command CRUD.
- Workspace, tag, and environment filtering.
- Copy vs run UI separation.
- Safety warning and confirmation UI.
- Variable prompt and sensitive value redaction UI.
- Import/export UI only through shared core/domain contracts.
- Desktop consumption of shared validation, safety, variable, storage, and
  import/export behavior.

Cycle 2 must not duplicate validation or safety logic in UI adapters and must
not introduce backend, sync, API, plugin, AI, marketplace, or team features
without explicit authorization.

### Cycle 3 - Packaging, distribution, and local operations

Cycle 3 should harden local operation after implementation surfaces exist.

Likely capabilities:

- CLI package distribution.
- Desktop packaging if the desktop/interface has been introduced.
- Local data migration operations.
- Storage backup and recovery guidance.
- Documentation validation or tooling if documentation volume justifies it.
- Release process only when explicitly authorized.

Cycle 3 must depend on implementation evidence and selected tooling. It must
not create release readiness, tags, releases, settings changes, CI/tooling, or
automation without separate authorization.

### Cycle 4 - Advanced command library capabilities

Cycle 4 should improve command library depth after the foundation is validated.

Likely capabilities:

- Richer organization and metadata.
- Command history only if approved.
- Search improvements.
- Shell profiles only if approved.
- Import/export evolution.
- UX refinements across CLI and future desktop/interface.

Cycle 4 must continue to preserve shared core/domain ownership and must not
expand into sync, API, plugin, marketplace, AI, or team collaboration without
explicit scope.

### Cycle 5 - Optional sync/API/plugin exploration

Cycle 5 is future-facing and gated. It does not imply approval.

Possible explorations:

- Optional sync exploration.
- API design only if explicitly authorized.
- OpenAPI only when an HTTP API exists or an HTTP API design is explicitly
  authorized.
- Plugin architecture only if justified and scoped.
- Collaboration only if explicitly scoped.
- Backend or cloud services only if explicitly scoped.

Cycle 5 requires threat modeling, architecture decisions, API/security
requirements, and PM authorization before any implementation issues are
created.

## 6. Detailed Cycle 1 issue plan

The proposed Cycle 1 issues below are ordered to reduce false precision and
prevent implementation issues from inventing missing decisions. PM Central can
later create individual issues from these proposals, but each issue still needs
scoped authorization at creation time.

### 1. Create durable ADRs for accepted product and architecture decisions

| Field | Details |
| --- | --- |
| Title | Create durable ADRs for accepted Commandary product and architecture decisions |
| Objective | Record source-supported decisions that are stable enough to guide implementation without storing issue or progress state. |
| Source documents | `docs/research/fixed-documentation-foundations.md`, `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/adr/README.md`, `docs/adr/0000-template.md`, `docs/security/command-execution-safety.md`, `AGENTS.md` |
| Scope | Create ADRs only for accepted decisions such as local-first product/data ownership, shared core/domain boundary, command execution safety as product-level architecture, no OpenAPI until an API exists, and fixed documentation family boundaries. |
| Out of scope | Implementation code, package/tooling selection, storage library selection, desktop framework selection, sync/API/plugin design, roadmap progress, validation logs, issue/PR/branch state. |
| Expected files or areas | `docs/adr/` only, using the existing template and README rules. |
| Acceptance criteria | ADRs are compact, source-backed, have valid statuses, include context/decision/consequences/alternatives, and avoid live traceability. |
| Validation expectations | Manual review of ADR numbering, status, source basis, live traceability boundary, and no unrelated files. |
| Dependencies | Cycle 0 fixed docs. |
| Risks | Creating ADRs for decisions that are not actually accepted; using ADRs as roadmap or issue history. |
| Docs impacted | `docs/adr/`; architecture docs may link later only if separately scoped. |

### 2. Define Commandary product specification from fixed docs

| Field | Details |
| --- | --- |
| Title | Define Commandary product specification from fixed documentation |
| Objective | Convert fixed architecture, security, operations, and glossary content into an implementation-ready product specification. |
| Source documents | `docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/operations/local-development.md`, `docs/research/fixed-documentation-foundations.md` |
| Scope | Define product entities, user intents, command CRUD, workspace/tag/environment behavior, variables, sensitive prompted values, copy vs run flows, local storage expectations, import/export behavior, and non-goals. |
| Out of scope | Implementation code, package manifests, UI mockups, desktop implementation, API contracts, sync, plugin system, backend, AI command generation, marketplace, team collaboration. |
| Expected files or areas | Product specification document under an approved docs location; no `docs/api/` and no live roadmap file. |
| Acceptance criteria | Specification traces each capability to fixed docs or ADRs, defines CLI-first as sequencing, preserves future desktop/interface, and explicitly lists out-of-scope surfaces. |
| Validation expectations | Manual traceability review against fixed docs; check no implementation progress or issue state is stored. |
| Dependencies | ADR issue where accepted decisions are needed; Cycle 0 fixed docs. |
| Risks | Turning roadmap order into product commitments without source support; over-specifying framework or tooling choices. |
| Docs impacted | Product/spec docs location once authorized; architecture/security docs only if evidence requires updates. |

### 3. Decide implementation language, package manager, and repository structure

| Field | Details |
| --- | --- |
| Title | Decide implementation language, package manager, and repository structure |
| Objective | Select the initial implementation stack and repository layout before bootstrapping code. |
| Source documents | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/operations/local-development.md`, `docs/adr/README.md` |
| Scope | Evaluate language/runtime, package manager, test tooling, CLI packaging path, shared core/domain organization, and future desktop/interface compatibility. Record durable choices in ADRs when architecture-significant. |
| Out of scope | Building application features, selecting desktop framework unless required now, adding sync/API/plugin/backend surfaces, adding CI unless separately authorized. |
| Expected files or areas | ADRs and an approved implementation bootstrap plan; package files only in the subsequent bootstrap issue. |
| Acceptance criteria | Decision includes constraints, alternatives, consequences, validation strategy, and how CLI and future desktop/interface will share core/domain logic. |
| Validation expectations | Manual review of decision evidence; no code or tooling unless this issue is explicitly expanded. |
| Dependencies | Product specification; ADR rules. |
| Risks | Selecting tools before requirements are clear; selecting a CLI-only stack that blocks future interface work. |
| Docs impacted | `docs/adr/`; operations docs may be updated later after tooling exists. |

### 4. Bootstrap repository implementation structure

| Field | Details |
| --- | --- |
| Title | Bootstrap Commandary implementation structure |
| Objective | Create the minimal implementation workspace after stack decisions are accepted. |
| Source documents | `docs/architecture/c4/container.md`, `docs/operations/local-development.md`, `docs/architecture/arc42/index.md`, relevant accepted ADRs |
| Scope | Add package/tooling files, source/test directories, shared core/domain area, CLI adapter area, baseline formatting/test commands, and minimal project metadata according to accepted decisions. |
| Out of scope | Product feature implementation, desktop app, sync/API/plugin/backend, `docs/api/`, release automation, CI unless separately authorized. |
| Expected files or areas | Implementation directories and package/tooling files selected by ADRs; local development docs updated only with real commands. |
| Acceptance criteria | Repository has repeatable setup and validation commands, clear shared core/domain boundary, and no fake commands. |
| Validation expectations | Run newly defined bootstrap validation command(s); if tooling is absent or install fails, report exact blocker without inventing results. |
| Dependencies | Implementation stack decision; product specification. |
| Risks | Tooling churn; creating structure that duplicates future desktop behavior or hides core/domain ownership. |
| Docs impacted | `docs/operations/local-development.md` only with real commands and evidence, if separately scoped. |

### 5. Implement shared core/domain model

| Field | Details |
| --- | --- |
| Title | Implement shared core/domain model |
| Objective | Implement product entities and value objects that CLI and future desktop/interface adapters can share. |
| Source documents | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, product specification, relevant ADRs |
| Scope | Define command, command library, workspace, tag, variable, sensitive variable, environment source, import/export metadata, copy intent, run intent, and safety metadata in shared core/domain logic. |
| Out of scope | CLI UI, desktop UI, persistence adapter, shell execution, sync/API/plugin/backend, AI features. |
| Expected files or areas | Shared core/domain source and tests in the accepted implementation structure. |
| Acceptance criteria | Domain model supports command CRUD semantics, workspace/tag/environment metadata, variable metadata, copy/run intent separation, and future adapter reuse. |
| Validation expectations | Unit tests for entity construction, invariants, serialization-safe shapes where applicable, and no UI adapter dependency. |
| Dependencies | Bootstrap structure; product specification; accepted ADRs. |
| Risks | Overfitting to CLI prompts; under-modeling future desktop needs; leaking storage concerns into domain entities. |
| Docs impacted | Architecture docs only if implementation evidence changes the container or glossary model. |

### 6. Implement command validation model

| Field | Details |
| --- | --- |
| Title | Implement shared command validation model |
| Objective | Centralize validation for command definitions and metadata in shared core/domain logic. |
| Source documents | `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, product specification |
| Scope | Validate command names, command bodies, tags, workspace identifiers, paths, variable names/defaults, environment metadata, and import/export metadata using allow-list and structure-based validation where practical. |
| Out of scope | Shell sandboxing, full command safety classification, persistence adapter, UI-only validation, sync/API/plugin/backend. |
| Expected files or areas | Shared core/domain validation modules and tests. |
| Acceptance criteria | Validation is reusable by CLI and future desktop/interface; errors are structured enough for adapters to present; invalid imported or stored data can be rejected safely. |
| Validation expectations | Unit tests for valid and invalid commands, metadata, variables, workspaces, tags, paths, and error reporting. |
| Dependencies | Shared core/domain model. |
| Risks | UI-specific validation forks; validation that is too permissive for imports or too restrictive for real shell use. |
| Docs impacted | Security docs or product spec only if validation requirements change. |

### 7. Implement command execution safety engine

| Field | Details |
| --- | --- |
| Title | Implement shared command execution safety engine |
| Objective | Implement shared safety classification and execution-preparation behavior before any run flow executes commands. |
| Source documents | `docs/security/command-execution-safety.md`, `docs/security/technical-security-requirements.md`, `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, relevant ADRs |
| Scope | Risk signal classification, copy vs run decision model, preview payload creation, visible shell/cwd/workspace/environment context, confirmation requirements, production-context flags where declared or inferable, redaction decisions, and no-hidden-mutation payload identity. |
| Out of scope | Actual shell execution adapter, desktop UI, sandboxing, automatic execution, remote execution, sync/API/plugin/backend behavior. |
| Expected files or areas | Shared core/domain safety modules and tests. |
| Acceptance criteria | Safety decisions are reusable by CLI and future desktop/interface; risky constructs are classified; execution payload cannot change after approval without a new preview cycle. |
| Validation expectations | Unit tests for risk signals, sensitive value redaction, copy/run separation, confirmation requirements, and immutable preview/execute payload identity. |
| Dependencies | Shared core/domain model; validation model; variable model where needed. |
| Risks | Treating warnings as a complete security boundary; classifying too little or making workflows unusably noisy. |
| Docs impacted | Security docs only if implementation evidence changes safety requirements. |

### 8. Implement variable resolution and sensitive prompted values

| Field | Details |
| --- | --- |
| Title | Implement variable resolution and sensitive prompted values |
| Objective | Resolve command variables safely while preserving sensitive value handling and preview behavior. |
| Source documents | `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/architecture/arc42/index.md`, `docs/operations/local-development.md`, product specification |
| Scope | Variable names/defaults, runtime prompts, sensitive markers, redacted preview values, explicit materialization behavior, environment source visibility, unresolved variable errors, and integration with safety payload creation. |
| Out of scope | External secret manager integration unless explicitly scoped, OS keychain integration unless explicitly scoped, desktop UI, storing real secrets by default, sync/API/plugin/backend. |
| Expected files or areas | Shared core/domain variable resolution modules and tests; CLI prompt integration only after CLI issue depends on this. |
| Acceptance criteria | Sensitive prompted values are not logged or previewed raw by default; resolved command text is previewable; unsafe or unresolved values block run flows. |
| Validation expectations | Unit tests for plain variables, defaults, missing values, sensitive values, redaction, materialization, and injection-sensitive cases. |
| Dependencies | Shared core/domain model; validation model; safety engine integration. |
| Risks | Accidentally storing or logging secrets; hidden environment reads; injection through unreviewed substitution. |
| Docs impacted | Security docs and operations docs only if real behavior changes requirements. |

### 9. Define local storage abstraction and migration approach

| Field | Details |
| --- | --- |
| Title | Define local storage abstraction and migration approach |
| Objective | Specify local storage responsibilities before implementing a storage adapter. |
| Source documents | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/operations/local-development.md`, `docs/research/fixed-documentation-foundations.md`, relevant ADRs |
| Scope | Storage boundary, user-owned local data expectations, data classification, permissions expectations, backup/export relationship, migration versioning approach, invalid data recovery, and sensitivity metadata persistence. |
| Out of scope | Selecting a database/library unless the issue is explicitly expanded, implementing storage adapter, remote sync, shared folders as private assumptions, backend/API. |
| Expected files or areas | Product/spec docs, ADRs if architecture-significant, and storage interface definitions if implementation scope is authorized. |
| Acceptance criteria | Storage abstraction supports command library persistence without exposing UI adapters to storage internals; migration expectations are explicit and scoped to Commandary-owned data. |
| Validation expectations | Manual architecture review; tests only if interface code is included. |
| Dependencies | Product specification; domain model; stack decision. |
| Risks | Premature storage lock-in; weak migration planning; storing sensitive values without classification. |
| Docs impacted | Operations docs after storage location and migration commands are real. |

### 10. Implement local storage adapter

| Field | Details |
| --- | --- |
| Title | Implement local command library storage adapter |
| Objective | Persist and load user-owned local command library data through the approved storage abstraction. |
| Source documents | `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/operations/local-development.md`, storage abstraction/specification, relevant ADRs |
| Scope | Create/read/update/delete persistence for command library data, storage initialization, schema/version metadata, basic migration path, permission expectations where applicable, invalid data handling, and sensitivity marker preservation. |
| Out of scope | Remote sync, cloud backup, encryption or keychain integration unless explicitly scoped, desktop UI, API, plugin system. |
| Expected files or areas | Storage adapter source and tests in the accepted implementation structure; operations docs updated only with real storage location and commands if scoped. |
| Acceptance criteria | Storage adapter round-trips valid command library data, rejects invalid data safely, preserves sensitivity metadata, and exposes errors usable by CLI and future desktop/interface. |
| Validation expectations | Unit/integration tests for read/write, migration versioning, invalid/corrupt data, permissions behavior where testable, and no secret leakage in diagnostics. |
| Dependencies | Storage abstraction; validation model; domain model. |
| Risks | Data loss; difficult migrations; accidental secret exposure in local files or diagnostics. |
| Docs impacted | `docs/operations/local-development.md` when real storage behavior exists; security docs if requirements change. |

### 11. Define import/export contract

| Field | Details |
| --- | --- |
| Title | Define Commandary import/export contract |
| Objective | Specify portable command library exchange behavior before implementation. |
| Source documents | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/operations/local-development.md`, `docs/research/fixed-documentation-foundations.md` |
| Scope | Accepted file format(s), schema/versioning, permitted fields, size limits, path normalization, unknown field handling, safety/sensitivity metadata preservation, no-execution-on-import rule, and review flags for risky imported commands. |
| Out of scope | Sync protocol, remote import from unapproved services, plugin package format, OpenAPI, backend/API. |
| Expected files or areas | Product/spec docs, schema files if the selected implementation approach uses them, shared core/domain contract tests if implementation scope is included. |
| Acceptance criteria | Contract treats imports as untrusted, is versioned, preserves safety metadata and sensitive markers, and is reusable by CLI and future desktop/interface. |
| Validation expectations | Manual schema/contract review; parser tests if contract code or schemas are included. |
| Dependencies | Domain model; validation model; storage abstraction. |
| Risks | Import format that is too broad, unsafe deserialization, exports that expose sensitive data without warning. |
| Docs impacted | Operations docs after real import/export commands exist; security docs if requirements change. |

### 12. Implement import/export behavior

| Field | Details |
| --- | --- |
| Title | Implement Commandary import/export behavior |
| Objective | Implement validated import and export using the approved contract. |
| Source documents | `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/operations/local-development.md`, import/export contract |
| Scope | Parse permitted import formats safely, validate structure and metadata, normalize paths, reject or quarantine unsafe fields, preserve safety/sensitivity metadata, export command library data, and warn about sensitive export implications. |
| Out of scope | Sync, remote import sources, plugin marketplace, backend/API, automatic command execution during import. |
| Expected files or areas | Import/export adapter source and tests; CLI integration only after CLI foundation depends on this behavior. |
| Acceptance criteria | Import never executes commands, invalid imports fail safely, risky imported commands are marked for review, exports are contract-compliant, and sensitive metadata is preserved. |
| Validation expectations | Unit/integration tests for valid imports, invalid imports, unsafe fields, path normalization, risky command flags, export round-trips, and redaction behavior. |
| Dependencies | Import/export contract; validation model; domain model; storage adapter. |
| Risks | Unsafe parser modes; accidental trust of imported commands; export leaking sensitive material. |
| Docs impacted | Operations docs after real commands and procedures exist. |

### 13. Implement CLI foundation

| Field | Details |
| --- | --- |
| Title | Implement Commandary CLI foundation |
| Objective | Provide the first user-facing adapter for command CRUD, search/listing, copy, run preparation, variable prompts, import/export, and storage interaction. |
| Source documents | `docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/operations/local-development.md`, product specification, relevant ADRs |
| Scope | CLI command shape, command CRUD, workspace/tag/environment filters, copy command, run command with preview and confirmation, variable prompting, sensitive redaction, storage calls, import/export commands, diagnostics, help output, and validation errors. |
| Out of scope | Desktop UI, background daemon, API, sync, plugin system, marketplace, AI generation, release packaging unless separately scoped. |
| Expected files or areas | CLI adapter source, CLI tests, integration tests, and operations docs updated with real commands if scoped. |
| Acceptance criteria | CLI consumes shared core/domain validation, safety, variable, storage, and import/export behavior; copy and run are separate; run flow previews final command and context before execution; no hidden mutation occurs. |
| Validation expectations | CLI unit/integration tests, manual smoke tests for CRUD/copy/run/import/export, redaction checks, and invalid input checks. |
| Dependencies | Domain model; validation model; safety engine; variable resolution; storage adapter; import/export behavior. |
| Risks | CLI adapter reimplementing core rules; command execution convenience weakening safety; diagnostics leaking sensitive values. |
| Docs impacted | Operations docs with actual commands; architecture docs only if boundaries change. |

### 14. Define first manual validation plan

| Field | Details |
| --- | --- |
| Title | Define first manual validation plan for Commandary |
| Objective | Define repeatable manual validation scenarios for the first CLI milestone without storing one-time results in durable docs. |
| Source documents | `docs/operations/local-development.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/architecture/arc42/index.md`, `AGENTS.md` |
| Scope | Manual scenarios for command CRUD, workspace/tag/environment filtering, variable prompts, sensitive redaction, copy vs run separation, risky command warnings, import/export, invalid input, local storage recovery, and diagnostics. |
| Out of scope | CI/tooling unless authorized, release readiness, one-time validation output, live PR/branch status, performance benchmarking unless separately scoped. |
| Expected files or areas | Operations or validation docs location once authorized; no live output stored. |
| Acceptance criteria | Plan names scenarios, expected behavior, prerequisites, cleanup steps, and evidence format without recording actual run results as durable truth. |
| Validation expectations | Manual review that plan aligns with implemented CLI behavior and security docs; no fake commands. |
| Dependencies | CLI foundation and real validation commands, or a scoped docs-only plan using expected behavior before implementation. |
| Risks | Confusing validation plan with validation evidence; inventing commands before tooling exists. |
| Docs impacted | Operations docs or validation docs if authorized. |

### 15. Update docs from implementation evidence

| Field | Details |
| --- | --- |
| Title | Update fixed docs from implementation evidence |
| Objective | Keep durable docs aligned with real implementation after Cycle 1 behavior exists. |
| Source documents | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md`, `docs/operations/local-development.md`, `docs/adr/README.md`, implementation evidence from completed issues |
| Scope | Update architecture, C4, security, ADR links, operations commands, storage location, validation commands, and import/export procedures only where implementation evidence supports changes. |
| Out of scope | Roadmap progress tracking, issue/PR/branch/validation state, release readiness, API docs, ADRs for speculative choices, code changes unless separately scoped. |
| Expected files or areas | Existing durable docs only; no `docs/api/` unless API surface is approved. |
| Acceptance criteria | Docs reflect actual behavior, preserve CLI-first as sequencing, preserve future desktop/interface, and avoid live traceability. |
| Validation expectations | Manual docs review for source-backed updates, no one-time command output, no secrets, and no stale or fake commands. |
| Dependencies | Completed implementation issues whose evidence is being documented. |
| Risks | Docs becoming progress reports; updating docs before behavior exists; hiding unresolved decisions. |
| Docs impacted | Architecture, security, operations, ADR index/links as needed. |

## 7. General later-cycle roadmap

### Cycle 2 - Visual desktop/interface foundation

Purpose: introduce a visual product surface that consumes shared core/domain
logic already proven by the CLI-first foundation.

Likely capabilities:

- Visual command CRUD.
- Workspace, tag, and environment filtering.
- Copy and run actions with distinct controls and behavior.
- Safety warning UI driven by shared safety classifications.
- Variable prompt UI with sensitive redaction.
- Storage and import/export through shared core/domain behavior.

Gates required before detailed issues:

- Shared core/domain model implemented and tested.
- Validation model implemented and tested.
- Safety engine implemented and tested.
- Variable handling implemented and tested.
- Storage and import/export behavior stable enough for reuse.
- Desktop framework decision made and recorded if architecture-significant.

Out-of-scope warnings:

- No UI-only validation or safety forks.
- No sync/API/plugin/backend scope.
- No desktop packaging until a desktop framework and package path are selected.

Dependency on prior cycles: Cycle 2 depends on Cycle 1 shared core/domain and
CLI evidence.

### Cycle 3 - Packaging, distribution, and local operations

Purpose: make local installation, operation, migration, diagnostics, and
distribution repeatable after implementation exists.

Likely capabilities:

- CLI package distribution.
- Desktop packaging if the desktop/interface exists.
- Local data migration operations.
- Backup/recovery guidance.
- Real validation commands in operations docs.
- Documentation validation/tooling only if justified.
- Release process only when authorized.

Gates required before detailed issues:

- Selected language/package tooling.
- Stable CLI command shape.
- Storage location and migration behavior.
- Packaging requirements.
- PM authorization for CI, release process, tags, or releases.

Out-of-scope warnings:

- No release/tag/settings changes without separate authorization.
- No CI/tooling added only because a roadmap mentions it.
- No backend or sync packaging hidden in local distribution work.

Dependency on prior cycles: Cycle 3 depends on Cycle 1 implementation and, for
desktop packaging, Cycle 2 desktop/interface work.

### Cycle 4 - Advanced command library capabilities

Purpose: improve the command library after core behavior is stable.

Likely capabilities:

- Richer metadata and organization.
- Search improvements.
- Command history if approved.
- Shell profiles if approved.
- Import/export evolution.
- CLI and desktop UX refinements.

Gates required before detailed issues:

- Usage evidence or PM-approved product requirements.
- Shared core/domain extension points.
- Safety impact analysis for command history, shell profiles, and richer
  execution metadata.

Out-of-scope warnings:

- No AI generation, marketplace, team features, plugin system, sync, or API
  unless explicitly scoped.
- No feature that bypasses shared core/domain safety.

Dependency on prior cycles: Cycle 4 depends on a stable Cycle 1 foundation and
should account for Cycle 2 UI behavior if the desktop/interface exists.

### Cycle 5 - Optional sync/API/plugin exploration

Purpose: evaluate optional expansion surfaces only if PM explicitly approves
the exploration.

Likely capabilities:

- Optional sync exploration.
- API design if explicitly authorized.
- OpenAPI only when an HTTP API exists or an HTTP API design is authorized.
- Plugin architecture if justified.
- Collaboration if explicitly scoped.

Gates required before detailed issues:

- PM-approved product problem statement.
- Threat model.
- Architecture decision records.
- Security requirements for the new surface.
- Contract ownership and validation strategy.

Out-of-scope warnings:

- This cycle does not approve sync, API, plugin, backend, cloud, marketplace,
  AI, or team features.
- `docs/api/` remains forbidden until an API surface exists or is explicitly
  authorized.

Dependency on prior cycles: Cycle 5 depends on the local-first product
foundation remaining coherent and on explicit authorization for each new
surface.

## 8. Dependency map

### Cycle dependencies

- Fixed docs before roadmap analysis.
- Roadmap analysis before umbrella roadmap issue creation.
- Umbrella roadmap issue before expansion into implementation issues.
- Cycle 0 source context before Cycle 1 planning.
- Cycle 1 foundation before Cycle 2 desktop/interface implementation.
- Cycle 1 implementation evidence before Cycle 3 packaging/distribution.
- Cycle 1 and Cycle 2 behavior before Cycle 4 advanced capability refinement.
- Cycle 5 optional surfaces only after explicit authorization and supporting
  decisions.

### Major issue dependencies

- ADRs and product specification before implementation details where decisions
  are needed.
- Stack/repository structure decision before bootstrapping implementation
  tooling.
- Bootstrap structure before shared core/domain implementation.
- Shared core/domain model before validation, safety, variables, storage,
  import/export, CLI, and desktop work.
- Validation model before storage import, CLI input handling, and desktop input
  handling.
- Variable resolution before run flows that materialize command text.
- Safety engine before any run flow executes commands.
- Storage abstraction before storage adapter.
- Storage adapter before CLI persistence workflows.
- Import/export contract before import/export implementation.
- Import/export implementation before CLI import/export commands.
- CLI foundation before desktop implementation, so shared core/domain behavior
  has initial adapter evidence.
- Desktop/interface after shared core/domain and CLI evidence.
- Packaging and distribution after real implementation and tooling choices.
- API/OpenAPI only after API surface approval.

## 9. Decision map

### A. Decisions stable enough to record now

| Decision | Source basis | Notes |
| --- | --- | --- |
| Commandary is local-first. | `AGENTS.md`, `docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`, `docs/operations/local-development.md` | Default product model does not assume SaaS, accounts, backend, or remote sync. |
| CLI-first is sequencing, not CLI-only architecture. | `AGENTS.md`, `docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`, `docs/operations/local-development.md` | Future desktop/interface remains first-class. |
| Shared core/domain should own product rules. | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md` | CLI and future desktop/interface adapters consume shared validation, safety, variables, storage, and import/export rules. |
| Command execution safety is a product-level architecture constraint. | `docs/security/command-execution-safety.md`, `docs/security/technical-security-requirements.md`, `docs/architecture/arc42/index.md` | Copy/run separation, preview, context display, confirmation, redaction, and no hidden mutation are required. |
| No OpenAPI or `docs/api/` until an API exists or is explicitly authorized. | `docs/research/fixed-documentation-foundations.md`, `docs/architecture/arc42/index.md`, `docs/security/technical-security-requirements.md` | Avoid speculative API placeholders. |
| Fixed documentation families have distinct boundaries. | `docs/research/fixed-documentation-foundations.md`, `docs/adr/README.md`, `AGENTS.md`, `docs/operations/local-development.md` | Durable docs must avoid live traceability and progress tracking. |
| ADRs are decision records, not implementation logs. | `docs/adr/README.md`, `docs/adr/0000-template.md`, `docs/research/fixed-documentation-foundations.md` | ADRs should be source-backed and durable. |

### B. Decisions not ready yet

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

## 10. ADR candidate map

| Proposed ADR title | Why it matters | Source docs | Recommended timing | Evidence still missing |
| --- | --- | --- | --- | --- |
| Adopt local-first product and data ownership | Anchors product scope and prevents accidental SaaS/backend assumptions. | `AGENTS.md`, `docs/architecture/arc42/index.md`, `docs/operations/local-development.md`, `docs/research/fixed-documentation-foundations.md` | Before Cycle 1 implementation. | None if PM accepts the fixed-doc decision as durable. |
| Use shared core/domain logic for CLI and future desktop/interface | Prevents duplicated validation, safety, variable, storage, and import/export behavior. | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md`, `docs/security/command-execution-safety.md` | Before shared core/domain implementation. | None if PM accepts this as durable architecture. |
| Treat command execution safety as a product-level architecture constraint | Ensures run flows are explicit, previewed, redacted, and consistent across adapters. | `docs/security/command-execution-safety.md`, `docs/security/technical-security-requirements.md`, `docs/architecture/arc42/index.md` | Before run-flow or CLI execution implementation. | Detailed execution adapter choice can remain deferred. |
| Do not create OpenAPI contracts until an HTTP API exists | Prevents false API documentation and speculative `docs/api/` state. | `docs/research/fixed-documentation-foundations.md`, `docs/architecture/arc42/index.md`, `docs/security/technical-security-requirements.md` | Before any API-doc or integration issue. | None unless PM explicitly authorizes an API surface. |
| Define fixed documentation family boundaries | Keeps architecture, ADR, security, operations, API, roadmap, and agent docs from storing live traceability. | `docs/research/fixed-documentation-foundations.md`, `docs/adr/README.md`, `AGENTS.md`, `docs/operations/local-development.md` | Before durable docs expand further. | None if PM accepts the current documentation boundary. |
| Select implementation language and package manager | Impacts maintainability, testing, packaging, desktop reuse, and dependency management. | `docs/operations/local-development.md`, `docs/architecture/c4/container.md`, `docs/adr/README.md` | Before bootstrap implementation structure. | Stack comparison and PM acceptance. |
| Select local storage format and migration strategy | Affects user data ownership, portability, sensitive data handling, import/export, and migrations. | `docs/security/technical-security-requirements.md`, `docs/operations/local-development.md`, `docs/architecture/c4/container.md` | Before storage adapter implementation. | Storage requirements and alternatives. |
| Select desktop/interface framework | Affects future visual interface quality, packaging, OS integrations, and shared core reuse. | `docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`, `docs/security/technical-security-requirements.md` | Before Cycle 2 detailed desktop issues. | Desktop requirements, target platforms, packaging constraints. |
| Define optional sync/API/plugin boundary | Prevents hidden expansion into networked or extensibility surfaces. | `docs/research/fixed-documentation-foundations.md`, `docs/architecture/arc42/index.md`, `docs/security/technical-security-requirements.md` | Only if Cycle 5 exploration is authorized. | Explicit PM-approved product need, threat model, and scope. |

## 11. Issue creation rules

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

## 12. AI/agent guardrails

- Agents must cite source docs, ADRs, security requirements, architecture
  constraints, or explicit PM decisions for every proposed scope item.
- Agents must fail closed on missing evidence, ambiguous authority, unsafe
  branch state, source conflicts, or missing validation.
- Agents must not invent commands, files, package names, versions, tests,
  APIs, implementation progress, issue state, PR state, branch state, or
  validation output.
- Agents must preserve browser-chat and PM Central browser-chat as draft-only
  no-write surfaces.
- Terminal agents must run branch preflight before local edits, commits,
  pushes, or PR creation.
- Agents must not treat role names, workflow names, issue text, prompts,
  routing packets, command bundles, tool availability, or "continue" language
  as write authorization.
- Agents must keep roadmap analysis separate from live roadmap progress.
- UI/desktop issues must consume shared core/domain safety decisions.
- Security-sensitive behavior should be implemented in shared core/domain where
  possible.
- Agents must not store secrets, credentials, tokens, private keys, hidden
  environment values, or sensitive user data in docs, examples, diagnostics, or
  reports.
- Agents must report validation performed or explain why validation was not
  run.

## 13. Risks and trade-offs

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

## 14. Proposed umbrella [ROADMAP] issue body

Proposed title:

`[ROADMAP] Commandary product development order`

Proposed body:

```markdown
## Purpose

This issue stays open as the durable development-order reference for
Commandary. It is planning guidance only. It is not write authorization,
implementation progress, release readiness, or validation evidence.

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.
CLI-first means implementation sequencing only. It must not narrow Commandary
into a CLI-only product. The future visual desktop/interface is a first-class
product direction and must consume shared core/domain logic.

Every future issue must cite fixed documentation, ADRs, security requirements,
architecture constraints, or explicit PM decisions. No future issue may
introduce hallucinated scope.

Browser chat and PM Central browser chat remain draft-only/no-write surfaces.
Implementation requires the correct execution actor, branch preflight, scoped
PM approval, validation evidence, and no stricter boundary blocking the work.

This issue must not store live issue state, PR state, branch state, validation
output, review verdicts, release readiness, or implementation evidence as
durable truth.

## Source basis

Future issues must cite applicable sources from:

- `docs/research/fixed-documentation-foundations.md`
- `docs/architecture/arc42/index.md`
- `docs/architecture/c4/system-context.md`
- `docs/architecture/c4/container.md`
- `docs/adr/README.md`
- `docs/adr/0000-template.md`
- `docs/security/technical-security-requirements.md`
- `docs/security/command-execution-safety.md`
- `docs/operations/local-development.md`
- `AGENTS.md`
- `CLAUDE.md`
- Accepted ADRs
- Explicit PM decisions

## Global rules

- Roadmap order is planning guidance, not write authorization.
- No hidden scope expansion.
- No backend, sync, API, plugin, AI, marketplace, authentication, team, cloud,
  labels, milestones, settings, tags, releases, or automation unless explicitly
  authorized.
- No `docs/api/` or OpenAPI contract until an API surface exists or is
  explicitly authorized.
- No issue may treat CLI-first as CLI-only.
- The future desktop/interface must consume shared core/domain logic.
- UI adapters must not duplicate validation, safety, variable resolution,
  import/export, storage, or execution rules.
- Durable docs must not store live issue/PR/branch/validation state,
  roadmap progress, release readiness, or implementation evidence.

## Cycle 0 - Governance and fixed documentation

Cycle 0 is established source context only, not progress tracking.

It includes:

- License and repository identity.
- `AGENTS.md` and `CLAUDE.md` execution boundaries.
- Fixed documentation research.
- Initial architecture, C4, ADR, security, and operations documentation
  structure.

## Cycle 1 - Product foundation and CLI-first implementation

Cycle 1 turns fixed documentation into the first implementation-ready product
foundation. Proposed issues should be created in dependency order and must cite
their source basis.

Proposed Cycle 1 issue order:

1. Create durable ADRs for accepted Commandary product and architecture
   decisions.
2. Define Commandary product specification from fixed documentation.
3. Decide implementation language, package manager, and repository structure.
4. Bootstrap Commandary implementation structure.
5. Implement shared core/domain model.
6. Implement shared command validation model.
7. Implement shared command execution safety engine.
8. Implement variable resolution and sensitive prompted values.
9. Define local storage abstraction and migration approach.
10. Implement local command library storage adapter.
11. Define Commandary import/export contract.
12. Implement Commandary import/export behavior.
13. Implement Commandary CLI foundation.
14. Define first manual validation plan.
15. Update fixed docs from implementation evidence.

Cycle 1 out of scope unless separately authorized:

- Desktop implementation.
- Sync, API, OpenAPI, backend, plugin, marketplace, team, cloud, or AI
  features.
- Release process, tags, releases, settings, labels, CI/tooling, or external
  mutations.
- Live roadmap progress tracking.

## Cycle 2 - Visual desktop/interface foundation

Cycle 2 introduces the first visual desktop/interface foundation after shared
core/domain and CLI evidence exist.

Likely capabilities:

- Visual command CRUD.
- Workspace, tag, and environment filtering.
- Copy vs run UI separation.
- Safety warning and confirmation UI.
- Variable prompt and sensitive redaction UI.
- Desktop consumption of shared core/domain validation, safety, variables,
  storage, and import/export behavior.

Gates:

- Shared core/domain model, validation, safety, variables, storage, and
  import/export behavior implemented and tested.
- Desktop framework decision accepted if architecture-significant.
- No duplicated validation or safety logic in UI adapters.

## Cycle 3 - Packaging, distribution, and local operations

Cycle 3 hardens local installation, operation, migration, diagnostics, and
distribution after implementation surfaces exist.

Likely capabilities:

- CLI package distribution.
- Desktop packaging if the desktop/interface exists.
- Local data migration operations.
- Storage backup/recovery guidance.
- Real validation commands in operations docs.
- Documentation validation/tooling only if justified.
- Release process only when authorized.

## Cycle 4 - Advanced command library capabilities

Cycle 4 improves command library depth after the foundation is stable.

Likely capabilities:

- Richer organization and metadata.
- Search improvements.
- Command history if approved.
- Shell profiles if approved.
- Import/export evolution.
- CLI and desktop UX refinements.

No advanced capability may bypass shared core/domain safety behavior or expand
into sync, API, plugin, marketplace, AI, or team collaboration without explicit
scope.

## Cycle 5 - Optional sync/API/plugin exploration

Cycle 5 is future-facing and gated. It does not imply approval.

Possible explorations:

- Optional sync exploration.
- API design only if explicitly authorized.
- OpenAPI only when an HTTP API exists or an HTTP API design is authorized.
- Plugin architecture only if justified and scoped.
- Collaboration only if explicitly scoped.

Required gates:

- PM-approved problem statement.
- Threat model.
- Architecture decisions.
- Security requirements.
- Contract ownership and validation strategy.

## Dependency rules

- Fixed docs before roadmap.
- Roadmap before issue expansion.
- ADRs/product spec before implementation details where needed.
- Shared core/domain before CLI/Desktop duplication.
- Safety engine before run flows.
- Storage abstraction before storage adapter.
- Import/export contract before import/export implementation.
- CLI foundation before desktop implementation.
- Desktop/interface after shared core/domain and CLI evidence.
- API/OpenAPI only after API surface approval.

## AI/agent guardrails

- Agents must cite source docs for scope.
- Agents must fail closed on missing evidence.
- Agents must not invent commands, files, packages, versions, tests, APIs,
  implementation progress, issue state, PR state, branch state, or validation
  output.
- Agents must preserve browser-chat no-write boundaries.
- Terminal agents must use branch preflight.
- UI/desktop issues must consume shared core/domain safety decisions.
- Security-sensitive behavior should live in shared core/domain where
  practical.
```

Do not create the umbrella issue as part of this analysis document.

## 15. Proposed next steps

1. Review and merge this roadmap analysis.
2. Create the umbrella `[ROADMAP] Commandary product development order` issue
   from the proposed body above.
3. Use the umbrella roadmap to create Cycle 1 issues in dependency order.
4. Create ADRs only for decisions that are accepted and source-supported.
