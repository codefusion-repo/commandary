# Local Development and Operations

This document defines stable operational expectations for Commandary local
development. Current implementation tooling uses a pnpm workspace with
TypeScript validation. This file names only commands that exist in the
repository.

The guidance adapts useful principles from
[The Twelve-Factor App](https://12factor.net/) to a local-first CLI and future
desktop/interface product. It does not force Commandary into a SaaS, backend,
or service architecture.

## Twelve-Factor Adaptation

Commandary should adapt Twelve-Factor principles selectively:

| Twelve-Factor principle | Local-first Commandary adaptation |
| --- | --- |
| [Codebase](https://12factor.net/codebase) | Keep one product codebase with clear ownership for shared core/domain logic, CLI, and future desktop/interface adapters. |
| [Dependencies](https://12factor.net/dependencies) | Declare and isolate dependencies once implementation tooling exists; do not rely on hidden global tools. |
| [Config](https://12factor.net/config) | Treat environment variables as runtime inputs that vary by local environment, not as durable product state or committed secrets. |
| [Processes](https://12factor.net/processes) | Keep persistent user data in declared local storage, not hidden process memory. |
| [Logs](https://12factor.net/logs) | Produce useful diagnostic output while preserving redaction and user control over destinations once tooling exists. |
| [Admin processes](https://12factor.net/admin-processes) | Document one-off import, export, migration, and maintenance operations as explicit repeatable procedures when they exist. |

Service-oriented principles such as port binding, process concurrency, release
separation, deployed backing services, and dev/prod parity apply only if
Commandary later introduces service, sync, API, daemon, or backend surfaces.

## Product Operating Model

- Commandary is local-first.
- CLI-first is implementation sequencing, not CLI-only architecture.
- A future visual desktop/interface remains part of the product architecture.
- Shared core/domain logic should serve CLI and future desktop/interface
  adapters.
- No SaaS, account, remote sync, HTTP API, or backend service is assumed.

## Reproducible Setup Principle

Local setup should become reproducible once implementation tooling is selected.
Future setup documentation should identify:

- Required runtime versions.
- Required system dependencies.
- Optional dependencies.
- Supported operating systems or shells.
- Where local user data is stored.
- How to reset or migrate local development data without touching unrelated
  user files.

Setup instructions must not rely on undocumented global tools or hidden local
state.

## Explicit Dependencies

Dependencies should be declared by the selected implementation tooling once it
exists. Documentation should explain which dependencies are required for:

- Core/domain logic.
- CLI adapter.
- Future desktop/interface adapter.
- Tests and validation.
- Import/export handling.
- Packaging or distribution, once selected.

Do not add package files, dependency manifests, or tooling only to satisfy this
documentation file.

## Environment Variable Policy

- Environment variables are runtime inputs and configuration, not a place to
  store durable product state.
- Secrets must not be committed to the repository, documentation, examples,
  fixtures, or sample command libraries.
- Sensitive values should be supplied through runtime prompts, OS keychains,
  external secret managers, or environment injection when those integrations
  are designed.
- Environment sources that affect command execution must be visible to the
  user before running a command.
- CLI and future desktop/interface flows should consume shared core/domain
  environment handling rules.

## Current Workspace Commands

Install workspace dependencies:

```sh
pnpm install
```

Run TypeScript validation across workspace packages:

```sh
pnpm typecheck
```

Run tests across workspace packages:

```sh
pnpm test
```

Run TypeScript validation for the CLI package:

```sh
pnpm --filter @commandary/cli typecheck
```

Run CLI package tests:

```sh
pnpm --filter @commandary/cli test
```

Run the CLI foundation help output:

```sh
pnpm --silent --filter @commandary/cli commandary --help
```

Run the CLI foundation version output:

```sh
pnpm --silent --filter @commandary/cli commandary --version
```

No build command is currently defined.

## Validation Command Expectations

Operational docs should name the actual validation commands for:

- Unit tests.
- Integration tests, if present.
- Documentation checks, if introduced.
- Security or dependency checks, if introduced.
- Build or packaging checks, if applicable.

For validation categories that do not have tooling yet, do not invent
commands. Manual documentation validation remains sufficient for
documentation-only checks until dedicated tooling is introduced.

## Local Storage and Migration Expectations

Local storage behavior should be documented once selected:

- Storage location.
- Data format.
- File permissions or access expectations.
- Backup expectations.
- Migration procedure.
- Recovery behavior when data is invalid.
- Handling of sensitive variables and command definitions.

Migrations must be explicit, reversible where practical, and scoped to
Commandary-owned local data.

## Import and Export Expectations

Import/export operations should be repeatable and explicit:

- Define accepted import formats.
- Validate imported structure before changing local storage.
- Preserve safety metadata and sensitivity markers.
- Avoid executing anything during import.
- Make export content and sensitivity implications clear to the user.
- Warn that exported or synced command libraries can expose sensitive command
  text, paths, metadata, or variable defaults.

## Diagnostics and Logging Expectations

- Diagnostics should help explain validation, import/export, storage, and
  execution behavior.
- Logs should prefer stable event names and useful metadata.
- Sensitive values and hidden environment values must be redacted or omitted.
- Log destinations should be documented once tooling exists.
- Diagnostic mode should not silently weaken security or redaction behavior.

## One-Off Maintenance Command Principles

When maintenance commands exist, document them as repeatable operations:

- State purpose and scope.
- State expected local data touched.
- State preconditions.
- State rollback or recovery guidance where practical.
- Require explicit confirmation for destructive maintenance actions.

Do not store one-time output, branch state, PR state, validation results, or
release readiness in durable operations docs.

## Documentation Validation Expectations

Manual validation for fixed documentation should check:

- Markdown links.
- Heading structure.
- Source citations.
- Absence of live traceability.
- Absence of roadmap state.
- Absence of API docs.
- Absence of implementation code.
- Absence of package files, CI, link checkers, or other tooling.
- CLI-first language does not become CLI-only architecture.
- Future desktop/interface is represented as a first-class future-facing
  product surface.
- Shared core/domain boundary is documented for CLI and future
  desktop/interface behavior.

Automated Markdown or link validation may be introduced later only when
documentation volume and project tooling justify it.
