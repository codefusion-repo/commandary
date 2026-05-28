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
- Assisted command UX as the product direction: prompts, choices, defaults,
  dynamic options where scoped, redacted previews, warnings, and
  confirmations.
- CLI user flow as the first implementation path.
- Future visual desktop/interface user flow as a first-class future-facing
  product surface.
- Local filesystem, clipboard, terminal/shell, and project workspaces as
  important local integrations.
- Current implementation facts that affect the product boundary:
  `packages/core`, `packages/storage-node`, and `apps/cli` exist; CLI
  foundation behavior is limited to help/version and unknown-command failure.

Out of scope for this view:

- C4 Component diagrams.
- Detailed implementation modules.
- Desktop framework choices.
- HTTP API, sync API, backend service, plugin API, or OpenAPI contracts.
- Product CLI commands, shell execution, clipboard integration, storage CLI
  behavior, import/export CLI behavior, secrets vault implementation, command
  pack implementation, dynamic selection adapters, and desktop/interface
  implementation.

## Diagram

```mermaid
flowchart LR
    developer["Developer / user"]
    cliFlow["CLI user flow\n(first implementation path)"]
    desktopFlow["Future visual desktop/interface user flow\n(first-class future-facing surface)"]

    commandary["Commandary\nLocal-first assisted command library"]

    terminal["Terminal / shell"]
    filesystem["Local filesystem"]
    clipboard["Clipboard"]
    workspaces["Project repositories / workspaces"]

    developer --> cliFlow
    developer -. future .-> desktopFlow
    cliFlow --> commandary
    desktopFlow -. future .-> commandary

    commandary -. future product commands .-> terminal
    commandary --> filesystem
    commandary -. future copy commands .-> clipboard
    commandary --> workspaces
```

## Legend

| Element | Meaning |
| --- | --- |
| Solid node or line | Existing product boundary or local integration that can be described without claiming unimplemented product commands. |
| Dotted line | Future-facing or deferred relationship, not an implementation claim. |
| Commandary | The product system boundary. |
| External system | A local or future system outside the Commandary product boundary. |

## Context Notes

- The CLI is the first implementation path because command library workflows
  naturally start in terminal-driven development.
- Normal future CLI product flows should be no-flags-first. Standard
  help/version flags may remain, but product workflows should guide users
  through prompts, choices, defaults, redacted previews, warnings, and
  confirmations.
- CLI-first is not CLI-only. The future visual desktop/interface must remain
  visible in architecture as a product surface that should consume the same
  core/domain logic as the CLI.
- The current CLI foundation supports help/version and unknown-command failure
  only. It does not execute commands, use the clipboard, prompt, call storage,
  or call import/export behavior.
- Future Commandary command execution must interact with the terminal/shell
  only through explicit command execution flows. Command execution is risky
  and must remain user-controlled.
- Future secrets vault, command pack, and dynamic selection behavior remain
  inside the local product boundary only when separately implemented. They do
  not imply backend, sync, API, plugin, or marketplace scope.
- Local filesystem access is central to local-first storage, import/export,
  diagnostics, and project/workspace context. The implemented Node storage
  adapter uses explicit caller-provided file paths.
- Clipboard access supports future copy workflows and must remain separate
  from run workflows.
- Project repositories/workspaces provide context for command organization,
  working directory selection, and environment expectations.

## Intentionally Outside the System Boundary

- Remote sync services, local HTTP daemons, backend APIs, plugin APIs, and
  OpenAPI contracts do not exist and are outside the current boundary until
  explicitly introduced.
- Command pack registries, marketplaces, external secret managers, OS
  keychains, and dynamic selection inspection adapters are not current
  external integrations.
- Package managers, task runners, shells, editors, and terminals are external
  tools Commandary may invoke or integrate with; they are not owned by
  Commandary.
- The future desktop/interface is not claimed to exist today. It is represented
  so architecture decisions do not accidentally make the product CLI-only.
