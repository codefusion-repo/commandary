# C4 Container View

## Purpose

This document describes Commandary at the C4 Container level. It models the
expected high-level applications, data stores, and adapter boundaries without
claiming that implementation modules are complete.

The [C4 Model](https://c4model.com/) defines containers as applications or data
stores that make up a software system. Container diagrams are recommended for
all teams as a high-level architecture view
([C4 Container diagram](https://c4model.com/diagrams/container),
[C4 notation](https://c4model.com/diagrams/notation)).

## Scope

In scope:

- CLI.
- Future desktop/interface app.
- Shared core/domain layer.
- Local command library storage.
- Command execution adapter/boundary.
- Import/export adapter.
- Future optional sync/API boundary as deferred and out of scope.

Out of scope:

- Component diagrams.
- Code diagrams.
- Concrete storage engines, package tooling, desktop framework, sync protocol,
  API contract, or module names.

## Diagram

```mermaid
flowchart TB
    user["Developer / user"]

    subgraph commandary["Commandary product boundary"]
        cli["CLI\nfirst implementation path"]
        desktop["Future desktop/interface app\nfuture-facing surface"]
        core["Shared core/domain layer\nvalidation, variables, safety, storage rules"]
        storage["Local command library storage\nuser-owned local data"]
        exec["Command execution adapter/boundary\nexplicit shell handoff"]
        importExport["Import/export adapter\nvalidated file exchange"]
        syncApi["Future optional sync/API boundary\ndeferred / out of scope"]
    end

    shell["Terminal / shell"]
    files["Local filesystem"]
    clipboard["Clipboard"]
    externalLibraries["Imported/exported command libraries"]
    futureRemote["Future remote or local API surface\nnot present until introduced"]

    user --> cli
    user -. future .-> desktop

    cli --> core
    desktop -. future consumes .-> core

    core --> storage
    core --> exec
    core --> importExport

    cli --> clipboard
    desktop -. future .-> clipboard

    storage --> files
    exec --> shell
    importExport --> externalLibraries
    syncApi -. deferred .-> futureRemote
    core -. deferred .-> syncApi
```

## Legend

| Element | Meaning |
| --- | --- |
| Container | High-level application, data store, or adapter boundary within Commandary. |
| Solid line | Expected relationship for the CLI-first product path. |
| Dotted line | Future-facing or deferred relationship, not an implementation claim. |
| External node | System outside Commandary's product boundary. |

## Container Responsibilities

| Container | Responsibility |
| --- | --- |
| CLI | First user-facing adapter for searching, copying, importing/exporting, and explicitly running commands. |
| Future desktop/interface app | Future visual product surface that consumes shared core/domain logic. It must not duplicate validation, safety, variable resolution, import/export, or storage rules. |
| Shared core/domain layer | Product semantics for command definitions, workspaces, tags, variables, validation, risky command classification, local storage rules, import/export rules, and safety decisions. |
| Local command library storage | User-owned local command library data. The exact storage format is not selected here. |
| Command execution adapter/boundary | Boundary that hands an approved command to the shell/terminal after preview, context display, variable resolution, and required confirmations. |
| Import/export adapter | Boundary for parsing, validating, normalizing, importing, and exporting command library data. |
| Future optional sync/API boundary | Deferred boundary for any future sync, local HTTP daemon, plugin API, or backend API. It is not part of the first implementation path. |

## Architecture Notes

- The desktop/interface consumes shared core/domain logic and must not fork
  validation, safety decisions, variable resolution, import/export behavior, or
  storage rules.
- Shared core/domain logic should expose safety decisions in a way both CLI and
  future desktop/interface warnings can present consistently.
- Local storage is modeled as a container because C4 treats data stores as
  containers. This does not select a database, file format, or storage library.
- The command execution adapter is a boundary because shell execution is risky
  and must remain explicit, inspectable, and auditable without leaking
  sensitive values.
- Future sync/API surfaces are shown only so current architecture does not
  preclude them. They remain deferred and require separate design.
