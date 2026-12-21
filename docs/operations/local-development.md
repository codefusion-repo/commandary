# Local Development and Operations

This document defines stable operational expectations for Commandary local
development. Current implementation tooling uses a pnpm workspace with
TypeScript validation. This file names only commands that exist in the
repository.

The guidance adapts useful principles from
[The Twelve-Factor App](https://12factor.net/) to a local-first CLI and
Desktop application. It does not force Commandary into a SaaS, backend,
or service architecture.

## Twelve-Factor Adaptation

Commandary should adapt Twelve-Factor principles selectively:

| Twelve-Factor principle | Local-first Commandary adaptation |
| --- | --- |
| [Codebase](https://12factor.net/codebase) | Keep one product codebase with clear ownership for shared core/domain logic, CLI and Desktop adapters. |
| [Dependencies](https://12factor.net/dependencies) | Declare and isolate dependencies through the pnpm workspace; do not rely on hidden global project tools. |
| [Config](https://12factor.net/config) | Treat environment variables as runtime inputs that vary by local environment, not as durable product state or committed secrets. |
| [Processes](https://12factor.net/processes) | Keep persistent user data in declared local storage, not hidden process memory. |
| [Logs](https://12factor.net/logs) | Produce useful diagnostic output while preserving redaction and user control over destinations once tooling exists. |
| [Admin processes](https://12factor.net/admin-processes) | Document one-off import, export, migration, and maintenance operations as explicit repeatable procedures when they exist. |

Service-oriented principles such as port binding, process concurrency, release
separation, deployed backing services, and dev/prod parity apply only if
Commandary later introduces service, sync, API, daemon, or backend surfaces.

## Product Operating Model

- Commandary is local-first.
- The CLI and Desktop share the core and the Node storage adapter.
- Desktop and Quick Launcher search and preview a local library. The CLI
  manages its contents. See the [quick start](../../README.md) for a complete
  example using both interfaces.
- Workspace packages are in `packages/core`, `packages/storage-node`,
  `apps/cli`, and `apps/desktop`.
- Current CLI behavior is limited to help/version, explicit storage
  initialization, minimal command add, initialized-library inspection, safe
  command summary listing with safe returned-command metadata summaries,
  workspace-filtered command summary listing, tag-filtered command summary
  listing, environment-filtered command summary listing, safe command id/title
  search with safe returned-command metadata summaries, workspace-filtered
  command id/title search, tag-filtered command id/title search,
  environment-filtered command id/title search, selected command detail show
  with safe metadata detail, minimal command edit, minimal command delete,
  read-only command pack JSON inspection, explicit-path workspace
  create/list/show/edit/delete, explicit-path tag create/list/show/edit/delete,
  explicit-path environment metadata create/list/show/edit/delete,
  explicit-path environment source create/list/show, explicit-path command
  workspace set/clear, explicit-path command tags set/add/remove/clear,
  explicit-path command environment set/clear, explicit-path command
  environment-source set/clear, and unknown-command failure.
- No SaaS, account, remote sync, HTTP API, or backend service is assumed.
- No shell execution, clipboard integration,
  import/export CLI behavior, `docs/api/`, or OpenAPI contract exists.

## Reproducible Setup Principle

Local setup uses the repository's pnpm workspace and package lockfile. Setup
documentation should identify:

- Required runtime versions.
- Required system dependencies.
- Optional dependencies.
- Supported operating systems or shells.
- Where local user data is stored.
- How to reset or migrate local development data without touching unrelated
  user files.

Setup instructions must not rely on undocumented global project tools or
hidden local state.

## Explicit Dependencies

Dependencies are declared by workspace package manifests. Documentation should
explain which dependencies are required for:

- Core/domain logic.
- CLI adapter.
- Node storage adapter.
- Desktop adapter.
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
- Sensitive values should be supplied through hidden runtime prompts, future
  vault references, OS keychains, external secret managers, or environment
  injection when those integrations are designed.
- Passing secrets as command-line arguments should not be the recommended
  normal product path.
- Environment sources that affect command execution must be visible to the
  user before running a command.
- CLI and Desktop flows should consume shared core/domain
  environment handling rules.

## Current Workspace Commands

Install workspace dependencies:

```sh
pnpm install --frozen-lockfile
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

Run TypeScript validation for the shared core package:

```sh
pnpm --filter @commandary/core typecheck
```

Run TypeScript validation for the Node storage adapter package:

```sh
pnpm --filter @commandary/storage-node typecheck
```

Run CLI package tests:

```sh
pnpm --filter @commandary/cli test
```

The CLI package tests include the internal storage foundation helpers. These
helpers use caller-provided storage file paths only and do not select a default
app data directory or environment-variable storage path. The user-facing init,
add, edit, delete, inspect, list, search, show, workspace metadata commands,
tag metadata commands, environment metadata commands, environment source
commands, command workspace association commands, command tags association
commands, command environment association commands, and command environment
source association commands also require explicit caller-provided storage file
paths.

Run shared core package tests:

```sh
pnpm --filter @commandary/core test
```

Run Node storage adapter package tests:

```sh
pnpm --filter @commandary/storage-node test
```

Run the CLI foundation help output:

```sh
pnpm --silent --filter @commandary/cli commandary --help
```

Run the CLI foundation version output:

```sh
pnpm --silent --filter @commandary/cli commandary --version
```

Run the CLI foundation help output through the short daily-use name:

```sh
pnpm --silent --filter @commandary/cli cmdry --help
```

Run the CLI foundation version output through the short daily-use name:

```sh
pnpm --silent --filter @commandary/cli cmdry --version
```

The filtered scripts run in the package directory. Relative CLI paths below
resolve inside `apps/cli`. Use an absolute path when sharing files with Desktop.
Keep personal libraries outside the checkout.

Initialize an empty command library at an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry init ./commandary-library.json
```

The long executable name exposes the same init behavior:

```sh
pnpm --silent --filter @commandary/cli commandary init ./commandary-library.json
```

Add one minimal command to an initialized command library from an explicit
storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry add ./commandary-library.json command:deploy Deploy "pnpm deploy"
```

The long executable name exposes the same add behavior:

```sh
pnpm --silent --filter @commandary/cli commandary add ./commandary-library.json command:deploy Deploy "pnpm deploy"
```

Edit one existing command in an initialized command library from an explicit
storage file path, explicit command id, replacement title, and replacement
command template:

```sh
pnpm --silent --filter @commandary/cli cmdry edit ./commandary-library.json command:deploy "Deploy production" "pnpm deploy production"
```

The long executable name exposes the same edit behavior:

```sh
pnpm --silent --filter @commandary/cli commandary edit ./commandary-library.json command:deploy "Deploy production" "pnpm deploy production"
```

`edit` currently replaces only the selected command's title and command
template. It preserves the command id, unrelated commands, library metadata,
and storage policy, validates the updated command library before saving, and
prints the command id and replacement title on success. It does not print the
command template in normal success output and does not copy, execute, resolve
variables, access the clipboard, or use a default app data directory.

Delete one existing command in an initialized command library from an explicit
storage file path and explicit command id:

```sh
pnpm --silent --filter @commandary/cli cmdry delete ./commandary-library.json command:deploy
```

The long executable name exposes the same delete behavior:

```sh
pnpm --silent --filter @commandary/cli commandary delete ./commandary-library.json command:deploy
```

`delete` removes one command by id. It preserves unrelated commands, library
metadata, and storage policy, validates the updated command library before
saving, and prints the deleted command id on success. It does not print the
command template in normal success output and does not copy, execute, resolve
variables, access the clipboard, use a default app data directory, or read an
environment variable for the storage path.

Create one workspace metadata record in an initialized command library from an
explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry workspace create ./commandary-library.json workspace:api API
```

The long executable name exposes the same workspace create behavior:

```sh
pnpm --silent --filter @commandary/cli commandary workspace create ./commandary-library.json workspace:api API
```

List saved workspace metadata from an initialized command library at an
explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry workspace list ./commandary-library.json
```

Show one saved workspace metadata record from an initialized command library at
an explicit storage file path and explicit workspace id:

```sh
pnpm --silent --filter @commandary/cli cmdry workspace show ./commandary-library.json workspace:api
```

Edit one existing workspace name in an initialized command library from an
explicit storage file path, explicit workspace id, and replacement name:

```sh
pnpm --silent --filter @commandary/cli cmdry workspace edit ./commandary-library.json workspace:api "API Service"
```

Delete one unreferenced workspace metadata record from an initialized command
library at an explicit storage file path and explicit workspace id:

```sh
pnpm --silent --filter @commandary/cli cmdry workspace delete ./commandary-library.json workspace:api
```

The long executable name exposes the same workspace list, show, edit, and
delete behavior through `commandary workspace ...`.

`workspace create` appends a normalized workspace id and name to the existing
workspace collection, validates the updated command library, saves only after
successful validation, and prints the created workspace id and name only.
`workspace list` and `workspace show` are read-only and print safe workspace
metadata only: workspace count or selected workspace id, name, and optional
non-sensitive description. They do not print workspace context. `workspace
edit` updates only the selected workspace name and preserves the workspace id,
description, context, unrelated metadata, and storage policy. `workspace
delete` removes only the selected unreferenced workspace metadata record,
blocks when saved commands reference the workspace, and does not cascade,
force, disassociate, or rewrite command references. Workspace commands do not
print command templates, raw JSON, storage snapshots, secrets, hidden paths,
validation objects, or workspace context.

Set one existing command's workspace association from an initialized command
library at an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry command workspace set ./commandary-library.json command:deploy workspace:api
```

Clear one existing command's workspace association from an initialized command
library at an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry command workspace clear ./commandary-library.json command:deploy
```

The long executable name exposes the same behavior through
`commandary command workspace set ...` and
`commandary command workspace clear ...`.

`command workspace set` requires an explicit storage path, command id, and
workspace id. It plans the association through shared core command metadata
association helpers, fails safely when the command or workspace is missing,
updates only the selected command workspace association, validates the updated
command library, saves only after successful validation, and prints only the
command id and workspace id. `command workspace clear` requires an explicit
storage path and command id, plans through the same shared core behavior,
removes only the selected command workspace association, validates before
saving, and prints only the command id. These commands do not print command
templates, raw environment values, raw environment-source values, raw JSON,
storage snapshots, secrets, hidden paths, validation objects, or unrelated
command details.

Replace one existing command's tag associations from an initialized command
library at an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry command tags set ./commandary-library.json command:deploy tag:deploy tag:api
```

Add tag associations to one existing command:

```sh
pnpm --silent --filter @commandary/cli cmdry command tags add ./commandary-library.json command:deploy tag:ops
```

Remove selected tag associations from one existing command:

```sh
pnpm --silent --filter @commandary/cli cmdry command tags remove ./commandary-library.json command:deploy tag:ops
```

Clear one existing command's tag associations:

```sh
pnpm --silent --filter @commandary/cli cmdry command tags clear ./commandary-library.json command:deploy
```

The long executable name exposes the same behavior through
`commandary command tags set ...`, `commandary command tags add ...`,
`commandary command tags remove ...`, and
`commandary command tags clear ...`.

`command tags set`, `command tags add`, and `command tags remove` require an
explicit storage path, command id, and one or more tag ids. They plan the tag
association change through shared core command metadata association helpers,
fail safely when the command is missing, fail safely when a requested tag is
not present in the library tag collection, reject duplicate normalized
requested tag ids, validate the updated command library before saving, and
print only the command id and requested normalized tag ids. `command tags set`
replaces only the selected command tag association collection. `command tags
add` preserves selected-command tag order and appends new requested tags.
`command tags remove` removes only the selected requested tags and preserves
remaining selected-command tag order. `command tags clear` requires an explicit
storage path and command id, removes only the selected command tag
associations, validates before saving, and prints only the command id. These
commands preserve library tag records and do not print command templates, raw
environment values, raw environment-source values, raw JSON, storage
snapshots, secrets, hidden paths, validation objects, or unrelated command
details.

Set one existing command's environment association from an initialized command
library at an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry command environment set ./commandary-library.json command:deploy environment:staging
```

Clear one existing command's environment association:

```sh
pnpm --silent --filter @commandary/cli cmdry command environment clear ./commandary-library.json command:deploy
```

The long executable name exposes the same behavior through
`commandary command environment set ...` and
`commandary command environment clear ...`.

`command environment set` requires an explicit storage path, command id, and
environment id. It plans the association through shared core command metadata
association helpers, fails safely when the command or environment is missing,
updates only the selected command environment association, validates the
updated command library, saves only after successful validation, and prints
only the command id and environment id. `command environment clear` requires
an explicit storage path and command id, removes only the selected command
environment association, validates before saving, preserves library
environment records, and prints only the command id. These commands do not
print command templates, raw environment values, raw environment-source
values, raw JSON, storage snapshots, secrets, hidden paths, validation objects,
or unrelated command details.

Set one existing command's environment source association from an initialized
command library at an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry command environment-source set ./commandary-library.json command:deploy source:manual
```

Clear one existing command's environment source association:

```sh
pnpm --silent --filter @commandary/cli cmdry command environment-source clear ./commandary-library.json command:deploy
```

The long executable name exposes the same behavior through
`commandary command environment-source set ...` and
`commandary command environment-source clear ...`.

`command environment-source set` requires an explicit storage path, command id,
and source id. It plans the association through shared core command metadata
association helpers, fails safely when the command or environment source is
missing, updates only the selected command environment source association,
validates the updated command library, saves only after successful validation,
preserves library environment source records, and prints only the command id
and source id. `command environment-source clear` requires an explicit storage
path and command id, removes only the selected command environment source
association, validates before saving, preserves library environment source
records, and prints only the command id. These commands do not read or resolve
real environment values, do not read env files, and do not print command
templates, raw environment values, raw environment-source values, env file
contents, raw JSON, storage snapshots, secrets, hidden paths, validation
objects, or unrelated command details.

Create one tag metadata record in an initialized command library from an
explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry tag create ./commandary-library.json tag:deploy Deploy
```

The long executable name exposes the same tag create behavior:

```sh
pnpm --silent --filter @commandary/cli commandary tag create ./commandary-library.json tag:deploy Deploy
```

List saved tag metadata from an initialized command library at an explicit
storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry tag list ./commandary-library.json
```

Show one saved tag metadata record from an initialized command library at an
explicit storage file path and explicit tag id:

```sh
pnpm --silent --filter @commandary/cli cmdry tag show ./commandary-library.json tag:deploy
```

Edit one existing tag label in an initialized command library from an explicit
storage file path, explicit tag id, and replacement label:

```sh
pnpm --silent --filter @commandary/cli cmdry tag edit ./commandary-library.json tag:deploy Deployments
```

Delete one unreferenced tag metadata record from an initialized command library
at an explicit storage file path and explicit tag id:

```sh
pnpm --silent --filter @commandary/cli cmdry tag delete ./commandary-library.json tag:deploy
```

The long executable name exposes the same tag list, show, edit, and delete
behavior through `commandary tag ...`.

`tag create` appends a normalized tag id and label to the existing tag
collection, validates the updated command library, saves only after successful
validation, and prints the created tag id and label only. `tag list` and `tag
show` are read-only and print safe tag metadata only: tag count or selected
tag id, label, and optional non-sensitive description. `tag edit` updates only
the selected tag label and preserves the tag id, description, unrelated
metadata, and storage policy. `tag delete` removes only the selected
unreferenced tag metadata record, blocks when saved commands reference the tag,
and does not cascade, force, disassociate, or rewrite command references. Tag
commands do not print command templates, raw JSON, storage snapshots, secrets,
hidden paths, validation objects, or unrelated command details.

Create one environment metadata record in an initialized command library from
an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry environment create ./commandary-library.json environment:staging Staging
```

The long executable name exposes the same environment create behavior:

```sh
pnpm --silent --filter @commandary/cli commandary environment create ./commandary-library.json environment:staging Staging
```

List saved environment metadata from an initialized command library at an
explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry environment list ./commandary-library.json
```

Show one saved environment metadata record from an initialized command library
at an explicit storage file path and explicit environment id:

```sh
pnpm --silent --filter @commandary/cli cmdry environment show ./commandary-library.json environment:staging
```

Edit one existing environment name in an initialized command library from an
explicit storage file path, explicit environment id, and replacement name:

```sh
pnpm --silent --filter @commandary/cli cmdry environment edit ./commandary-library.json environment:staging Staging
```

Delete one unreferenced environment metadata record from an initialized command
library at an explicit storage file path and explicit environment id:

```sh
pnpm --silent --filter @commandary/cli cmdry environment delete ./commandary-library.json environment:staging
```

The long executable name exposes the same environment list, show, edit, and
delete behavior through `commandary environment ...`.

Create one environment source record in an initialized command library from an
explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry environment source create ./commandary-library.json source:cliapi custom "CLI API Source"
```

The long executable name exposes the same environment source create behavior:

```sh
pnpm --silent --filter @commandary/cli commandary environment source create ./commandary-library.json source:cliapi custom "CLI API Source"
```

List saved environment source metadata from an initialized command library at an
explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry environment source list ./commandary-library.json
```

Show one saved environment source record from an initialized command library at an
explicit storage file path and explicit source id:

```sh
pnpm --silent --filter @commandary/cli cmdry environment source show ./commandary-library.json source:cliapi
```

`environment source create` appends a normalized source id, kind, and optional
label to the existing environment source collection, validates the updated
command library, saves only after successful validation, and prints the created
source id, kind, and label only. `environment source list` and
`environment source show` are read-only and print safe environment source metadata
only: source count or selected source id, kind, label, and optional
non-sensitive description. They do not read environment values, env-file
contents, raw storage snapshots, hidden paths, secrets, raw JSON, or unrelated
command details.

`environment create` appends normalized environment metadata to the existing
environment collection, validates the updated command library, saves only
after successful validation, and prints the created environment id and name
only. `environment list` and `environment show` are read-only and print safe
environment metadata only: environment count or selected environment id, name,
kind, optional non-sensitive description, and production-like context only as
advisory metadata. They do not read or print raw environment values or
environment-source values. `environment edit` updates only the selected
environment name and preserves the environment id, kind, description, advisory
metadata fields, unrelated metadata, and storage policy. `environment delete`
removes only the selected unreferenced environment metadata record, blocks
when saved commands reference the environment, and does not cascade, force,
disassociate, or rewrite command references. Environment commands do not print
command templates, raw environment values, environment-source values, raw
JSON, storage snapshots, secrets, hidden paths, validation objects, or
unrelated command details.

Inspect an initialized command library from an explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry inspect ./commandary-library.json
```

The long executable name exposes the same inspect behavior:

```sh
pnpm --silent --filter @commandary/cli commandary inspect ./commandary-library.json
```

`inspect` prints safe summary metadata only. It does not print full command
content, variable values, workspace paths, environment values, raw sensitive
values, or a full JSON snapshot.

List saved command summaries from an initialized command library at an
explicit storage file path:

```sh
pnpm --silent --filter @commandary/cli cmdry list ./commandary-library.json
```

The long executable name exposes the same list behavior:

```sh
pnpm --silent --filter @commandary/cli commandary list ./commandary-library.json
```

List saved command summaries associated with one existing workspace metadata
record:

```sh
pnpm --silent --filter @commandary/cli cmdry list workspace ./commandary-library.json workspace:api
```

The long executable name exposes the same workspace-filtered list behavior:

```sh
pnpm --silent --filter @commandary/cli commandary list workspace ./commandary-library.json workspace:api
```

List saved command summaries associated with one existing tag metadata record:

```sh
pnpm --silent --filter @commandary/cli cmdry list tag ./commandary-library.json tag:deploy
```

The long executable name exposes the same tag-filtered list behavior:

```sh
pnpm --silent --filter @commandary/cli commandary list tag ./commandary-library.json tag:deploy
```

List saved command summaries associated with one existing environment metadata
record:

```sh
pnpm --silent --filter @commandary/cli cmdry list environment ./commandary-library.json environment:production
```

The long executable name exposes the same environment-filtered list behavior:

```sh
pnpm --silent --filter @commandary/cli commandary list environment ./commandary-library.json environment:production
```

`list` prints safe command summaries only. It includes the command count and
one command id/title line per command, followed by deterministic safe metadata
summary lines for that returned command. Commands without metadata print
`Metadata: none`. Commands with metadata may print workspace id and safe
workspace name, tag ids and safe tag labels, environment id/name/kind with
production-like advisory context, and environment source id/kind with a safe
source label. It does not print command templates, variables, defaults,
environment values, secret references, raw sensitive values, workspace paths,
file contents, storage metadata, or a full JSON snapshot.
`list workspace` requires an explicit storage path and workspace id, validates
the workspace id through shared core metadata filtering behavior, fails safely
when the workspace is missing from the command library, preserves stored command
order for returned commands, and remains read-only.
`list tag` requires an explicit storage path and tag id, validates the tag id
through shared core metadata filtering behavior, fails safely when the tag is
missing from the command library, preserves stored command order for returned
commands, and remains read-only.
`list environment` requires an explicit storage path and environment id,
validates the environment id through shared core metadata filtering behavior,
fails safely when the environment is missing from the command library,
preserves stored command order for returned commands, and remains read-only.
Environment-source and multi-filter list subcommands remain unimplemented.

Search saved command summaries from an initialized command library at an
explicit storage file path with an explicit query:

```sh
pnpm --silent --filter @commandary/cli cmdry search ./commandary-library.json deploy
```

The long executable name exposes the same search behavior:

```sh
pnpm --silent --filter @commandary/cli commandary search ./commandary-library.json deploy
```

Search saved command summaries associated with one existing workspace metadata
record while keeping the query explicit:

```sh
pnpm --silent --filter @commandary/cli cmdry search workspace ./commandary-library.json workspace:api deploy
```

The long executable name exposes the same workspace-filtered search behavior:

```sh
pnpm --silent --filter @commandary/cli commandary search workspace ./commandary-library.json workspace:api deploy
```

Search saved command summaries associated with one existing tag metadata record
while keeping the query explicit:

```sh
pnpm --silent --filter @commandary/cli cmdry search tag ./commandary-library.json tag:deploy deploy
```

The long executable name exposes the same tag-filtered search behavior:

```sh
pnpm --silent --filter @commandary/cli commandary search tag ./commandary-library.json tag:deploy deploy
```

Search saved command summaries associated with one existing environment
metadata record while keeping the query explicit:

```sh
pnpm --silent --filter @commandary/cli cmdry search environment ./commandary-library.json environment:production deploy
```

The long executable name exposes the same environment-filtered search behavior:

```sh
pnpm --silent --filter @commandary/cli commandary search environment ./commandary-library.json environment:production deploy
```

`search` matches command id and title only with a case-insensitive substring
match. It trims the query for matching, preserves stored command order, and
prints safe command summaries only: match count plus matching command id/title
lines and deterministic safe metadata summary lines for returned commands
only. Commands without metadata print `Metadata: none`. Search metadata
summaries use the same safe output boundary as `list`; metadata fields are not
searched by this workflow. It does not print command templates, variables,
defaults, environment values, secret references, raw sensitive values,
workspace paths, file contents, storage metadata, or a full JSON snapshot. It
does not copy, execute, resolve variables, access the clipboard, or use a
default app data directory.
`search workspace` requires an explicit storage path, workspace id, and query;
applies the workspace filter to returned commands; preserves the same command
id/title query semantics and result ordering; and remains read-only. It does
not search command templates or metadata fields.
`search tag` requires an explicit storage path, tag id, and query; applies the
tag filter to returned commands; preserves the same command id/title query
semantics and result ordering; and remains read-only. It does not search
command templates or metadata fields.
`search environment` requires an explicit storage path, environment id, and
query; applies the environment filter to returned commands; preserves the same
command id/title query semantics and result ordering; and remains read-only.
It does not search command templates, environment names, production-like
metadata, environment-source labels, or other metadata fields.
Environment-source and multi-filter search subcommands remain unimplemented.

Show one saved command from an initialized command library at an explicit
storage file path and explicit command id:

```sh
pnpm --silent --filter @commandary/cli cmdry show ./commandary-library.json command:deploy
```

The long executable name exposes the same show behavior:

```sh
pnpm --silent --filter @commandary/cli commandary show ./commandary-library.json command:deploy
```

`show` prints one selected command only. It includes the command id, title,
command template, and deterministic safe selected-command metadata detail.
Commands without metadata print `Metadata: none`. Commands with metadata may
print selected workspace id and safe workspace name, tag ids and labels,
environment id/name/kind with production-like advisory context, and environment
source id/kind with a safe source label. Environment and source metadata is
display context only; `show` does not enforce run safety or read or resolve
environment/source values. It does not copy, execute, resolve variables, access
the clipboard, print unrelated commands, print variable/default metadata, print
raw environment values, print raw environment-source values, print env file
contents, print secret references, print raw sensitive values, print storage
metadata, or print a full JSON snapshot.

Inspect one command pack JSON file from an explicit pack path:

```sh
pnpm --silent --filter @commandary/cli cmdry pack inspect ./commandary-pack.json
```

The long executable name exposes the same pack inspect behavior:

```sh
pnpm --silent --filter @commandary/cli commandary pack inspect ./commandary-pack.json
```

`pack inspect` loads only the explicit command pack JSON file path and prints a
safe load, parse, and validation summary. It delegates file loading to the Node
storage adapter and command pack parsing/validation to shared core. It does not
print raw file contents, raw JSON, command templates, variable defaults,
environment values, secret references, raw sensitive values, storage metadata,
or full validation objects. It does not install, add, copy, run, import,
export, execute, mutate command pack files, mutate command-library storage,
select a default app data directory, or read an environment variable for pack
path discovery.

`add` requires an initialized storage file and currently supports minimal
command id, title, and command template input only. Normal add success output
prints the command id and title, not the command template.

`init`, `add`, `edit`, `delete`, `inspect`, `list`, `list workspace`,
`list tag`, `list environment`, `search`, `search workspace`, `search tag`,
`search environment`, `show`,
`workspace` subcommands, `tag` subcommands, `environment` subcommands,
`command workspace` subcommands, `command tags` subcommands, and `command
environment` subcommands, and `command environment-source` subcommands do not
select a default app data directory or read an environment variable for the
storage path.
`init` does not overwrite an existing storage file. Other pack workflows,
top-level environment-source CLI commands, environment-source metadata
list/search filters, multi-filter behavior, add/edit metadata collection,
metadata import/export CLI behavior, copy/run, shell execution, clipboard
integration, process environment discovery, env file reading, secrets vault
behavior, backend/API, OpenAPI, package
publication, and releases are not implemented yet.

Build Desktop, then run its native smoke test in a graphical session with
Electron installed. The test creates a temporary library using the CLI.

```sh
pnpm --filter @commandary/desktop build
pnpm --filter @commandary/desktop test:window
```

The CLI help output must not advertise unimplemented product commands such as
copy, run, import, export, unsupported pack workflows, or secret.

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

Shared storage contracts and a Node JSON file storage adapter exist.
Operational documentation for storage should preserve these boundaries:

- The Node storage adapter uses explicit caller-provided file paths.
- The CLI takes an explicit path. When started without a path, Desktop
  creates `library.json` in Electron's user data directory only if absent.
  Opening a library by path never initializes or replaces it.
- Keep backups and treat JSON files as plaintext.
- JSON is local persistence serialization for the Node adapter only.
- Storage JSON is not the import/export format, sync format, public API
  format, OpenAPI contract, or plugin format.
- The current user-facing init workflow writes an empty versioned snapshot to
  the explicit file path supplied by the caller.
- The current user-facing add workflow reads an initialized snapshot from the
  explicit file path supplied by the caller, appends one minimal command, and
  saves the updated valid snapshot back to that path.
- The current user-facing edit workflow reads an initialized snapshot from the
  explicit file path supplied by the caller, replaces the selected command's
  title and command template, validates the updated command library, and saves
  the updated valid snapshot back to that path.
- The current user-facing delete workflow reads an initialized snapshot from
  the explicit file path supplied by the caller, removes the selected command
  id, validates the updated command library, and saves the updated valid
  snapshot back to that path.
- The current user-facing workspace create workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, appends one
  validated workspace metadata record, validates the updated command library,
  and saves the updated valid snapshot back to that path.
- The current user-facing workspace list workflow reads an initialized
  snapshot from the explicit file path supplied by the caller and prints safe
  workspace summaries only.
- The current user-facing workspace show workflow reads an initialized
  snapshot from the explicit file path supplied by the caller and prints safe
  selected workspace detail only.
- The current user-facing workspace edit workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, updates only
  the selected workspace name, validates the updated command library, and saves
  the updated valid snapshot back to that path.
- The current user-facing workspace delete workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, removes one
  unreferenced workspace metadata record, validates the updated command
  library, and saves the updated valid snapshot back to that path.
- The current user-facing command workspace set workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, plans the
  workspace association through shared core behavior, updates only the selected
  command workspace association, validates the updated command library, and
  saves the updated valid snapshot back to that path.
- The current user-facing command workspace clear workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, plans the
  workspace disassociation through shared core behavior, removes only the
  selected command workspace association, validates the updated command
  library, and saves the updated valid snapshot back to that path.
- The current user-facing command tags set workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, plans the tag
  association replacement through shared core behavior, replaces only the
  selected command tag associations, validates the updated command library, and
  saves the updated valid snapshot back to that path.
- The current user-facing command tags add workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, plans the tag
  association addition through shared core behavior, appends only requested new
  tags to the selected command, validates the updated command library, and
  saves the updated valid snapshot back to that path.
- The current user-facing command tags remove workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, plans the tag
  association removal through shared core behavior, removes only requested tags
  from the selected command, validates the updated command library, and saves
  the updated valid snapshot back to that path.
- The current user-facing command tags clear workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, plans the tag
  disassociation through shared core behavior, removes only the selected
  command tag associations, validates the updated command library, and saves
  the updated valid snapshot back to that path.
- The current user-facing command environment set workflow reads an
  initialized snapshot from the explicit file path supplied by the caller,
  plans the environment association through shared core behavior, updates only
  the selected command environment association, validates the updated command
  library, and saves the updated valid snapshot back to that path.
- The current user-facing command environment clear workflow reads an
  initialized snapshot from the explicit file path supplied by the caller,
  plans the environment disassociation through shared core behavior, removes
  only the selected command environment association, validates the updated
  command library, and saves the updated valid snapshot back to that path.
- The current user-facing command environment-source set workflow reads an
  initialized snapshot from the explicit file path supplied by the caller,
  plans the environment source association through shared core behavior,
  updates only the selected command environment source association, validates
  the updated command library, and saves the updated valid snapshot back to
  that path.
- The current user-facing command environment-source clear workflow reads an
  initialized snapshot from the explicit file path supplied by the caller,
  plans the environment source disassociation through shared core behavior,
  removes only the selected command environment source association, validates
  the updated command library, and saves the updated valid snapshot back to
  that path.
- The current user-facing tag create workflow reads an initialized snapshot
  from the explicit file path supplied by the caller, appends one validated tag
  metadata record, validates the updated command library, and saves the updated
  valid snapshot back to that path.
- The current user-facing tag list workflow reads an initialized snapshot from
  the explicit file path supplied by the caller and prints safe tag summaries
  only.
- The current user-facing tag show workflow reads an initialized snapshot from
  the explicit file path supplied by the caller and prints safe selected tag
  detail only.
- The current user-facing tag edit workflow reads an initialized snapshot from
  the explicit file path supplied by the caller, updates only the selected tag
  label, validates the updated command library, and saves the updated valid
  snapshot back to that path.
- The current user-facing tag delete workflow reads an initialized snapshot
  from the explicit file path supplied by the caller, removes one unreferenced
  tag metadata record, validates the updated command library, and saves the
  updated valid snapshot back to that path.
- The current user-facing environment create workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, appends one
  validated environment metadata record, validates the updated command library,
  and saves the updated valid snapshot back to that path.
- The current user-facing environment list workflow reads an initialized
  snapshot from the explicit file path supplied by the caller and prints safe
  environment summaries only.
- The current user-facing environment show workflow reads an initialized
  snapshot from the explicit file path supplied by the caller and prints safe
  selected environment detail only.
- The current user-facing environment edit workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, updates only
  the selected environment name, validates the updated command library, and
  saves the updated valid snapshot back to that path.
- The current user-facing environment delete workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, removes one
  unreferenced environment metadata record, validates the updated command
  library, and saves the updated valid snapshot back to that path.
- The current user-facing inspect workflow reads an initialized snapshot from
  the explicit file path supplied by the caller and prints safe summary
  metadata only.
- The current user-facing list workflow reads an initialized snapshot from the
  explicit file path supplied by the caller and prints safe command summaries
  with safe returned-command metadata summary lines only.
- The current user-facing list workspace workflow reads an initialized snapshot
  from the explicit file path supplied by the caller, validates one existing
  workspace id through shared core metadata filtering behavior, remains
  read-only, and prints safe returned-command metadata summary lines only for
  commands associated with that workspace.
- The current user-facing list tag workflow reads an initialized snapshot from
  the explicit file path supplied by the caller, validates one existing tag id
  through shared core metadata filtering behavior, remains read-only, and
  prints safe returned-command metadata summary lines only for commands
  associated with that tag.
- The current user-facing list environment workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, validates one
  existing environment id through shared core metadata filtering behavior,
  remains read-only, and prints safe returned-command metadata summary lines
  only for commands associated with that environment.
- The current user-facing search workflow reads an initialized snapshot from
  the explicit file path supplied by the caller and prints safe command
  id/title search summaries with safe returned-command metadata summary lines
  only.
- The current user-facing search workspace workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, validates one
  existing workspace id through shared core metadata filtering behavior,
  preserves explicit command id/title query matching, remains read-only, and
  prints safe returned-command metadata summary lines only for commands that
  match both the workspace filter and query.
- The current user-facing search tag workflow reads an initialized snapshot
  from the explicit file path supplied by the caller, validates one existing
  tag id through shared core metadata filtering behavior, preserves explicit
  command id/title query matching, remains read-only, and prints safe
  returned-command metadata summary lines only for commands that match both the
  tag filter and query.
- The current user-facing search environment workflow reads an initialized
  snapshot from the explicit file path supplied by the caller, validates one
  existing environment id through shared core metadata filtering behavior,
  preserves explicit command id/title query matching, remains read-only, and
  prints safe returned-command metadata summary lines only for commands that
  match both the environment filter and query.
- The current user-facing show workflow reads an initialized snapshot from the
  explicit file path supplied by the caller and prints one selected command's
  id, title, command template, and safe selected-command metadata detail only.
- File permissions or access expectations should be expanded when additional
  user-facing storage workflows exist.
- Migration procedures should be documented when real migrations exist.
- Recovery behavior for invalid data should be documented when user-facing
  recovery procedures exist.
- Storage files remain sensitive because they may contain command text,
  workspace paths, metadata, variable defaults, sensitivity markers, and
  safety metadata.

Migrations must be explicit, reversible where practical, and scoped to
Commandary-owned local data.

## Import and Export Expectations

Import/export operations should be repeatable and explicit:

- Use the shared core portable bundle contract; do not treat storage JSON as
  the import/export format.
- Validate imported structure before changing local storage.
- Plan imports before apply.
- Keep import planning non-mutating and non-executing.
- Preserve safety metadata and sensitivity markers.
- Avoid executing anything during import.
- Make export content and sensitivity implications clear to the user.
- Warn that exported or synced command libraries can expose sensitive command
  text, paths, metadata, or variable defaults.
- Do not document CLI import/export commands until they exist.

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
- Desktop and Quick Launcher behavior matches the implementation.
- Shared core/domain boundary is documented for CLI and Desktop.

Automated Markdown or link validation may be introduced later only when
documentation volume and project tooling justify it.
