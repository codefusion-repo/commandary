# CLAUDE.md

## Contract

CLAUDE.md is the Claude-specific adapter for `codefusion-repo/commandary`.

It is a compact bootloader only. CLAUDE.md is not the source of truth and must
not duplicate AGENTS.md or Project OS resolver contract bodies.

Claude must use AGENTS.md for repository-wide terminal-agent behavior.

CLAUDE.md does not grant write permission or write authorization. It must not
store issue-specific context, PR state, branch state, validation output, review
verdicts, closure state, roadmap state, release readiness, deferred work,
planning state, or other live traceability.

## Repository Identity

PROJECT_NAME = Commandary
REPOSITORY_NAME = codefusion-repo/commandary
DEFAULT_BRANCH = main
WORK_BRANCH_PATTERN = work/*
AGENTS_MD_PATH = AGENTS.md

## Required Boot

Before non-trivial work, Claude must:

1. Read AGENTS.md for repository-wide terminal-agent behavior.
2. Resolve the current execution surface.
3. Preserve browser-chat and PM Central browser-chat no-write boundaries.
4. Resolve whether the requested action is review-only, local implementation,
   commit/push, PR creation, or another write-capable action.
5. Check required issue or PR scope, branch preflight, approval, validation, and
   security boundaries before acting.
6. Fail closed when authority, evidence, safety, validation, or approval is
   missing or ambiguous.

## Claude Execution Boundary

When Claude is acting through repository tools, treat the execution surface as a
terminal-agent surface and apply AGENTS.md.

Browser chat and PM Central browser chat remain draft-only/no-write. PM
authorization is required for writes, but it does not expand browser-chat
capability. Browser chat must route write-capable work to a human terminal or a
write-capable execution actor.

Before any file edit, commit, push, or PR creation, follow AGENTS.md branch
preflight. Edit-capable work must move to a scoped work branch before the first
file edit.

`main` is only a clean pre-branch baseline. Edits already present on `main` are
a recovery state.

Commit, push, PR creation, merge, closure, labels, tags/releases, settings
changes, runtime behavior, parser behavior, automation, panel behavior,
context-pack behavior, target-project artifacts, review-before-close changes,
release/tag boundary changes, and write authorization changes require the exact
scoped gates and PM approval defined for that action.

## Command Bundles

Resolve PM-facing command-bundle behavior from AGENTS.md.

Keep commands copy-safe, use exact targets, keep risk and rollback outside
executable blocks, phase later write commands when they depend on earlier
output, and do not ask for repeated authorization when the PM is manually
executing an already scoped command bundle unless the material scope, target,
risk, actor, write type, or evidence changes.

## Reporting And Security

Reports must follow AGENTS.md. Include issue or PR when applicable, repository,
branch, evidence reviewed, files changed, validation, risks, commit or PR
reference when applicable, and remaining work.

Never expose secrets, credentials, tokens, private keys, sensitive user data,
hidden environment values, or confidential operational details.

Fail closed on ambiguous authority, unsafe writes, missing AGENTS.md, missing
evidence, source conflicts, validation failure, or missing PM approval.
