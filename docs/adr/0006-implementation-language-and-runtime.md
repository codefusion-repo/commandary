# ADR 0006: Implementation Language and Runtime

## Status

Accepted

## Context

Commandary is a local-first command library with CLI-first implementation
sequencing, not a CLI-only product boundary. A future visual
desktop/interface is a first-class product direction, and both the CLI and any
future interface must consume shared core/domain logic for validation,
variables, safety classification, import/export rules, storage rules,
redaction, and copy/run semantics.

The project source basis is `docs/product/product-specification.md`,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`, ADR 0001, ADR 0002, ADR 0003,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`, `docs/roadmap/roadmap-analysis.md`,
and the umbrella roadmap issue as planning context.

The current technology source basis reviewed for this decision includes:

- [Node.js previous releases](https://nodejs.org/en/about/previous-releases)
  for current LTS status and maintenance windows.
- [Node.js TypeScript documentation](https://nodejs.org/api/typescript.html)
  for runtime TypeScript behavior and limitations.
- [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/typescript-from-scratch.html)
  for TypeScript's relationship to JavaScript and static type checking.
- [Tauri start documentation](https://tauri.app/start/) for future desktop
  compatibility with web frontends and Rust-backed native integration.
- [React Learn](https://react.dev/learn) and
  [React TypeScript documentation](https://react.dev/learn/typescript) for a
  future visual interface path.
- [Rust learn documentation](https://www.rust-lang.org/learn) and
  [Cargo documentation](https://doc.rust-lang.org/cargo/) for the Rust
  alternative.
- [SQLite about](https://www.sqlite.org/about.html) for local storage context
  only; this ADR does not select storage.
- [Vitest guide](https://vitest.dev/guide/) and
  [tsx documentation](https://tsx.is/) for TypeScript-capable test and
  execution tooling context.

Node.js currently has a supported LTS line suitable for a CLI runtime. The
Node.js TypeScript documentation also confirms that Node can execute erasable
TypeScript syntax in current releases, but does not replace type checking or
project-level TypeScript compilation strategy. Commandary therefore needs an
explicit TypeScript type-checking and validation approach rather than relying
on runtime stripping alone.

## Decision

Commandary's Cycle 1 implementation language and runtime are TypeScript on
Node.js LTS.

The next implementation bootstrap should pin a supported Node.js LTS major as
the runtime baseline. At the time this decision is made, Node.js 24 is the
current LTS line in the official Node.js release table. Future bootstrap work
may choose the exact supported Node.js major and patch policy, but it must stay
on a maintained Node.js release line.

Shared core/domain logic must be implemented as TypeScript that is not coupled
to CLI presentation, command-line parsing, process I/O, shell execution,
filesystem storage, clipboard access, or desktop UI concerns. The CLI adapter
uses Node.js for local CLI integration and calls the shared core/domain logic
for product-defining and security-sensitive behavior.

This preserves CLI-first sequencing without making the product CLI-only:

- The shared core/domain package can be consumed by the Node.js CLI.
- A future visual desktop/interface can consume the same TypeScript
  core/domain package.
- A future Tauri/React desktop path remains compatible because TypeScript and
  React can share product logic in the web-facing interface layer, while any
  future Rust/Tauri native boundary can remain an adapter instead of a second
  implementation of product rules.

Automated tests must exercise shared core/domain behavior independently of CLI
or desktop presentation. TypeScript-capable test tooling is required in the
bootstrap issue, but exact test runner configuration, commands, and scripts are
deferred until package files are authorized.

## Consequences

- Shared product rules can be written once and reused by CLI and future visual
  interface adapters.
- TypeScript gives maintainers static analysis over command, variable, safety,
  storage-rule, import/export, and adapter contracts while staying close to the
  JavaScript runtime used by Node.js and future web-based interface code.
- Node.js provides a mature cross-platform CLI runtime and package ecosystem.
- Future desktop/interface work can start from shared TypeScript behavior
  rather than translating all domain rules into another language.
- Runtime type safety is not guaranteed by TypeScript alone. Input validation,
  import validation, and safety classification must still be implemented as
  runtime behavior in shared core/domain logic.
- The JavaScript ecosystem introduces dependency supply-chain and tooling
  risks. Dependency selection, dependency review, and reproducible setup need
  explicit package management and validation discipline.
- A Rust-first implementation could produce a stronger native binary and align
  closely with Tauri's Rust backend model, but it would increase Cycle 1
  implementation cost and make a future React-based interface consume shared
  behavior through a bridge instead of direct TypeScript reuse.
- A future Tauri/Rust adapter must not reimplement validation, safety,
  variable resolution, storage rules, import/export rules, redaction, or
  copy/run semantics.

## Deferred Decisions

- Exact Node.js version pinning policy beyond using a maintained LTS line.
- TypeScript compiler configuration and module target.
- Exact test runner, build runner, bundler, or local execution helper.
- Storage library, storage format, database, and migration mechanism.
- Shell execution adapter library or process invocation strategy.
- Import/export exact format, schema, and parser.
- Desktop framework implementation details, UI library, and OS integration.
- Package distribution mechanism, release process, CI provider, and automation.
- Sync, plugin, backend, API, OpenAPI, or external secret manager/keychain
  architecture.

## Out of Scope

- Creating implementation code.
- Creating package files, lockfiles, TypeScript config files, source
  directories, test files, or implementation directories.
- Selecting a storage library or storage format.
- Selecting a shell execution adapter.
- Selecting a desktop framework implementation, UI component library, package
  distribution process, release process, API design, sync design, plugin
  design, or backend design.

## Alternatives Considered

- Option A - TypeScript shared core, Node.js CLI, and future Tauri/React
  compatibility: accepted because it best supports CLI-first delivery,
  shared core/domain reuse, maintainability, TypeScript testability, and a
  future visual interface path without duplicating product rules.
- Option B - Rust shared core and CLI with future Tauri desktop: not selected
  for Cycle 1. Rust has strong safety, tooling, native binary, and Tauri
  alignment advantages, but it increases early development cost and makes a
  future TypeScript/React interface rely on bindings or IPC for shared product
  behavior.
- Option C - TypeScript core/CLI first with Rust/Tauri desktop later: accepted
  only as a compatibility direction, not as permission to duplicate the core in
  Rust. If Rust is introduced later, it should stay at native adapter
  boundaries unless a later ADR explicitly changes shared core ownership.
- CLI-only Node.js implementation: rejected because CLI-first is sequencing,
  not a product boundary.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
