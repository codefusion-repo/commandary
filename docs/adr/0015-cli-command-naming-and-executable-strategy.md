# ADR 0015: CLI Command Naming and Executable Strategy

## Status

Accepted

## Context

Commandary needs a stable CLI executable naming strategy before full product
commands are implemented. The product name `commandary` is descriptive and
clear, while daily terminal use benefits from a short executable name.

The current CLI foundation supports help/version and structured
unknown-command failure only. It does not implement command CRUD, search,
copy, run, prompts, storage CLI behavior, import/export CLI behavior, command
packs, secrets vault behavior, clipboard integration, shell execution, package
distribution, release behavior, or desktop/interface behavior.

The source basis is `docs/product/product-specification.md`,
`docs/roadmap/roadmap-analysis.md`, ADR 0012, ADR 0013, ADR 0014,
`docs/architecture/arc42/index.md`,
`docs/architecture/c4/system-context.md`,
`docs/architecture/c4/container.md`,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`, and the existing CLI foundation.

## Decision

Commandary supports two CLI executable names:

- `cmdry` is the short recommended executable name for daily use and future
  assisted command UX examples.
- `commandary` remains the long descriptive executable name for clarity,
  discoverability, and package identity.

Both executable names must point to the same CLI entrypoint and expose the
same behavior. Current foundation behavior remains limited to help, version,
and unknown-command failure.

Standard CLI conventions such as `--help` and `--version` remain available
for both executable names. The no-flags-first direction from ADR 0012 applies
to normal future product workflows, not to standard help/version flags.

Version output should remain deterministic and must not depend on which alias
invoked the entrypoint.

This decision does not implement product commands, command packs, prompts,
secrets vault behavior, storage CLI behavior, import/export CLI behavior,
clipboard integration, shell execution, desktop/interface behavior, package
publication, package distribution, release scripts, tags, or releases.

## Consequences

- Future examples can use `cmdry` for concise daily workflows while
  preserving `commandary` for discoverability and product identity.
- Help output and operations docs need to be clear that both names are
  supported without advertising unimplemented product commands.
- Tests should verify that package metadata exposes both names and points both
  names at the same entrypoint.
- Release and installation behavior remain separate future decisions.
- CLI behavior must stay alias-independent unless a later decision explicitly
  introduces invoked-name-specific output.

## Alternatives Considered

- Only support `commandary`: rejected because the descriptive name is longer
  than ideal for frequent terminal use.
- Only support `cmdry`: rejected because the short name is less discoverable
  and weaker as a package/product identity signal.
- Use separate entrypoints per executable name: rejected because it would
  create unnecessary behavior drift risk before product commands exist.
- Defer naming until distribution work: rejected because documentation and
  future CLI examples already need a stable naming contract.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
