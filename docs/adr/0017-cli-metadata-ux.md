# ADR 0017: CLI Metadata UX

## Status

Accepted

## Context

Commandary needs workspace, tag, environment metadata, and environment source
UX decisions before implementing Cycle 3 metadata behavior. The decision must
preserve local-first explicit storage, no-flags-first normal flows, safe output,
shared core/domain ownership, and future visual adapter reuse.

The source basis is `docs/product/product-specification.md`, ADR 0001, ADR
0002, ADR 0003, ADR 0008, ADR 0009, ADR 0010, ADR 0012, ADR 0015,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`,
`docs/validation/manual-validation-plan.md`, the roadmap planning context, and
the current shared core/domain, validation, storage, storage-node, CLI, and CLI
test implementations.

The current CLI uses explicit positional storage paths for implemented storage
and command CRUD flows. Current core/domain already models workspaces, tags,
environment metadata, environment sources, command associations, validation
results, safety metadata, storage snapshots, and adapter-neutral validation
helpers. Current CLI list/search output intentionally prints command summaries
only, and `show` prints selected command details only.

This ADR defines the future CLI metadata UX contract. It does not implement
runtime behavior.

## Decision

Workspace, tag, and environment metadata management uses top-level noun command
families with short subcommands:

```text
cmdry workspace create <storage-path> <workspace-id> <name>
cmdry workspace list <storage-path>
cmdry workspace show <storage-path> <workspace-id>
cmdry workspace edit <storage-path> <workspace-id> <name>
cmdry workspace delete <storage-path> <workspace-id>

cmdry tag create <storage-path> <tag-id> <label>
cmdry tag list <storage-path>
cmdry tag show <storage-path> <tag-id>
cmdry tag edit <storage-path> <tag-id> <label>
cmdry tag delete <storage-path> <tag-id>

cmdry environment create <storage-path> <environment-id> <name>
cmdry environment list <storage-path>
cmdry environment show <storage-path> <environment-id>
cmdry environment edit <storage-path> <environment-id> <name>
cmdry environment delete <storage-path> <environment-id>
```

The `workspace`, `tag`, and `environment` families are top-level product
commands because they are first-class user intents. The create/edit shapes are
intentionally small. Optional descriptions, workspace context, production-like
markers, source details, and richer metadata should be handled by later guided
flows or narrowly scoped subcommands, not by long flag chains.

Environment metadata and environment source remain separate concepts.
Environment metadata describes intended command context such as local,
development, staging, production, test, or a custom context. It is safe
organization and safety context, not real environment variable content.
Environment source describes where values that affect a command come from. It
must never imply that Commandary has read hidden process environment values,
environment files, secrets, or local configuration unless that integration has
been separately implemented and authorized.

Environment source UX is grouped under the environment command family:

```text
cmdry environment source create <storage-path> <source-id> <kind> <label>
cmdry environment source list <storage-path>
cmdry environment source show <storage-path> <source-id>
```

The initial source management foundation should be create/list/show only unless
a later issue explicitly scopes edit/delete and referential integrity for
source references. Supported source kinds should remain aligned with shared
core/domain values such as `unspecified`, `user-provided`,
`local-environment`, `environment-file`, and `custom`. Source records must not
store raw environment values.

Command metadata association should use dedicated command-association
subcommands first:

```text
cmdry command workspace set <storage-path> <command-id> <workspace-id>
cmdry command workspace clear <storage-path> <command-id>

cmdry command tags set <storage-path> <command-id> <tag-id>...
cmdry command tags add <storage-path> <command-id> <tag-id>...
cmdry command tags remove <storage-path> <command-id> <tag-id>...
cmdry command tags clear <storage-path> <command-id>

cmdry command environment set <storage-path> <command-id> <environment-id>
cmdry command environment clear <storage-path> <command-id>

cmdry command environment-source set <storage-path> <command-id> <source-id>
cmdry command environment-source clear <storage-path> <command-id>
```

Future guided `add` and `edit` flows may collect the same metadata associations
after the base command data is known, but the shared association behavior must
be core/domain behavior consumed by both direct subcommands and guided flows.
The existing minimal `add` and `edit` positional shapes should not be expanded
with workspace, tag, environment, source, variable, safety, or secret
positionals.

List and search metadata filtering should use no-flags-first subcommands for
the initial implementation:

```text
cmdry list <storage-path>
cmdry list workspace <storage-path> <workspace-id>
cmdry list tag <storage-path> <tag-id>
cmdry list environment <storage-path> <environment-id>

