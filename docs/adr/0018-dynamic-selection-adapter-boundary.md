# ADR 0018: Dynamic Selection Adapter Boundary

## Status

Accepted for Commandary planning and implementation boundary purposes.

Decision recorded by PM on 2026-06-11 in commandary#152. This ADR remains a
boundary decision only; it does not authorize dynamic selection adapter
implementation or any runtime behavior.

## Context

Commandary assisted command flows may eventually offer dynamic choices such as
Git branches, package scripts, Docker Compose services, project workspaces,
environment labels, Django apps or management commands, and command pack
options. These choices are useful only if they are discovered through a narrow
boundary that does not turn prompt assistance into hidden execution, secret
lookup, environment discovery, network access, broad workspace scanning, or
storage mutation.

The source basis is `docs/product/product-specification.md`, ADR 0002, ADR
0003, ADR 0012, ADR 0013, ADR 0017,
`docs/security/technical-security-requirements.md`, and
`docs/security/command-execution-safety.md`.

Dynamic selection behavior is architecture-significant because it introduces
controlled local metadata discovery, source allow-listing, privacy boundaries
for project context, and shared contracts that CLI and future visual adapters
must consume consistently.

This ADR defines the boundary before implementation. It does not implement any
adapter, registry, prompt behavior, preview behavior, copy behavior, run
behavior, storage behavior, shell behavior, clipboard behavior, secret
behavior, network behavior, or desktop/interface behavior.

## Decision

Dynamic selection adapters are shared core/domain-facing providers that return
bounded, non-sensitive choice metadata for one declared dynamic source. They
are source-specific, explicit, read-only, and fail closed.

They are not UI prompt renderers, prompt planners, redacted preview builders,
copy/run preparation, materialization, clipboard integrations, shell execution
adapters, storage writers, secret resolvers, environment readers, network
clients, or general workspace scanners.

Shared core/domain behavior must own the product contract for adapter inputs,
allowed source families, output shape, safe-output markers, failure handling,
and privacy rules. CLI and future visual desktop/interface adapters may render
dynamic choices differently, but they must consume shared dynamic-selection
results rather than parsing CLI output or duplicating source-specific safety
rules.

## Allowed Inputs

A dynamic selection adapter may consume only explicit structured inputs:

- selected command identity and safe command metadata where already allowed
- requested variable or option id
- declared dynamic source type
- safe prompt-plan metadata that identifies the need for a dynamic source
- explicit user-selected workspace or project root
- source-specific allow-listed relative file names or config selectors
- explicit Commandary metadata such as workspace, tag, environment, environment
  source, command pack, or command-local option metadata
- existing structured validation/planning issues where needed to fail closed

Adapter inputs must not include raw secrets, sensitive prompted values,
environment values, env-file contents, clipboard data, shell output,
subprocess output, hidden runtime state, hidden current-working-directory
inference, raw storage snapshots, or broad filesystem discovery results.

## Allowed Source Families

Allowed source families are passive metadata families only, and each family
requires separate implementation scope before use:

- Commandary explicit metadata already loaded through approved storage
  behavior.
- User-selected workspace or project root as a base for one declared source.
- Source-specific allow-listed project files, such as explicit package
  manifests for package script names or explicit Docker Compose files for
  service names.
- Local Git metadata for branch-name discovery only through direct,
  non-executing metadata reads or a non-executing parser approved for that
  adapter family.
- Framework or tool metadata files, such as future Django-related choices,
  only when the file set, parser behavior, size limits, and safe fields are
  explicitly scoped for that adapter family.

Allowed sources produce choice names, ids, labels, and safe provenance
metadata. They do not expose underlying script bodies, full config contents,
raw file contents, command templates, hidden local paths, environment values,
or secrets by default.

Active tool-output adapters are not part of this boundary. Any future adapter
that would invoke package managers, Git commands, Docker commands, framework
commands, shell commands, subprocesses, network clients, or other tools needs a
separate architecture decision or an explicit update to this ADR before
implementation.

## Forbidden Sources

Dynamic selection adapters must not read or use:

- `process.env` values or environment-variable discovery
- environment files, dotenv files, or other env-file content
- raw environment source values
- raw secrets, sensitive prompted values, secret references as lookup inputs,
  secrets vault values, OS keychains, or external secret managers
- shell commands, subprocesses, package manager commands, Git CLI commands,
  Docker CLI commands, framework commands, or arbitrary tool output
- network, API, backend, sync, plugin, registry, remote Git, or telemetry calls
- clipboard state or clipboard payloads
- copy payloads, run payloads, materialized commands, or shell payloads
- broad recursive workspace scans, hidden current-working-directory inference,
  arbitrary file reads, path traversal, or raw file content disclosure
