# Fixed Documentation Foundations Research

This report evaluates stable documentation foundations for Commandary, a
local-first command library for saving, organizing, copying, and running
reusable project commands by workspace, tags, and environment.

The report separates factual findings from recommendations. It is research
documentation only. It does not create the final documentation structure,
roadmap, implementation code, API contract, security requirements file, or
architecture decision log.

## 1. Executive Summary

### Factual Findings

- [arc42](https://arc42.org/overview) provides a 12-section architecture
  documentation template covering goals, constraints, context, solution
  strategy, building blocks, runtime, deployment, concepts, decisions, quality
  requirements, risks, and glossary.
- The [C4 Model](https://c4model.com/) recommends System Context and Container
  diagrams for all software teams, while Component diagrams are optional and
  should be created only when they add value.
- [Architectural Decision Records](https://adr.github.io/) capture a single
  architecture decision, its rationale, trade-offs, and consequences.
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)
  provides technical security requirements for secure development and
  verification. ASVS v5.0.0 includes versioned requirement identifiers and
  categories relevant to command execution, input validation, secrets,
  sensitive data, local storage, logs, and future APIs.
- [OpenAPI Specification](https://spec.openapis.org/oas/latest.html) describes
  HTTP APIs for humans and tools. It is useful only when Commandary has an HTTP
  API, plugin API over HTTP, sync API, local daemon API, or backend API.
- [The Twelve-Factor App](https://12factor.net/) is service-oriented, but
  several principles can be adapted to a local-first CLI and future desktop app
  without forcing Commandary into a SaaS architecture.
- Comparable tools show that developer command/snippet products work best when
  they are searchable, keyboard-friendly, plain-file or portable where possible,
  explicit about execution context, and careful about secrets.

### Recommendations

- Use arc42 as the umbrella structure for long-lived architecture
  documentation, but fill only the sections that can be made true now.
- Start C4 with System Context and Container diagrams only. Defer Component
  diagrams until real implementation modules exist.
- Create a small ADR template and decision log for stable architecture/product
  decisions, not issue history or implementation progress.
- Create a security requirements document derived from an explicit ASVS subset,
  focused first on command execution safety, input/import validation, local
  storage, secrets, and logging.
- Do not create an OpenAPI placeholder while no API exists. Document API
  absence as a constraint in architecture docs, then add OpenAPI only when an
  actual HTTP contract exists.
- Adapt Twelve-Factor principles into local operational guidance:
  reproducible builds, explicit dependencies, environment handling, predictable
  logs, and clear one-off maintenance commands.
- The next documentation issue should create the initial fixed docs skeleton
  and first source-backed content, but still avoid roadmap state and live
  issue/PR traceability.

## 2. Sources Reviewed

### Standards and Frameworks

- [arc42 Template Overview](https://arc42.org/overview)
- [arc42 Documentation](https://docs.arc42.org/home/)
- [arc42 Solution Strategy](https://docs.arc42.org/section-4/)
- [arc42 Runtime View](https://docs.arc42.org/section-6/)
- [arc42 Crosscutting Concepts](https://docs.arc42.org/section-8/)
- [C4 Model](https://c4model.com/)
- [C4 System Context diagram](https://c4model.com/diagrams/system-context)
- [C4 Container diagram](https://c4model.com/diagrams/container)
- [C4 Component diagram](https://c4model.com/diagrams/component)
- [C4 Notation](https://c4model.com/diagrams/notation)
- [C4 Tooling](https://c4model.com/tooling)
- [Architectural Decision Records](https://adr.github.io/)
- [ADR Templates](https://adr.github.io/adr-templates/)
- [Michael Nygard, Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- [OWASP ASVS project](https://owasp.org/www-project-application-security-verification-standard/)
- [OWASP ASVS v5.0.0 repository branch](https://github.com/OWASP/ASVS/tree/v5.0.0)
- [OWASP ASVS v5.0.0 CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)
- [OpenAPI Specification v3.2.0](https://spec.openapis.org/oas/latest.html)
- [Twelve-Factor App](https://12factor.net/)
- [Twelve-Factor Codebase](https://12factor.net/codebase)
- [Twelve-Factor Dependencies](https://12factor.net/dependencies)
- [Twelve-Factor Config](https://12factor.net/config)
- [Twelve-Factor Backing Services](https://12factor.net/backing-services)
- [Twelve-Factor Processes](https://12factor.net/processes)
- [Twelve-Factor Logs](https://12factor.net/logs)
- [Twelve-Factor Admin Processes](https://12factor.net/admin-processes)

### Diagram Tooling Sources

- [GitHub Docs: Creating diagrams](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams)
- [Mermaid C4 diagrams](https://mermaid.js.org/syntax/c4.html)

### Comparable and Adjacent Tools

- [massCode](https://masscode.io/)
- [massCode Documentation](https://masscode.io/documentation/)
- [massCode Storage](https://masscode.io/documentation/storage.html)
- [massCode Sync](https://masscode.io/documentation/sync.html)
- [Runme](https://runme.dev/)
- [Runme Cell-level Options](https://docs.runme.dev/configuration/cell-level/)
- [Runme Document-level Options](https://docs.runme.dev/configuration/document-level/)
- [Runme Run a Cell](https://docs.runme.dev/usage/run-cell/)
- [Runme Run Cells by Tag](https://docs.runme.dev/usage/run-tag/)
- [Runme Pipes and Variables](https://docs.runme.dev/usage/pipes-variables/)
- [Runme DotEnv and Direnv](https://docs.runme.dev/configuration/dotenv-direnv)
- [navi](https://github.com/denisidoro/navi)
- [pet](https://github.com/knqyf263/pet)
- [just](https://github.com/casey/just)
- [Taskfile / go-task](https://taskfile.dev/)
- [mise tasks](https://mise.jdx.dev/tasks/)

## 3. Standards and Framework Findings

### 3.1 arc42

#### Factual Findings

- arc42 is a template for architecture communication and documentation. Its
  overview lists 12 sections: Introduction and Goals, Constraints, Context and
  Scope, Solution Strategy, Building Block View, Runtime View, Deployment View,
  Crosscutting Concepts, Architectural Decisions, Quality Requirements, Risks
  and Technical Debt, and Glossary
  ([arc42 overview](https://arc42.org/overview)).
- arc42 emphasizes a pragmatic, tailored structure. It states that teams should
  describe only what stakeholders need to know and what is necessary to
  understand the system or individual design decisions
  ([arc42 documentation](https://arc42.org/documentation/)).
- The Solution Strategy section is for short explanations of fundamental
  decisions and solution strategies, including technology decisions, top-level
  decomposition, and approaches to key quality goals
  ([arc42 section 4](https://docs.arc42.org/section-4/)).
- The Runtime View is for architecturally relevant scenarios, not an exhaustive
  list of all workflows
  ([arc42 section 6](https://docs.arc42.org/section-6/)).
- Crosscutting Concepts are for recurring practices, patterns, regulations, or
  solution ideas that affect multiple building blocks
  ([arc42 section 8](https://docs.arc42.org/section-8/)).

#### Recommendations for Commandary

- Use arc42 as the stable architecture backbone, not as a bulky template to fill
  mechanically.
- Useful now:
  - Introduction and Goals: product purpose, stakeholder expectations, top
    quality goals, and local-first positioning.
  - Constraints: local-first storage, command execution safety, no SaaS
    assumption, cross-platform intent, security boundaries, and documentation
    boundaries.
  - Context and Scope: Commandary users, terminal/shell, local filesystem,
    project workspaces, clipboard, package managers, future desktop UI, and
    possible future sync or API surfaces.
  - Solution Strategy: concise architectural direction for a local-first CLI
    with a future desktop app, without committing to implementation details that
    do not exist yet.
  - Crosscutting Concepts: command execution safety, variable handling, local
    storage, import/export, logging/redaction, and future sync.
  - Quality Requirements: testable quality scenarios for safety, durability,
    portability, maintainability, search performance, and extensibility.
  - Risks and Technical Debt: stable architectural risks, not issue status.
  - Glossary: workspace, command, snippet, variable, environment, tag, run,
    copy, import, export, vault/store, and sync.
- Placeholder-only until implementation exists:
  - Building Block View: only identify expected top-level containers; do not
    describe nonexistent modules.
  - Runtime View: include only a few high-value scenarios once workflows are
    designed, such as copy command, run command with variables, import library,
    and handle unsafe command.
  - Deployment View: minimal local installation/distribution view until actual
    packaging exists.
- Model Commandary as one product system with at least two likely user-facing
  containers over time: CLI and desktop app. Treat local storage as a container
  in C4 terms because C4 defines containers as applications or data stores,
  including folders on a filesystem
  ([C4 Container diagram](https://c4model.com/diagrams/container)).
- Capture long-term quality through quality goals and scenarios, not through a
  roadmap inside architecture docs. This keeps the product quality bar high
  while avoiding overplanning.

### 3.2 C4 Model

#### Factual Findings

- C4 provides hierarchical abstractions: Software System, Container, Component,
  and Code; and hierarchical diagrams: System Context, Container, Component,
  and Code
  ([C4 Model](https://c4model.com/)).
- The System Context diagram is recommended for all teams and is intended to
  show the system, users, and directly connected external systems at a high
  level
  ([C4 System Context diagram](https://c4model.com/diagrams/system-context)).
- The Container diagram is also recommended for all teams and shows the
  high-level shape of the architecture, responsibilities, technology choices,
  and container communication
  ([C4 Container diagram](https://c4model.com/diagrams/container)).
- Component diagrams are not universally recommended. The C4 documentation says
  to create them only when they add value and to consider automation for
  long-lived documentation
  ([C4 Component diagram](https://c4model.com/diagrams/component)).
- C4 is notation-independent and tooling-independent. It requires diagrams to be
  understandable, self-describing, titled, and accompanied by a key/legend
  ([C4 Notation](https://c4model.com/diagrams/notation)).
- C4 tooling guidance asks teams to consider whether architecture data should
  live in git next to source, be easy to diff in pull requests, and use open
  formats
  ([C4 Tooling](https://c4model.com/tooling)).

#### Recommendations for Commandary

- Start with System Context and Container diagrams only.
- Use System Context first to define Commandary's boundary against:
  - terminal users and future desktop users
  - shell/terminal
  - local filesystem
  - clipboard
  - project repositories/workspaces
  - optional sync services, if ever introduced
  - optional future local HTTP/plugin/backend services
- Use the initial Container diagram to show expected major containers without
  implying implementation completeness:
  - CLI
  - future desktop app
  - local command library storage
  - command execution adapter/boundary
  - import/export adapter
  - future optional sync/API boundary
- Defer Component diagrams until implementation modules are real and stable
  enough to help maintainers.
- Do not create Code diagrams as durable docs unless generated from code.
- Initial notation should be Markdown with text-based diagrams stored in git.
  GitHub supports Mermaid diagrams in Markdown
  ([GitHub diagram docs](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams)),
  but Mermaid's C4 syntax is documented as experimental
  ([Mermaid C4 docs](https://mermaid.js.org/syntax/c4.html)). Therefore:
  - Prefer simple Mermaid flowcharts or plain C4-style Markdown tables first.
  - Use Mermaid C4 only if the team accepts its experimental status.
  - Consider Structurizr DSL or PlantUML later if diagrams need model reuse,
    validation, generated views, or larger architecture graphs.

### 3.3 ADRs

#### Factual Findings

- adr.github.io defines an ADR as a record of a single architectural decision
  and its rationale, trade-offs, and consequences
  ([ADR home](https://adr.github.io/)).
- The ADR template page lists multiple templates, including MADR, Nygard ADRs,
  and Y-Statements. It notes that considered options and their pros/cons are
  important for understanding why a design was chosen
  ([ADR templates](https://adr.github.io/adr-templates/)).
- Michael Nygard's ADR format uses title, context, decision, status, and
  consequences, and keeps records small enough to update and consume
  ([Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)).
- Nygard's criteria for architectural significance include decisions affecting
  structure, non-functional characteristics, dependencies, interfaces, or
  construction techniques
  ([Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)).

#### Recommendations for Commandary

- Use a compact Nygard-style ADR template with:
  - Title
  - Status
  - Context
  - Decision
  - Consequences
  - Alternatives Considered
  - Supersedes/Superseded By, when applicable
- Decisions that deserve ADRs now:
  - Local-first product and data ownership principle.
  - Command execution safety principle: explicit user control, visible command,
    visible working directory, visible environment influence, and no hidden
    command execution.
  - Durable documentation family boundaries: arc42, C4, ADR, security, API, and
    operations.
  - No OpenAPI contract until an HTTP API exists.
  - ADRs are decision records, not implementation logs.
- Decisions that should not become ADRs yet:
  - Programming language/framework choice if the implementation has not been
    selected.
  - Specific database/vault format before storage requirements are defined.
  - Desktop framework before desktop constraints exist.
  - Specific sync architecture before sync scope exists.
  - Per-issue tactical choices, validation results, branch state, PR state, or
    roadmap progress.
- ADRs should remain stable decision history. They should not store live
  traceability, issue state, review verdicts, validation output, or PM approval
  history.

### 3.4 OWASP ASVS

#### Factual Findings

- OWASP ASVS provides a basis for testing technical security controls and a list
  of requirements for secure development
  ([OWASP ASVS project](https://owasp.org/www-project-application-security-verification-standard/)).
- The latest stable ASVS version identified by the OWASP project page and
  repository is v5.0.0, dated May 2025
  ([OWASP ASVS v5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0)).
- OWASP recommends using versioned requirement references because identifiers
  can change across versions
  ([OWASP ASVS project](https://owasp.org/www-project-application-security-verification-standard/)).
- ASVS v5.0.0 includes direct requirements relevant to command libraries:
  - OS command injection prevention: `v5.0.0-1.2.5`
    ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).
  - Validation and business logic documentation: `v5.0.0-2.1.*`
    ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).
  - Input validation: `v5.0.0-2.2.*`
    ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).
  - Secrets management: `v5.0.0-13.3.*`
    ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).
  - Sensitive data classification and protection: `v5.0.0-14.1.*` and
    `v5.0.0-14.2.*`
    ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).
  - Secure coding and risky/dangerous functionality documentation:
    `v5.0.0-15.1.*`
    ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).
  - Security logging, log protection, and error handling:
    `v5.0.0-16.*`
    ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).

#### Recommendations for Commandary

- Use ASVS as a source for technical security requirements, not as a compliance
  claim.
- Relevant now:
  - Command execution safety and OS command injection prevention.
  - Input validation for command definitions, variables, tags, workspace paths,
    imported files, and environment metadata.
  - Safe import parsing and safe deserialization.
  - Sensitive data classification for commands, variables, local storage, logs,
    and exported bundles.
  - Secrets policy: first milestone should avoid storing real secrets and should
    support placeholders or external secret managers instead.
  - Local storage permissions and portable storage risks.
  - Logging and redaction requirements.
  - Dangerous functionality documentation around running shell commands.
- Future-facing:
  - Authentication, authorization, sessions, OAuth/OIDC, TLS, self-contained
    tokens, browser security headers, and API security if Commandary adds
    multi-user sync, a backend, a local HTTP daemon, plugin APIs, or web
    surfaces.
- Out of first milestone scope:
  - ASVS certification/compliance program.
  - Full web application ASVS coverage.
  - User accounts, OAuth, sessions, and remote sync security unless those
    surfaces are introduced.
- Security requirements should be scoped by product surface. Do not import all
  ASVS requirements blindly into the first milestone.

### 3.5 OpenAPI

#### Factual Findings

- OpenAPI defines a standard, language-agnostic interface to HTTP APIs so humans
  and tools can discover and understand service capabilities
  ([OpenAPI v3.2.0 introduction](https://spec.openapis.org/oas/latest.html)).
- An OpenAPI Description can drive documentation generation, code generation,
  testing, and other tooling
  ([OpenAPI v3.2.0 introduction](https://spec.openapis.org/oas/latest.html)).
- OpenAPI v3.2.0 documents API components such as servers, paths, operations,
  request bodies, responses, parameters, schemas, security schemes, and security
  requirements
  ([OpenAPI v3.2.0 specification](https://spec.openapis.org/oas/latest.html)).

#### Recommendations for Commandary

- Commandary does not need OpenAPI now if no HTTP API exists.
- Do not create an empty API docs placeholder. Empty placeholders tend to become
  stale durable documentation without source truth.
- Record "no API contract exists yet" in architecture constraints or context,
  not in `docs/api/`.
- Add OpenAPI later only when one of these exists:
  - local HTTP API or daemon
  - plugin API exposed over HTTP
  - sync API
  - backend API
  - documented integration API for external clients
- Future OpenAPI ownership should require:
  - a source OpenAPI file, for example `openapi.yaml`
  - versioning policy
  - security schemes
  - request/response schemas
  - examples
  - validation in CI or local checks
  - generated human-readable docs from the source contract
- Explicitly out of first milestone:
  - API placeholder directory
  - generated API docs
  - remote backend API
  - sync protocol
  - plugin API contract

### 3.6 Twelve-Factor App

#### Factual Findings

- Twelve-Factor assumes a codebase tracked in version control, explicit
  dependency declaration/isolation, configuration separated from code, attached
  backing services, stateless processes, logs as event streams, and one-off
  admin processes
  ([Twelve-Factor App](https://12factor.net/)).
- Twelve-Factor config guidance says config is what varies between deploys and
  should be separated from code, with a litmus test that the codebase could be
  open-sourced without exposing credentials
  ([Twelve-Factor Config](https://12factor.net/config)).
- Twelve-Factor dependency guidance warns against relying on implicit system
  tools and recommends explicit dependency declaration and isolation
  ([Twelve-Factor Dependencies](https://12factor.net/dependencies)).
- Twelve-Factor logs guidance recommends applications write event streams to
  stdout and leave routing/storage to the execution environment
  ([Twelve-Factor Logs](https://12factor.net/logs)).
- Twelve-Factor process guidance is service-oriented and says persistent data
  belongs in stateful backing services rather than process memory
  ([Twelve-Factor Processes](https://12factor.net/processes)).

#### Recommendations for Commandary

- Adapt, do not adopt wholesale.
- Apply now:
  - One product codebase with clear repo ownership.
  - Explicit dependencies and reproducible local setup.
  - No credentials committed to repo, docs, examples, fixtures, or sample
    command libraries.
  - Environment variables as runtime inputs, but not as a reason to store
    secrets inside Commandary.
  - Predictable CLI logs and diagnostic output, with sensitive value redaction.
  - One-off maintenance/import/export commands documented as operations.
  - Persistent user data stored only in declared local storage, not hidden
    process state.
- Apply later if backend/service surfaces exist:
  - port binding
  - process concurrency
  - dev/prod parity for deployed services
  - backing service attach/detach semantics
  - release/runtime separation
  - server log routing
- Do not force Commandary into SaaS architecture. Twelve-Factor should improve
  operational rigor without weakening the local-first product model.

## 4. Comparable Tool Findings

### 4.1 Capability Matrix

| Tool | Orientation | Tags | Folders / Workspaces | Variables | Snippets / Commands | Execution | Import / Export / Sync | Safety Boundaries |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [massCode](https://masscode.io/) | GUI-first local-first desktop developer workspace | Yes, for code and notes | Spaces plus folders; local Markdown Vault | HTTP environments for requests; not primarily shell command variables | Code snippets, notes, HTTP requests, developer tools | HTTP requests, not shell command execution in reviewed docs | Imports from VS Code, Raycast, SnippetsLab, GitHub Gists, Obsidian; sync via file services or Git | Warns that vault files are plain text and not suitable for passwords, API tokens, or private keys if synced/shared |
| [Runme](https://runme.dev/) | Markdown notebook, CLI, VS Code, web/CDE hybrid | Cell tag/category support exists, though config table marks tag/category deprecated | Markdown files; document-level current working directory | Environment variables, promptEnv, dotenv/direnv, cell output variables | Commands in Markdown code cells | Yes, via notebook UI and CLI | Git repo docs, CI, GitHub Action, artifacts | Cell metadata for interactive/non-interactive, background, cwd, prompts, skipPrompts, excludeFromRunAll |
| [navi](https://github.com/denisidoro/navi) | CLI-first interactive cheatsheet tool | Cheatsheet metadata supports tags such as `% git, code` | Cheatsheets stored locally; can import git repositories | Dynamic argument values and placeholders | Cheatsheets / commands | Yes | Import cheatsheets from git repos and other tools such as tldr and cheat.sh | Interactive selection before execution; relies on terminal/user control |
| [pet](https://github.com/knqyf263/pet) | CLI-first snippet manager | Yes, space-delimited tags | TOML snippet file; supports multiple snippet directories | Parameters such as `<param>` and `<param=default>` | Command snippets | Yes | Sync via Gist, GitHub Enterprise Gist, or GitLab Snippets; manual version control for multi-directory files | Token config can use environment variables; local TOML is easy to inspect but can expose secrets if users store them |

### 4.2 Tool-by-Tool Findings and Recommendations

#### massCode

Factual findings:

- massCode is a free, open-source developer workspace for snippets, Markdown
  notes, HTTP requests, calculations, and developer utilities
  ([massCode](https://masscode.io/)).
- It organizes code snippets with folders, tags, and fragments
  ([massCode](https://masscode.io/)).
- Its storage model uses a Markdown Vault: snippets and notes are local
  Markdown files with frontmatter metadata
  ([massCode Storage](https://masscode.io/documentation/storage.html)).
- It syncs by letting users place the vault in trusted file sync systems or Git,
  rather than requiring a built-in cloud account
  ([massCode Sync](https://masscode.io/documentation/sync.html)).
- It explicitly warns against storing passwords, API tokens, private keys, or
  other secrets in plain vault files if synced, shared, or committed
  ([massCode Storage](https://masscode.io/documentation/storage.html)).

Recommendations for Commandary:

- Learn from massCode's local-first ownership model, portable storage, and
  folders-plus-tags organization.
- Treat storage readability and Git friendliness as product strengths, but pair
  them with prominent secret-handling boundaries.
- Avoid copying massCode's broad workspace scope. Commandary should remain a
  focused command library, not a general developer notebook, HTTP client, and
  utility suite.

#### Runme

Factual findings:

- Runme turns Markdown into interactive DevOps notebooks and supports CLI,
  VS Code, web, Docker, and cloud development environments
  ([Runme](https://runme.dev/)).
- Runme cells can be configured with metadata such as background execution,
  current working directory, interactive mode, names, prompts, MIME type, and
  run-all exclusion
  ([Runme Cell-level Options](https://docs.runme.dev/configuration/cell-level/)).
- Runme supports document-level shell and current working directory settings
  ([Runme Document-level Options](https://docs.runme.dev/configuration/document-level/)).
- Runme can execute cells from VS Code or CLI
  ([Runme Run a Cell](https://docs.runme.dev/usage/run-cell/)).
- Runme supports environment handling through promptEnv, dotenv, direnv, and an
  environment store
  ([Runme DotEnv and Direnv](https://docs.runme.dev/configuration/dotenv-direnv)).

Recommendations for Commandary:

- Learn from Runme's explicit execution metadata: command name, current working
  directory, environment prompts, interactive mode, and run-all exclusion.
- Use visible, per-command execution context as a safety feature.
- Avoid making documentation itself the primary command database. Commandary can
  support executable documentation later, but its core should remain a
  searchable command library with clear safety controls.

#### navi

Factual findings:

- navi is an interactive command-line cheatsheet tool
  ([navi](https://github.com/denisidoro/navi)).
- It lets users browse cheatsheets and execute commands, with dynamic suggested
  values for arguments
  ([navi](https://github.com/denisidoro/navi)).
- It uses fzf or skim, can run as a command, shell widget, tmux widget, alias,
  or scripting tool
  ([navi](https://github.com/denisidoro/navi)).
- Cheatsheets are stored locally by default and can be imported from git
  repositories or other tools such as tldr and cheat.sh
  ([navi](https://github.com/denisidoro/navi)).

Recommendations for Commandary:

- Learn from navi's keyboard-first search, fast argument substitution, and
  importable/shareable cheatsheets.
- A command library benefits from an interactive selector, variable prompts,
  and shell-widget ergonomics.
- Avoid requiring external fuzzy finders as the only usable interface. The core
  model should work in a standalone CLI and future desktop app.

#### pet

Factual findings:

- pet is a simple command-line snippet manager
  ([pet](https://github.com/knqyf263/pet)).
- It saves, tags, searches, and executes command-line snippets
  ([pet](https://github.com/knqyf263/pet)).
- It supports snippet parameters such as `<param>` and default values
  ([pet](https://github.com/knqyf263/pet)).
- Snippets are managed in TOML, and pet supports sync through Gist or GitLab
  Snippets
  ([pet](https://github.com/knqyf263/pet)).
- pet supports tags and tag-filtered execution
  ([pet](https://github.com/knqyf263/pet)).
- pet sync tokens can be stored in configuration or supplied by environment
  variables
  ([pet](https://github.com/knqyf263/pet)).

Recommendations for Commandary:

- Learn from pet's small plain-text model, parameter defaults, tags, shell
  widgets, and inspectable config.
- Treat sync as opt-in and boundary-heavy because synced snippets can leak
  sensitive commands or values.
- Avoid token-in-config defaults. Commandary should prefer external secret
  managers or environment injection for credentials.

### 4.3 Adjacent Task Runner Findings

#### Factual Findings

- just saves and runs project-specific commands in a `justfile`, supports
  arguments, `.env` loading, listing recipes, static error detection, arbitrary
  recipe languages, and invocation from subdirectories
  ([just](https://github.com/casey/just)).
- Taskfile is a cross-platform task runner that uses a Taskfile, supports
  dependencies, command chaining, file-change caching, and repetitive workflow
  automation
  ([Taskfile](https://taskfile.dev/)).
- mise tasks document a broad task system with TOML tasks, file tasks, task
  arguments, templates, monorepo tasks, and sandboxing
  ([mise tasks](https://mise.jdx.dev/tasks/)).

#### Recommendations for Commandary

- Learn from task runners' root discovery, task listing, argument handling, and
  reproducible local workflow patterns.
- Do not make Commandary a build runner. The product goal is reusable command
  library and execution/copy ergonomics, not replacing project task systems.
- Commandary should be able to store and run commands that invoke just, Task, or
  mise, while keeping its own domain model separate.

## 5. Recommended Fixed Documentation Structure

### Factual Findings

- arc42 separates architecture concerns into stable sections
  ([arc42 overview](https://arc42.org/overview)).
- C4 separates architecture diagrams by abstraction level and recommends
  System Context and Container diagrams first
  ([C4 Model](https://c4model.com/)).
- ADR practice keeps decisions as small, versioned records
  ([Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)).
- ASVS provides versioned requirement identifiers suitable for source-backed
  security requirements
  ([OWASP ASVS project](https://owasp.org/www-project-application-security-verification-standard/)).
- OpenAPI is appropriate for HTTP API contracts only
  ([OpenAPI v3.2.0](https://spec.openapis.org/oas/latest.html)).

### Recommendation

The future fixed structure should be:

```text
docs/
  architecture/
    arc42/
      index.md
    c4/
      system-context.md
      container.md
  adr/
    0000-template.md
    README.md
  security/
    technical-security-requirements.md
    command-execution-safety.md
  operations/
    local-development.md
    validation.md
  api/
    openapi.yaml
    README.md
  research/
    fixed-documentation-foundations.md
```

Creation timing:

- Create `docs/architecture/`, `docs/adr/`, `docs/security/`, and
  `docs/operations/` only in a follow-up issue with scoped approval.
- Do not create `docs/api/` until an API exists or an API design issue is
  explicitly authorized.
- Keep `docs/research/` as research input, not as the source of truth after the
  fixed docs exist.

## 6. Recommended Initial Docs to Create in the Next Issue

### Factual Findings

- Before the fixed documentation set is created, Commandary needs stable
  documentation boundaries for architecture, security, decisions, operations,
  and future API contracts.
- The standards reviewed support a layered documentation approach: architecture
  narrative, diagrams, decisions, security requirements, API contracts when
  APIs exist, and operational guidance.

### Recommendation

The next documentation issue should create:

- `docs/architecture/arc42/index.md`
  - first pass for Introduction and Goals, Constraints, Context and Scope,
    Solution Strategy, Quality Requirements, Risks, and Glossary
  - placeholder sections only for Building Block, Runtime, and Deployment
- `docs/architecture/c4/system-context.md`
  - initial C4 System Context diagram and diagram key
- `docs/architecture/c4/container.md`
  - initial C4 Container diagram and diagram key
- `docs/adr/0000-template.md`
  - compact ADR template
- `docs/adr/README.md`
  - ADR purpose, numbering, status, and boundaries
- `docs/security/technical-security-requirements.md`
  - ASVS-derived first subset with versioned ASVS references
- `docs/security/command-execution-safety.md`
  - explicit command execution, variables, environment, cwd, shell, preview,
    confirmation, logs, and import safety requirements
- `docs/operations/local-development.md`
  - local setup and reproducible development once implementation tooling exists
    or is selected

## 7. Recommended Docs to Defer

### Factual Findings

- C4 Component diagrams are optional and should be created only when they add
  value
  ([C4 Component diagram](https://c4model.com/diagrams/component)).
- OpenAPI describes HTTP APIs, not CLI-only products
  ([OpenAPI v3.2.0](https://spec.openapis.org/oas/latest.html)).
- arc42 Building Block, Runtime, and Deployment sections become most useful when
  real implementation structure, runtime scenarios, or deployment details exist
  ([arc42 overview](https://arc42.org/overview)).

### Recommendation

Defer:

- `docs/api/` until an API exists.
- OpenAPI contract files until an API design is authorized.
- C4 Component diagrams until implementation modules exist.
- Code diagrams unless generated from source.
- Full deployment docs until packaging/distribution is selected.
- Roadmap docs.
- Release readiness docs.
- Automation docs.
- Plugin API docs until plugin architecture is approved.
- Sync protocol docs until sync is explicitly scoped.

## 8. Proposed Ownership Boundaries for Each Doc Family

### Recommendation

- `README.md`
  - Product entry point and stable user-facing summary.
  - Should not carry architecture decision history or live execution state.
- `AGENTS.md`
  - Terminal-agent adapter and execution boundary.
  - Should remain compact and not duplicate durable docs.
- `docs/research/`
  - Source-backed research and evaluation.
  - Not source of truth after fixed docs are created.
- `docs/architecture/arc42/`
  - Stable architecture narrative.
  - Owns quality goals, constraints, context, solution strategy, crosscutting
    concepts, risks, and glossary.
  - Does not own roadmap state, validation evidence, or issue progress.
- `docs/architecture/c4/`
  - Architecture diagrams and diagram source.
  - Does not own detailed module contracts unless a component diagram is
    explicitly created later.
- `docs/adr/`
  - Stable decision history for architecturally significant decisions.
  - Does not own implementation logs, branch state, PR state, or validation
    output.
- `docs/security/`
  - Technical security requirements and safety guidance.
  - Does not own vulnerability tickets, incident reports, secrets, or live audit
    status.
- `docs/api/`
  - API contracts only when APIs exist.
  - Does not own speculative API roadmaps.
- `docs/operations/`
  - Repeatable development, validation, packaging, and release procedures once
    applicable.
  - Does not store one-time validation output.

## 9. Security Documentation Recommendations

### Factual Findings

- ASVS is designed as a requirements and verification basis for application
  security controls
  ([OWASP ASVS project](https://owasp.org/www-project-application-security-verification-standard/)).
- ASVS v5.0.0 includes categories for Encoding and Sanitization, Validation and
  Business Logic, API and Web Service, Authentication, Session Management,
  Authorization, Cryptography, Configuration, Data Protection, Secure Coding and
  Architecture, and Security Logging and Error Handling
  ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).
- Comparable local-first snippet tools warn or imply that plain local files and
  synced snippet stores can expose secrets if users store credentials directly
  ([massCode Storage](https://masscode.io/documentation/storage.html),
  [pet](https://github.com/knqyf263/pet)).

### Recommendation

Security docs should define first-milestone requirements for:

- Secrets:
  - Do not store real credentials in command definitions by default.
  - Treat command variables as placeholders unless explicitly marked otherwise.
  - Prefer external secret managers, OS keychains, or runtime environment
    injection for real secrets.
  - Redact sensitive values from previews, logs, exports, and diagnostics.
- Sensitive variables:
  - Mark variables as sensitive.
  - Avoid echoing sensitive values in generated commands.
  - Do not include sensitive values in copied commands unless the user
    explicitly asks to materialize them.
- Command execution safety:
  - Show command text before execution.
  - Show shell, working directory, environment source, and target workspace.
  - Require explicit execution intent.
  - Distinguish copy from run.
  - Support dry-run/preview.
  - Prevent hidden command mutation between preview and execution.
  - Record safety expectations against ASVS command injection and dangerous
    functionality requirements.
- Import validation:
  - Validate imported command libraries against a schema.
  - Reject unknown or unsafe fields by default.
  - Normalize paths.
  - Avoid unsafe deserialization.
  - Identify commands with dangerous constructs for user review.
- Local storage:
  - Define storage location and file permissions.
  - Classify stored data.
  - Do not assume synced storage is private.
  - Define backup/export behavior.
- Logs:
  - Log command metadata separately from command secrets.
  - Do not log raw sensitive values.
  - Use stable event names and timestamps.
  - Provide user-controlled diagnostics.

## 10. API Documentation Recommendations

### Factual Findings

- OpenAPI is specifically for HTTP APIs and their machine-readable descriptions
  ([OpenAPI v3.2.0](https://spec.openapis.org/oas/latest.html)).
- ASVS has API and web service categories that become relevant when API surfaces
  exist
  ([ASVS CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)).

### Recommendation

- No API docs should be created now.
- Future local APIs, plugin APIs, sync APIs, or backend APIs should be
  documented with:
  - API purpose and ownership
  - threat model summary
  - OpenAPI contract if HTTP
  - authentication/authorization model
  - versioning and compatibility
  - examples
  - validation process
  - ASVS API/security mappings
- Plugin APIs that are not HTTP should use an explicit contract appropriate to
  the mechanism, such as JSON Schema, TypeScript types, protocol docs, or
  language bindings. OpenAPI should not be stretched to non-HTTP interfaces.
- First milestone out of scope:
  - API directory
  - API placeholder
  - local HTTP daemon
  - sync API
  - backend API
  - plugin API

## 11. Operational Documentation Recommendations

### Factual Findings

- Twelve-Factor recommends explicit dependencies, config separated from code,
  logs as streams, and one-off admin processes
  ([Twelve-Factor App](https://12factor.net/)).
- just, Taskfile, and mise show that developer workflows benefit from named
  repeatable commands, arguments, dependency relationships, and project-root
  discovery
  ([just](https://github.com/casey/just),
  [Taskfile](https://taskfile.dev/),
  [mise tasks](https://mise.jdx.dev/tasks/)).

### Recommendation

Operational docs should eventually cover:

- Local development setup.
- Dependency installation and isolation.
- Environment variable policy.
- Test and validation commands.
- Import/export procedures.
- Storage backup and migration procedures.
- Diagnostic log behavior and redaction.
- Packaging/distribution once selected.
- Release procedure only when release workflow is authorized.

The next fixed-docs issue should include lightweight documentation validation
expectations. Manual validation should check Markdown links, headings, and
source citations for the first fixed docs. Automated Markdown or link
validation can be considered later once documentation volume justifies tooling;
this research report should not add CI or tooling.

Do not store one-time command output, live validation results, branch state, PR
state, or release readiness in durable operations docs.

## 12. Risks and Trade-offs

### Factual Findings

- arc42 is intentionally broad. It can become too heavy if every section is
  filled before the system exists.
- C4 diagrams become misleading if they show components that have not been
  implemented or validated.
- ADRs lose value if they become issue logs or progress journals.
- ASVS is web-application oriented, so blind adoption can over-scope a
  local-first CLI product.
- OpenAPI is valuable for real APIs but creates false documentation if used as
  a placeholder.
- Twelve-Factor is service-oriented and can distort a local-first product if
  adopted without adaptation.
- Comparable tools show a recurring tension between convenience and safety:
  fast command execution is useful, but hidden context, synced secrets, and
  unsafe imports create product risk.

### Recommendations

- Keep docs small, source-backed, and updateable.
- Prefer documented constraints over speculative designs.
- Use versioned ASVS references only for selected requirements.
- Avoid false completeness in architecture diagrams.
- Avoid API placeholders.
- Make command execution safety a first-class product quality, not a later
  hardening task.
- Treat "first milestone" as scope sequencing only; it must not lower quality,
  maintainability, security, validation, or documentation standards.

## 13. Explicit Next Issue Proposal

### Proposed Title

Create initial fixed documentation structure

### Proposed Scope

Create the first fixed documentation set derived from this research:

- `docs/architecture/arc42/index.md`
- `docs/architecture/c4/system-context.md`
- `docs/architecture/c4/container.md`
- `docs/adr/0000-template.md`
- `docs/adr/README.md`
- `docs/security/technical-security-requirements.md`
- `docs/security/command-execution-safety.md`
- `docs/operations/local-development.md`

Do not create `docs/api/` unless the next issue explicitly authorizes an API
surface or an API contract placeholder. The recommended default is still no API
docs until an API exists.

### Acceptance Criteria

- arc42 sections are populated only where facts or stable recommendations exist.
- C4 diagrams include title, scope, legend/key, and source links to C4.
- ADR template is compact and explicitly excludes live traceability.
- Security requirements cite ASVS v5.0.0 requirement identifiers where
  applicable.
- Operations docs contain repeatable procedures only, not one-time validation
  output.
- Lightweight documentation validation expectations are included, such as
  manual Markdown link and heading checks, without adding CI/tooling or storing
  one-time validation output.
- No roadmap docs are created.
- No application code is created.
- No API docs are created unless explicitly authorized.