cmdry search <storage-path> <query>
cmdry search workspace <storage-path> <workspace-id> <query>
cmdry search tag <storage-path> <tag-id> <query>
cmdry search environment <storage-path> <environment-id> <query>
```

The first metadata filtering implementation should support one metadata filter
per invocation. Multi-filter boolean logic, saved filters, advanced query
syntax, and automation-oriented flags are deferred until separately designed.
Search should continue to require an explicit query and should match only
approved safe fields. It must not search command templates, environment values,
raw file contents, storage snapshots, secrets, or hidden local paths unless a
future issue explicitly broadens the safe search contract.

Safe metadata output rules:

- `list` and `search` may print command id, title, and compact metadata
  summaries such as workspace id/name, tag ids/labels, and environment
  id/name when those fields pass shared validation and normalization.
- `list` and `search` must not print command templates, variables, defaults,
  environment values, raw source values, secret references or aliases marked
  sensitive, storage metadata, raw JSON, validation objects, hidden local paths,
  command pack internals, or unrelated command details.
- `show` may print the selected command template because command detail show is
  an explicit command-inspection action, but metadata additions to `show` must
  remain bounded to the selected command.
- `show` may print selected-command metadata ids, names, labels, baseline vs
  custom environment kind, and source kind. It must not print raw environment
  values, hidden environment reads, full environment-file content, raw secret
  values, sensitive aliases, full storage snapshots, or unrelated command
  metadata.
- Metadata management `show` commands may print the selected metadata record's
  safe id, name or label, kind, and non-sensitive description. Workspace
  context and source labels must be treated as potentially sensitive local
  context; if later commands print them, the command must be explicit about
  inspecting that one metadata record and must not print file contents or
  hidden values.
- Validation and storage failures should print stable issue/error codes and
  concise messages, not full validation objects or raw invalid input.

Metadata delete must preserve referential integrity. Deleting a workspace, tag,
environment metadata record, or managed environment source must fail when any
command references it. The user must first remove or replace associations with
explicit association commands or a later guided flow. Destructive cascade,
force flags, implicit disassociation, and silent reference rewriting are
rejected for the foundation. Editing a metadata record must not change its id;
renaming ids is a separate create/reassociate/delete sequence unless a later
core migration plan explicitly supports safe id renames.

Metadata ids are user-facing identifiers and must be validated and normalized
in shared core/domain logic before storage mutation:

- Trim surrounding whitespace before validation.
- Reject blank ids, ids with control characters, path separators, shell
  metacharacters, whitespace, or raw JSON-like structures.
- Use lowercase ASCII slug segments with `-`, `_`, and `:` as the preferred
  normalized form.
- Preserve stable namespace prefixes such as `workspace:`, `tag:`,
  `environment:`, and `source:` where the model requires disambiguation.
- Detect collisions after normalization.
- Treat baseline environment names as canonical ids for local, development,
  staging, production, and test. Custom environment ids must not collide with
  baseline ids after normalization.
- Keep ids safe enough to print in normal summaries, while still warning users
  that ids and labels should not contain secrets.

Production-like environment metadata is advisory safety context. Baseline
`production` and custom production-like ids or names should contribute to a
shared core/domain safety signal for future copy/run preparation. Future run
flows must require deliberate confirmation when production context is declared
or inferable. This metadata must not execute commands, read environment values,
or claim that Commandary can prove a command is or is not production-affecting.

Future visual interfaces must consume the same core/domain behavior for
metadata validation, normalization, association planning, referential integrity,
filtering, safe view models, redaction, and production-like safety context.
Visual adapters must not parse CLI output as their data contract and must not
duplicate CLI-only validation or safety logic.

## Validation Expectations

Future implementation issues that apply this ADR should include tests for:

- core metadata id normalization, rejected id formats, and post-normalization
  collision detection
- workspace, tag, environment metadata, and environment source validation
- baseline environment canonical handling and custom environment collision
  handling
- production-like environment metadata safety signals as advisory result data
- command-to-metadata association planning, replacement, clearing, and missing
  target failures
- referential integrity failures for metadata delete while commands still
  reference the selected metadata record
- safe list/search metadata summaries that do not print command templates,
  raw values, storage metadata, full validation objects, or unrelated command
  details
- safe show metadata details that are limited to the selected command or
  selected metadata record
- list/search metadata filter subcommands, including unsupported filter
  combinations and missing/blank positional input
- preservation of explicit storage path behavior, no default app data
  directory, no environment-variable storage path discovery, no shell
  execution, no clipboard access, no command pack add/apply, and no import or
  export behavior
- future visual adapter consumption through shared core/domain behavior rather
  than CLI output parsing or duplicated validation logic

Validation reports belong in the active issue, pull request, review, or
terminal report, not in this ADR.

## Out of Scope

This decision does not implement runtime behavior, CLI routing, parser
behavior, command handlers, storage behavior, core validation behavior, shell
execution, clipboard behavior, command pack add/install/apply, import/export
CLI behavior, copy/run behavior, secrets vault behavior, backend/API/sync,
plugins, OpenAPI, `docs/api/`, desktop/interface implementation, CI/workflow
automation, package publication, release behavior, labels, milestones,
settings, tags, or releases.

## Future Implementation Issue Map

Implement Cycle 3 in this dependency order:

1. `[Core] Harden metadata id validation and normalization`
2. `[Core] Harden workspace validation and normalization`
3. `[Core] Harden tag validation and normalization`
4. `[Core] Harden environment metadata validation and production-like detection`
5. `[Core] Harden environment source validation`
6. `[Core] Add metadata referential integrity validation`
7. `[Core] Add command metadata association planning and validation`
8. `[Core] Add safe metadata summary/detail view models`
9. `[Core] Add command metadata filtering helpers`
10. `[CLI] Implement workspace create/list/show/edit/delete foundation`
11. `[CLI] Implement tag create/list/show/edit/delete foundation`
12. `[CLI] Implement environment metadata create/list/show/edit/delete foundation`
13. `[CLI] Implement environment source create/list/show foundation`
14. `[CLI] Implement command workspace association subcommands`
15. `[CLI] Implement command tag association subcommands`
16. `[CLI] Implement command environment association subcommands`
17. `[CLI] Implement command environment-source association subcommands`
18. `[CLI] Extend show with safe metadata detail`
19. `[CLI] Extend list/search with safe metadata summaries`
20. `[CLI] Implement list/search workspace filter subcommands`
21. `[CLI] Implement list/search tag filter subcommands`
22. `[CLI] Implement list/search environment filter subcommands`
23. `[CLI] Add guided add/edit metadata collection after direct association behavior exists`
24. `[Docs] Update product, operations, and validation docs for implemented metadata behavior`

The map is an implementation sequence, not evidence that any item is complete.

## Consequences

- Metadata management becomes clear first-class CLI UX without making metadata
  a flag-heavy option layer.
- Explicit storage paths remain visible until a future storage UX decision
  changes that product boundary.
- Association subcommands keep `add` and `edit` small while leaving room for
  later guided flows.
- One-filter list/search commands keep the initial implementation testable and
  avoid early query language design.
- Blocking metadata deletion on references is safer than cascade behavior, but
  users need an extra disassociation step.
- Id normalization becomes a core/domain responsibility and may require
  migration or compatibility decisions for existing loose ids before broader
  metadata use.
- Environment source remains visible safety context without becoming a secret
  or environment-value storage mechanism.
- Production-like metadata can support later safety prompts without implying
  that metadata alone proves execution safety.

## Alternatives Considered

- Flag-heavy filtering such as `cmdry list <storage-path> --workspace api`:
  rejected because normal product flows should remain no-flags-first.
- Extending `add` and `edit` with many positionals for workspace, tags,
  environment, source, variables, and safety metadata: rejected because it
  creates brittle command shapes and conflicts with assisted UX.
- Only guided prompts with no direct association commands: rejected because the
  implementation needs small, testable, non-interactive foundations before
  richer guided flows.
- Flat commands such as `workspace-create` or `tag-delete`: rejected because
  they scale poorly and hide the first-class metadata command families.
- A separate top-level `environment-source` family: rejected because source UX
  should remain visibly tied to environment context while still staying
  separate from environment metadata.
- Metadata delete with cascade, force flags, or implicit disassociation:
  rejected because it risks hidden command mutation and reference loss.
- Printing full JSON, full validation objects, command templates in
  list/search, or raw environment source details for convenience: rejected
  because it violates safe output boundaries.
- Visual-interface-specific metadata rules: rejected because shared
  core/domain must own product-defining and security-sensitive behavior.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