- storage mutation results, storage writes, caches, full storage JSON, or
  import/export mutation state

Empty or missing results must not fall back to a forbidden source.

## Output Shape

Adapter output must be structured product data, not rendered UI text and not a
shell-ready payload. It should include:

- status, such as `available`, `empty`, or `blocked`
- declared source type
- safe source summary suitable for broad output
- bounded choice list for explicit detail output when available
- stable structured issue codes, severity, safe paths, and affected ids
- counts, limits, truncation state, and source freshness indicators where safe
- output safety markers

Choice entries may include:

- stable id or value
- safe label
- optional safe description
- source provenance summary
- disabled/unavailable state with a stable issue code

Adapter output must not include raw file contents, original command templates,
materialized command text, shell fragments, script bodies, raw config blocks,
raw invalid source content, secrets, sensitive values, environment values,
env-file contents, network data, subprocess output, clipboard payloads, full
validation objects, or full storage snapshots.

## Safe-Output Markers

Dynamic selection output needs explicit safety markers because non-secret
project metadata is not automatically public or broadly safe to log.

Broad output may show only high-level status, counts, truncation state, stable
issue codes, and whether explicit choice detail is available. Broad summaries
should be marked with a safe-to-log signal such as
`broadSummarySafeToLog: true` when the adapter can guarantee that no choice
names, hidden paths, raw source content, secrets, or environment values are
included.

Choice detail is explicit-detail output. It may show bounded choice ids,
labels, descriptions, and provenance only after the user has requested or
entered the dynamic selection flow. It should be marked with a detail safety
signal such as `detailSafeToLog: false` by default because branch names,
package script names, service names, workspace labels, environment labels, and
project paths can reveal local project or operational context.

Safe to display in an explicit local interaction does not mean safe for broad
logs, diagnostics, exports, telemetry, issue reports, or generated examples.

## Fail-Closed Behavior

Dynamic selection adapters fail closed with structured issues. They must block
choice discovery for the affected source when they encounter:

- missing required explicit input
- unsupported source type
- invalid source config
- missing allow-listed file required by that source
- parse errors
- invalid or ambiguous file type
- path traversal or path escaping
- symlink, file size, file count, encoding, or parser-policy failure
- forbidden access request
- adapter unavailable
- duplicate or invalid choice ids after normalization
- inability to guarantee safe output

An empty but valid source may return `empty`; it must not retry through hidden
discovery, execute a tool, read environment values, inspect unrelated files, or
use stale cached data. No persistent cache or stale fallback is approved by
this ADR.

## Privacy Rules

Project metadata such as branch names, package script names, Docker Compose
service names, Django app or command names, workspace labels, environment
labels, source labels, and project paths can reveal sensitive operational
context even when they are not secrets.

Dynamic selection adapters must treat this metadata as local explicit-detail
data:

- Broad output shows counts, status, and stable issue codes only.
- Explicit detail output may show bounded choices for the requested source.
- Logs and diagnostics omit choice detail by default.
- Source summaries avoid hidden absolute paths unless an explicit detail flow
  is scoped to show them.
- Choice ids and labels must be validated and normalized before display.
- Metadata that looks secret-like or unsafe must be omitted, redacted, or
  represented as a structured issue instead of being printed raw.

Users may still create project metadata that exposes private context. This ADR
reduces hidden disclosure; it does not make local project metadata public,
secret-free, or safe for broad publication.

## Relationship To Prompt Planning

Prompt planning remains pure, deterministic, command-local, and read-only. It
must not call dynamic selection adapters.

Prompt planning may identify that a variable or option requires a declared
dynamic source. Adapter invocation is a separate explicit discovery phase after
planning. Adapter results become explicit choices presented to the user; the
selected choice later becomes explicit user or option input for downstream
preparation.

If prompt planning is blocked or the dynamic source metadata is invalid,
dynamic selection discovery is blocked for that source. Dynamic adapters must
not repair prompt plans, infer hidden sources, or bypass required prompt
planning issues.

## Relationship To Redacted Preview

Redacted preview must not call dynamic selection adapters.

Redacted preview may consume explicit user/default/option selections after a
dynamic discovery flow has produced choices and the user has selected one. If
a required dynamic selection has no explicit approved selection, redacted
preview blocks with structured issues.

Redacted preview remains separate from raw adapter results. It must not expose
full adapter output, hidden source data, raw project files, script bodies,
environment values, secrets, copy payloads, run payloads, clipboard payloads,
or materialized command text.

## Relationship To Prior ADRs

- ADR 0002: This ADR depends on the shared core/domain boundary. Dynamic
  adapter semantics belong in shared product contracts consumed by CLI and
  future visual adapters.
