# C4 Container View

## Purpose

This document describes Commandary at the C4 Container level. It models the
current high-level workspace packages and future adapter boundaries without
claiming unimplemented product commands, desktop, API, sync, plugin, or shell
execution behavior.

The [C4 Model](https://c4model.com/) defines containers as applications or data
stores that make up a software system. Container diagrams are recommended for
all teams as a high-level architecture view
([C4 Container diagram](https://c4model.com/diagrams/container),
[C4 notation](https://c4model.com/diagrams/notation)).

## Scope

In scope:

- `packages/core` shared core package.
- `packages/storage-node` Node JSON file storage adapter package.
- `apps/cli` CLI foundation app.
- Future desktop/interface adapter as future scope only.
- Future secrets vault, command pack, and dynamic selection behavior as
  product surfaces that require separate implementation scope.
- Local filesystem as the external persistence target for the Node storage
  adapter.

Out of scope:

- Component diagrams.
- Code diagrams.
- Product CLI commands beyond help/version and unknown-command failure.
- Shell execution, clipboard integration, prompts, storage CLI behavior, and
  import/export CLI behavior.
- Secrets vault implementation, encryption, command pack implementation,
  built-in pack files, dynamic selection adapters, and pack registries.
- Desktop/interface implementation or `apps/desktop`.
- HTTP API, backend, sync, plugin, docs/api, OpenAPI, and related containers.
- Package distribution, release, CI, coverage, lint, or build tooling.

## Diagram

```mermaid
flowchart TB
    user["Developer / user"]

    subgraph commandary["Commandary product boundary"]
        cli["apps/cli\nCLI foundation: help, version, unknown-command failure"]
        core["packages/core\nshared domain, validation, safety, variables, storage contracts, import/export"]
        storageNode["packages/storage-node\nNode JSON file storage adapter"]
        desktop["Future desktop/interface adapter\nnot implemented"]
    end

    files["Local filesystem"]

    user --> cli
    user -. future .-> desktop

    cli --> core
    desktop -. future consumes .-> core

    storageNode --> core
    storageNode --> files
```

## Legend

| Element | Meaning |
| --- | --- |
| Container | High-level application, data store, or adapter boundary within Commandary. |
| Solid line | Existing workspace dependency or local integration. |
| Dotted line | Future-facing or deferred relationship, not an implementation claim. |
| External node | System outside Commandary's product boundary. |

## Container Responsibilities

| Container | Responsibility |
| --- | --- |
| `apps/cli` | First CLI process boundary. The current foundation parses and routes help/version and unknown-command behavior through structured CLI results. It does not implement product commands, shell execution, clipboard access, prompts, storage CLI behavior, or import/export CLI behavior. |
| `packages/core` | Adapter-neutral shared product behavior for domain records, validation, variable resolution, advisory safety classification, storage contracts and migration/result types, import/export bundle contracts, import/export validation, export planning, import planning, and pure in-memory import apply behavior. Future shared behavior should own option/default/prompt planning, secret-reference rules, command pack validation, dynamic selection planning, and copy/run preparation where practical. |
| `packages/storage-node` | Node.js filesystem adapter implementing the shared storage contract for JSON command-library storage snapshots at an explicit caller-provided file path. JSON is local persistence only and not an import/export, API, sync, plugin, or OpenAPI format. |
| Future desktop/interface adapter | Future visual product surface that consumes shared core/domain logic. It must not duplicate validation, safety, variable resolution, option/default/prompt planning, import/export, storage, redaction, secrets, command packs, or copy/run rules. It is not implemented and no `apps/desktop` directory exists in this model. |
| Local filesystem | External local persistence target used by the Node storage adapter and future local-first workflows. Files remain sensitive because they may include command text, paths, metadata, non-sensitive defaults, secret references or aliases, markers, and safety metadata. |

## Architecture Notes

- The CLI and future desktop/interface must consume shared core/domain logic
  and must not fork validation, safety decisions, variable resolution,
  option/default/prompt planning, secret-reference rules, command pack
  validation, import/export behavior, or storage rules when those surfaces are
  introduced.
- Normal future CLI product flows should be no-flags-first. Standard
  help/version flags may remain, but product workflows should be guided by
  prompts, choices, defaults, redacted previews, warnings, and confirmations.
- Shared core/domain logic exposes advisory safety decisions in a way CLI and
  future desktop/interface warnings can present consistently. The safety
  engine is not a sandbox or execution guarantee.
- `packages/storage-node` is a concrete storage adapter. It does not choose a
  default app data directory, encryption, keychain, backup, recovery, or sync
  behavior.
- Command execution remains a future boundary. No command execution adapter,
  shell handoff, clipboard integration, storage CLI command, import/export CLI
  command, secrets vault, command pack implementation, dynamic selection
  adapter, HTTP API, backend, sync, or plugin container exists.
