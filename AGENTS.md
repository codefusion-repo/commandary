# Commandary

## Product identity

Commandary is a local-first command library for saving, organizing, copying,
and running reusable project commands by workspace, tags, and environment.

Commandary is a long-term product, not a disposable MVP, prototype, demo,
experiment, or one-off script. Any use of "MVP" means first-milestone scope
only and does not lower the quality bar for architecture, safety, security,
maintainability, validation, or documentation.

## Project-specific notes

- Shared core/domain logic owns validation, security, variables, redaction,
  import/export, and execution decisions; adapters (CLI and Desktop) must not duplicate them (ADR 0002).
- App validation when product code changes: `pnpm typecheck` and `pnpm test`
  from the repository root (pnpm monorepo).
- Never expose secrets, credentials, tokens, private keys, sensitive user
  data, hidden environment values, or confidential operational details. If a
  secret is exposed, stop and escalate to the PM.
- PM-facing reports are written in Spanish; agent instructions and code remain
  in English.