- ADR 0003: This ADR constrains command execution safety by preventing dynamic
  discovery from becoming hidden execution, hidden mutation, command
  materialization, or copy/run preparation.
- ADR 0012: This ADR extends assisted command UX by defining the explicit
  boundary for future dynamic choices mentioned in no-flags-first guided
  flows.
- ADR 0013: This ADR constrains secrets behavior by forbidding dynamic
  selections from reading secrets, vault values, keychains, external secret
  managers, raw sensitive defaults, or hidden environment-derived values.
- ADR 0017: This ADR constrains metadata UX by preserving workspace,
  environment, and environment-source metadata as explicit safe context, not as
  permission for hidden environment reads, raw local discovery, or broad
  metadata disclosure.

## Implementation Blocking Effect

This ADR does not authorize implementation. It is the required boundary that
future implementation work must preserve.

Until future implementation scope explicitly cites this ADR and remains inside
its boundary, the following work is blocked:

- dynamic selection adapter implementation
- adapter registry or dynamic source contract implementation
- Git branch dynamic choices
- package script dynamic choices
- Docker Compose service dynamic choices
- Django app or management-command dynamic choices
- broad workspace-inspection dynamic choices
- active tool-output dynamic choices
- prompt planning or redacted preview behavior that invokes adapters or assumes
  dynamic adapter results without an explicit selected choice

Prompt planning work that only records a dynamic-source requirement without
calling adapters remains separate. Redacted preview work that blocks when a
required dynamic selection has no explicit approved selection remains separate.

## Validation Expectations

Future implementation issues that apply this ADR should include tests for:

- explicit adapter input validation and rejection of hidden inputs
- source-family allow-listing
- forbidden source attempts, including process environment, env files,
  subprocesses, network calls, clipboard, secret lookup, and broad scanning
- path traversal, symlink, file size, parser, and unsupported-source failures
- output shape, stable issue codes, bounded choices, and truncation metadata
- broad-summary versus explicit-detail safe-output markers
- privacy behavior for branch names, package scripts, service names, workspace
  labels, environment labels, source labels, and project paths
- fail-closed behavior with no hidden fallback or persistent cache
- prompt planning integration that does not call adapters
- redacted preview integration that does not call adapters and blocks without
  explicit selected choices
- CLI and future visual adapter consumption through shared core/domain results
  rather than CLI output parsing or duplicated source-specific rules

Validation reports belong in active implementation issues, pull requests,
reviews, or terminal reports, not in this ADR.

## Out of Scope

This decision does not implement runtime behavior, adapter registry behavior,
CLI routing, parser behavior, command handlers, storage behavior, storage
schema changes, prompt rendering, prompt planning implementation, redacted
preview implementation, copy behavior, run behavior, command materialization,
clipboard behavior, shell execution, subprocess execution, package manager
execution, Git CLI execution, Docker CLI execution, framework command
execution, environment-variable discovery, env-file reading, secret lookup,
secrets vault behavior, OS keychain behavior, external secret manager
behavior, network/API/backend/sync/plugin behavior, OpenAPI, `docs/api/`,
desktop/interface implementation, CI/workflow automation, package publication,
release behavior, labels, milestones, settings, tags, or releases.

## Consequences

- Dynamic choices can be useful without weakening shared safety, redaction, and
  no-hidden-mutation boundaries.
- CLI and future visual adapters get one shared contract for dynamic choices
  instead of source-specific UI behavior.
- Read-only allow-listed metadata discovery is less capable than active tool
  execution, but it avoids shell, subprocess, network, and tool-output risk.
- Treating choice details as explicit-detail output reduces accidental
  disclosure of project and operational metadata.
- Fail-closed behavior may block some otherwise convenient choices until a
  source family is explicitly designed and validated.
- No persistent cache avoids stale or undisclosed storage state, but repeated
  discovery may be slower.
- Future active tool-output adapters, if ever needed, require a separate
  architecture decision or explicit update because they change the safety
  boundary.

## Alternatives Considered

- General workspace scanner: rejected because broad discovery would expose raw
  local project context and make source boundaries hard to audit.
- Subprocess or tool-output adapters by default: rejected because they would
  blur dynamic selection with shell execution, package manager behavior,
  network access, and hidden command output.
- UI-specific adapters: rejected because CLI and future visual adapters need
  consistent product and safety semantics from shared core/domain behavior.
- Treat all non-secret project metadata as broadly safe: rejected because
  branch names, script names, service names, workspace labels, environment
  labels, and paths can reveal sensitive operational context.
- Source-specific read-only adapters with fail-closed structured output:
  accepted because they preserve usefulness while keeping discovery explicit,
  bounded, and reviewable.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
