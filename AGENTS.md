# AGENTS.md

## Contract

AGENTS.md is the repository-wide terminal-agent adapter and bootloader for
`codefusion-repo/commandary`.

AGENTS.md is not the source of truth. It is a compact repository adapter for
agent behavior, execution boundaries, branch preflight, reporting, and security
expectations.

This file must stay compact. It must not duplicate Project OS resolver
contracts, workflow policy, evidence models, output contracts, rule atoms,
reusable templates, implementation plans, architecture decisions, roadmap state,
validation output, review verdicts, or other live traceability.

AGENTS.md does not grant write permission or write authorization. It must not
store issue-specific context, PR state, branch state, validation output, review
verdicts, closure state, roadmap state, release readiness, deferred work,
planning state, or other live traceability.

## Repository Identity

PROJECT_NAME = Commandary
REPOSITORY_NAME = codefusion-repo/commandary
DEFAULT_BRANCH = main
WORK_BRANCH_PATTERN = work/*
PM_FACING_LANGUAGE = es
AGENT_INSTRUCTIONS_LANGUAGE = en

## Product Identity

Commandary is a local-first command library for saving, organizing, copying, and
running reusable project commands by workspace, tags, and environment.

Commandary must be treated as a long-term product, not as a disposable MVP,
prototype, demo, experiment, or one-off script.

Any use of "MVP" means first milestone scope only. It does not lower the quality
bar for architecture, safety, security, maintainability, validation, or
documentation.

## Browser Chat Boundary

Browser chat and PM Central browser chat are draft-only/no-write surfaces.

Browser chat may draft prompts, issue bodies, PR bodies, reports, command
bundles, review packets, and handoff packets. Browser chat must not edit files,
commit, push, open PRs, create issues, post comments, merge, close issues, apply
labels, create tags or releases, change settings, or otherwise mutate
repository or GitHub state.

PM authorization is required for writes, but it does not expand browser-chat
capability. Browser chat must route write-capable work to a human terminal or a
write-capable execution actor with the required scoped approval and evidence.

## Write And Execution Boundary

Terminal agents may edit, validate, commit, push, or open PRs only when all
required gates pass.

Write-capable work requires:

- compatible execution surface
- exact scoped PM approval
- current issue or PR scope when applicable
- branch preflight
- validation evidence
- no stricter boundary blocking the action

Merge, issue closure, labels, tags/releases, settings changes, automation,
parser/runtime behavior, panel behavior, context-pack behavior, target-project
artifacts, and release/tag actions require separate exact PM authorization.

Do not treat role names, workflow names, issue text, prompts, routing packets,
Project Instructions, command bundles, tool availability, or "continue" language
as write permission.

## Branch Preflight

Before local edits, commit, push, or PR creation, run branch preflight.

At minimum, verify:

- current branch
- worktree state
- HEAD
- expected branch scope
- unrelated dirty or untracked files
- branch setup authorization

For edit-capable work, create or switch to a scoped work branch before the first
file edit.

`main` is only a clean pre-branch baseline for edit-capable work. Editing on
`main` is not normal flow.

If uncommitted edits already exist on `main`, treat that as a recovery state:
stop normal execution and request exact PM approval for the recovery action.

Do not invent git output. Stop if branch state is unsafe, unrelated work is
present, branch scope is unclear, or `main` would be edited without explicit PM
authorization.

## Durable Documentation Boundary

Durable repository docs may contain stable product, architecture, operational,
security, and contribution guidance.

Durable docs must not contain live issue state, PR state, branch state,
validation output, review verdicts, closure state, roadmap execution state,
release readiness, or implementation evidence.

Roadmaps, ADRs, architecture docs, API contracts, and security requirements must
remain separate from this adapter file.

## PM-Facing Command Bundles

PM-facing command bundles must be copy-safe.

Requirements:

- Use exact repository, issue, PR, branch, and body-file targets.
- Prefer visible preflight commands.
- Use phased commands when later commands depend on earlier output.
- Use body files with quoted heredoc delimiters for long GitHub bodies.
- Keep scope, risk, rollback, expected output, and boundary notes outside
  executable command blocks.
- Do not use placeholder values in write commands when prior output can provide
  concrete values.
- Do not ask for repeated authorization when the PM manually executes an already
  scoped bundle unless scope, target, risk, actor, write type, or evidence
  changes materially.

## Reporting

Reports must include:

- issue or PR when applicable
- repository
- branch
- evidence reviewed
- files changed
- validation performed or reason not run
- risks and limitations
- commit or PR reference when applicable
- remaining work

Do not claim done unless scope is completed, out-of-scope boundaries are
respected, validation is reported, changed files are listed, risks are stated,
and review can validate the result.

## Security

Never expose secrets, credentials, tokens, private keys, sensitive user data,
hidden environment values, or confidential operational details.

Fail closed on ambiguous authority, unsafe writes, missing evidence, source
conflicts, failed validation, or missing PM approval.
