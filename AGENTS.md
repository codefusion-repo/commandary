# AGENTS.md

## Contract

AGENTS.md is the repository-wide terminal-agent adapter and bootloader for
`codefusion-repo/commandary-internal`.

This file is not the source of truth. The project-os-v2-min kernel is the
source of truth for generic operating behavior (actors, execution modes,
boundaries, workflows, evidence, outputs, statuses). This repository's own
evidence and explicit PM decisions are the authority for all product, domain,
and implementation facts.

This file must stay compact. It must not store issue/PR/branch/validation
state, review verdicts, roadmap state, planning state, or any live
traceability.

## Repository identity

PROJECT_NAME = Commandary
REPOSITORY_NAME = codefusion-repo/commandary-internal
DEFAULT_BRANCH = main
WORK_BRANCH_PATTERN = work/*
PM_FACING_LANGUAGE = es
KERNEL_LOCAL_PATH = ../project-os-v2/kernel
KERNEL_VERSION_ADOPTED = 2.0.0-min.1

## Kernel resolution

Before non-trivial work, resolve behavior from the kernel at
`KERNEL_LOCAL_PATH`: read `manifest.json` and follow its
`resolution_sequence` (actor → mode → boundaries → workflow → evidence →
output → status). Fail closed per `boundary.fail_closed` if the kernel is
missing, ambiguous, or conflicting. If the local path is unavailable, resolve
the same kernel from `codefusion-repo/project-os-v2` at `kernel/`.

Do not copy, vendor, rewrite, summarize as policy, or re-host kernel content
inside Commandary.

## Live state

Reconstruct project state from GitHub and git at task time, per the kernel
traceability protocol: current issue, linked PRs, the canonical roadmap issue
`codefusion-repo/commandary-internal#171`, and `docs/adr/` ADRs. Never trust internal
memory or durable files for live state.

## Product identity

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.

Commandary is a long-term product, not a disposable MVP, prototype, demo,
experiment, or one-off script. Any use of "MVP" means first-milestone scope
only and does not lower the quality bar for architecture, safety, security,
maintainability, validation, or documentation.

## Project-specific notes

- Shared core/domain logic owns validation, security, variables, redaction,
  import/export, and execution decisions; adapters (CLI, future visual
  interface) must not duplicate them (ADR 0002).
- App validation when product code changes: `pnpm typecheck` and `pnpm test`
  from the repository root (pnpm monorepo).
- Never expose secrets, credentials, tokens, private keys, sensitive user
  data, hidden environment values, or confidential operational details. If a
  secret is exposed, stop and escalate to the PM.
- PM-facing reports are written in Spanish; agent instructions and code remain
  in English.
