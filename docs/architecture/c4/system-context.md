# C4 System Context

## Purpose

This document describes Commandary at the C4 System Context level. The view is
intended to show the product boundary, primary users, and directly related
external systems without describing internal components.

The [C4 Model](https://c4model.com/) recommends System Context diagrams for
all software teams. This document follows the C4 expectation that diagrams are
titled, scoped, understandable, and include a key or legend
([C4 System Context](https://c4model.com/diagrams/system-context),
[C4 notation](https://c4model.com/diagrams/notation)).

## Scope

In scope:

- Commandary as one local-first command library product.
- CLI user flow as the first implementation path.
- Future visual desktop/interface user flow as a first-class future-facing
  product surface.
- Local filesystem, clipboard, terminal/shell, and project workspaces as
  important local integrations.

Out of scope for this view:

- C4 Component diagrams.
- Implementation modules.
- Storage library choices.
- Desktop framework choices.
- HTTP API, sync API, backend service, plugin API, or OpenAPI contracts.

## Diagram

```mermaid
flowchart LR
    developer["Developer / user"]
    cliFlow["CLI user flow\n(first implementation path)"]
    desktopFlow["Future visual desktop/interface user flow\n(first-class future-facing surface)"]

    commandary["Commandary\nLocal-first command library"]

    terminal["Terminal / shell"]
    filesystem["Local filesystem"]
    clipboard["Clipboard"]
    workspaces["Project repositories / workspaces"]
    futureSync["Optional future sync/API surfaces\n(out of scope until introduced)"]

    developer --> cliFlow
    developer -. future .-> desktopFlow
    cliFlow --> commandary
    desktopFlow -. future .-> commandary

    commandary --> terminal
    commandary --> filesystem
    commandary --> clipboard
    commandary --> workspaces
    commandary -. deferred .-> futureSync
```

## Legend

| Element | Meaning |
| --- | --- |
| Solid node or line | Expected product interaction for the CLI-first product path. |
| Dotted line | Future-facing or deferred relationship, not an implementation claim. |
| Commandary | The product system boundary. |
| External system | A local or future system outside the Commandary product boundary. |

## Context Notes

- The CLI is the first implementation path because command library workflows
  naturally start in terminal-driven development.
- CLI-first is not CLI-only. The future visual desktop/interface must remain
  visible in architecture as a product surface that should consume the same
  core/domain logic as the CLI.
- Commandary interacts with the terminal/shell only through explicit command
  execution flows. Command execution is risky and must remain user-controlled.
- Local filesystem access is central to local-first storage, import/export,
  diagnostics, and project/workspace context.
- Clipboard access supports copy workflows and must remain separate from run
  workflows.
- Project repositories/workspaces provide context for command organization,
  working directory selection, and environment expectations.

## Intentionally Outside the System Boundary

- Remote sync services, local HTTP daemons, backend APIs, plugin APIs, and
  OpenAPI contracts are outside the current boundary until explicitly
  introduced.
- Package managers, task runners, shells, editors, and terminals are external
  tools Commandary may invoke or integrate with; they are not owned by
  Commandary.
- The future desktop/interface is not claimed to exist today. It is represented
  so architecture decisions do not accidentally make the product CLI-only.
