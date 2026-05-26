# ADR 0008: Repository Structure for Shared Core, CLI, and Future Interface

## Status

Accepted

## Context

Commandary's architecture already separates the product into a shared
core/domain layer, a CLI adapter, a future visual desktop/interface adapter,
local storage, command execution boundary, import/export boundary, and deferred
sync/API boundary. CLI-first implementation must not collapse those boundaries
into a CLI-only codebase.

The project source basis is `docs/product/product-specification.md`,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`, ADR 0001, ADR 0002, ADR 0003, ADR 0004,
ADR 0005, ADR 0006, ADR 0007, `docs/security/command-execution-safety.md`,
`docs/security/technical-security-requirements.md`, and
`docs/operations/local-development.md`.

The current technology source basis reviewed for this decision includes:

- [pnpm workspaces](https://pnpm.io/workspaces) for multi-package workspace
  structure.
- [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/typescript-from-scratch.html)
  for shared TypeScript source structure across JavaScript runtimes.
- [Node.js previous releases](https://nodejs.org/en/about/previous-releases)
  for the Node.js CLI runtime baseline.
- [Tauri start documentation](https://tauri.app/start/) and
  [React Learn](https://react.dev/learn) for future desktop/interface
  compatibility context.

This ADR defines the intended repository structure for the next bootstrap
issue. It does not claim the structure exists today and does not create any
directories or package files.

## Decision

The next authorized implementation bootstrap should create a pnpm workspace
with these initial implementation areas:

```text
packages/
  core/
apps/
  cli/
```

`packages/core/` is the shared core/domain area. It should own product-defining
and security-sensitive behavior where practical, including command and
metadata validation, variable resolution, sensitive variable handling, safety
classification, risk signals, import/export rules, storage rules, redaction
decisions, copy/run semantics, and adapter-consumable errors, warnings, and
confirmation requirements.

`apps/cli/` is the initial CLI adapter area. It should own command-line
interaction, presentation, prompts, local I/O integration, clipboard
integration, and eventual shell handoff through an execution boundary. It must
consume shared core/domain behavior instead of duplicating validation, safety,
variables, storage rules, import/export rules, redaction, or copy/run
semantics.

The future visual desktop/interface path is reserved as `apps/desktop/`, but
that directory must not be created until desktop/interface implementation is
explicitly authorized. When introduced, the future desktop/interface must
consume `packages/core/` and must not fork product rules into UI-only logic.

Future implementation packages may be introduced only when their scope is
authorized and source-backed. Examples include storage, import/export, or
execution adapter packages if later decisions show they need separate package
boundaries. This ADR does not create or pre-approve those packages.

Tests should live with the package or app that owns the behavior being tested.
Shared core/domain tests belong with `packages/core/`; CLI adapter tests belong
with `apps/cli/`; future desktop/interface tests belong with the future
desktop/interface area when it exists. Cross-adapter behavior should still
assert that adapters consume shared core/domain behavior rather than
duplicating it.

Durable documentation remains under `docs/` and separate from implementation
code. No `docs/api/` directory or OpenAPI contract may be created until an
HTTP API or equivalent API surface exists or is explicitly authorized.

## Consequences

- The repository has a clear intended path for bootstrapping implementation
  without making the CLI the owner of product rules.
- The shared core/domain package can become the dependency consumed by CLI and
  future visual interface adapters.
- Future desktop/interface work has a reserved direction without creating a
  false implementation placeholder now.
- Package-local tests support isolated validation of shared domain behavior and
  adapter behavior.
- The structure keeps durable docs separate from source code and preserves the
  existing no-API boundary.
- A workspace adds some up-front structure before feature implementation, but
  it reduces the risk of later moving domain rules out of a CLI-only tree.

## Deferred Decisions

- Creating the actual directories, package files, lockfiles, TypeScript config
  files, source files, and tests.
- Exact package names, import paths, source file layout, and test file naming.
- Whether storage, import/export, execution, desktop, or other adapters need
  separate packages.
- Exact storage library, storage format, migration layout, shell execution
  adapter, import/export schema, and parser.
- Desktop framework implementation details, UI library, OS integration, and
  packaging.
- CI, release, distribution, sync, API, plugin, backend, and OpenAPI
  structure.

## Out of Scope

- Creating directories or implementation files.
- Creating package, workspace, lock, TypeScript config, test, CI, tooling, or
  source files.
- Creating `docs/api/` or OpenAPI contracts.
- Implementing CLI, desktop/interface, storage, shell execution, import/export,
  sync, plugin, backend, or API behavior.
- Selecting exact storage, shell execution, desktop, release, API, sync, or
  plugin implementation choices.

## Alternatives Considered

- `packages/core/` plus `apps/cli/` with a reserved future `apps/desktop/`
  path: accepted because it matches ADR 0002, ADR 0006, ADR 0007, and the C4
  container model while keeping desktop implementation deferred.
- CLI-only structure such as `src/cli/` owning all behavior: rejected because
  it would make CLI-first look like CLI-only and would invite duplicated future
  desktop behavior.
- Flat single-package structure: rejected because it hides adapter boundaries
  and makes dependency direction harder to enforce.
- Creating a desktop placeholder now: rejected because it would imply
  implementation progress for a Cycle 2 surface that is not authorized in this
  issue.
- Creating API or OpenAPI structure now: rejected by ADR 0004 because no HTTP
  API or equivalent API surface exists or is authorized.
- Rust/Cargo workspace layout: not selected because ADR 0006 selects
  TypeScript/Node.js and ADR 0007 selects pnpm for Cycle 1.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
