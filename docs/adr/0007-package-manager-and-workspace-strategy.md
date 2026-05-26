# ADR 0007: Package Manager and Workspace Strategy

## Status

Accepted

## Context

Commandary needs one product codebase with explicit dependency declaration,
reproducible setup, and clear ownership boundaries for shared core/domain
logic, the CLI adapter, and a future visual desktop/interface adapter.
Repository tooling must support CLI-first implementation without hiding the
future interface path or weakening the shared core/domain boundary.

The project source basis is `docs/product/product-specification.md`,
`docs/architecture/arc42/index.md`, `docs/architecture/c4/container.md`,
ADR 0002, `docs/operations/local-development.md`,
`docs/roadmap/roadmap-analysis.md`, `docs/adr/README.md`, and ADR 0006.

The current technology source basis reviewed for this decision includes:

- [pnpm workspaces](https://pnpm.io/workspaces) for workspace behavior,
  `pnpm-workspace.yaml`, and workspace linking.
- [pnpm motivation](https://pnpm.io/motivation) for dependency isolation and
  disk-efficient dependency storage.
- [npm workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces/) for
  the built-in npm alternative.
- [npm package-lock documentation](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json/)
  for npm reproducibility behavior.
- [Node.js previous releases](https://nodejs.org/en/about/previous-releases)
  for the maintained Node.js runtime baseline that package tooling must
  support.

The repository has no implementation package files yet. This ADR chooses the
package manager and workspace strategy only; it does not bootstrap tooling.

## Decision

Commandary will use pnpm as the initial package manager and workspace manager
for the TypeScript/Node.js implementation selected by ADR 0006.

The implementation should be bootstrapped as a single pnpm workspace in the
next authorized bootstrap issue. Workspaces are required, not optional,
because Commandary needs a durable shared core/domain package, a CLI adapter
package, and a future path for a visual interface package without moving to
separate repositories.

The intended workspace strategy is:

- A repository root that coordinates package management and validation.
- Package-level dependency declarations so each workspace declares what it
  uses directly.
- pnpm workspace linking for internal dependencies between shared core/domain,
  CLI, and future interface packages.
- A single workspace lockfile once package tooling is created.
- No dependency on hidden global tools beyond documented runtime and package
  manager setup.

The npm registry ecosystem remains usable through pnpm. npm itself is not the
primary package manager for this repository.

## Consequences

- pnpm workspaces support the shared core/domain and adapter boundaries needed
  by the product architecture.
- pnpm's dependency model makes undeclared dependency use less likely than a
  broadly hoisted layout, supporting the operations requirement for explicit
  dependencies.
- A workspace lockfile can support reproducible local setup once package files
  are created.
- Internal workspace packages can depend on each other through workspace
  linking instead of ad hoc path or unpublished package assumptions.
- The team and future agents must have pnpm available for implementation work.
- pnpm-specific behavior becomes part of local development expectations once
  bootstrapped, so operations docs must later name real setup and validation
  commands instead of generic npm commands.
- pnpm introduces one extra tool decision compared with relying on npm, but
  the dependency isolation and workspace ergonomics better match Commandary's
  shared-core, multi-adapter architecture.

## Deferred Decisions

- Creating `package.json`, `pnpm-workspace.yaml`, lockfiles, scripts, or
  package metadata.
- Exact package names, package versions, script names, and dependency versions.
- Exact Node.js version manager or package-manager activation mechanism.
- Exact test runner, build runner, bundler, formatter, or lint tooling.
- CI provider, automation, release packaging, and package distribution.
- Whether future desktop/package tooling requires additional Rust or native
  package management after a desktop framework is selected.

## Out of Scope

- Creating package files, workspace files, lockfiles, TypeScript config files,
  source directories, test files, or implementation directories.
- Adding scripts, CI, link checkers, formatting tooling, or validation tooling.
- Selecting package distribution, release process, desktop packaging, sync,
  API, plugin, or backend tooling.

## Alternatives Considered

- pnpm workspace monorepo: accepted because it supports explicit dependency
  declarations, workspace linking, reproducible setup, and clear shared
  core/domain plus adapter organization for a TypeScript/Node.js product.
- npm workspaces: viable and built into npm, but not selected because pnpm's
  stricter dependency visibility, workspace workflow, and disk-efficient store
  better fit the repository's dependency-isolation goals.
- Single npm package with all code under one `src/` tree: rejected because it
  would blur shared core/domain, CLI adapter, and future interface ownership.
- Multiple repositories: rejected because the product needs one codebase and
  one shared core/domain source of truth.
- Cargo workspace: not selected because ADR 0006 selects TypeScript/Node.js
  for Cycle 1. Rust package management may be revisited only if a later
  desktop/native decision requires it.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
