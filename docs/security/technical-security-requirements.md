# Technical Security Requirements

This document defines initial technical security requirements for Commandary.
It is derived from the repository research basis and selected
[OWASP Application Security Verification Standard](https://owasp.org/www-project-application-security-verification-standard/)
v5.0.0 requirements.

This is not an ASVS compliance claim, certification claim, audit result, or
complete ASVS profile. ASVS is used here as a source baseline for selected
requirements relevant to a local-first command library with CLI and future
desktop/interface surfaces.

ASVS references use versioned identifiers such as `v5.0.0-1.2.5`, matching the
OWASP recommendation to include the ASVS version in requirement references
([OWASP ASVS GitHub](https://github.com/OWASP/ASVS)).

## Product Security Scope

Security requirements apply to:

- CLI execution, copy, import/export, and local storage flows as those product
  flows are introduced.
- Future assisted variable, option, default, dynamic selection, secrets vault,
  and command pack flows when those surfaces are introduced.
- Future visual desktop/interface flows.
- Shared core/domain logic that owns validation, variable resolution, safety
  classification, import/export rules, storage rules, prompt/option/default
  planning, secret-reference rules, command pack validation, and redaction
  decisions.

The future desktop/interface must consume shared core/domain security decisions
and must not duplicate security-critical validation, safety classification,
variable resolution, import/export behavior, or storage rules.

The current implementation foundation includes `packages/core`,
`packages/storage-node`, and `apps/cli`. `packages/core` contains structured
validation, advisory safety classification, variable resolution, storage
contracts, and import/export contracts and behavior. `packages/storage-node`
contains a Node JSON file storage adapter behind the shared storage contract.
`apps/cli` currently supports help/version, unknown-command failure,
explicit-path local storage initialization and inspection, minimal command
add/list/search/show/edit/delete, workspace/tag/environment metadata CRUD,
environment source create/list/show, command workspace/tag/environment/
environment-source association subcommands, safe show/list/search metadata
output, and one-filter list/search filters for workspace, tag, and
environment associations. It does not execute commands, access the clipboard,
prompt for sensitive values, discover storage paths from `process.env`, read
env files, read raw environment values, materialize secrets, call
import/export CLI behavior, provide backend/API/sync/plugin/OpenAPI or
desktop/interface behavior, or implement package publication or release
behavior.

## Scope Classification

| Classification | Meaning |
| --- | --- |
| Relevant now | Applies to the CLI-first local-first product direction and should shape first implementation requirements. |
| Future-facing | Applies when future desktop/interface, sync, API, plugin, or remote surfaces are introduced. |
| Out of scope for first milestone | Not part of the first implementation milestone unless the relevant product surface is introduced separately. |

## Selected ASVS Baseline

| Topic | ASVS v5.0.0 references | Commandary interpretation |
| --- | --- | --- |
| OS command injection | `v5.0.0-1.2.5` | Commands and variables must not create hidden shell injection paths. Execution must be explicit and previewed. |
| Validation documentation | `v5.0.0-2.1.1`, `v5.0.0-2.1.2`, `v5.0.0-2.1.3` | Commandary should document input validation expectations for command definitions, variables, tags, workspace paths, imports, and environment metadata. |
| Input validation | `v5.0.0-2.2.1`, `v5.0.0-2.2.2`, `v5.0.0-2.2.3` | Shared core/domain logic should enforce trusted validation, not UI-only checks. |
| File/import handling | `v5.0.0-5.1.1`, `v5.0.0-5.2.1`, `v5.0.0-5.2.2`, `v5.0.0-5.3.2` | Imports and exports need permitted formats, size limits, path normalization, and safe file handling rules. |
| Secrets management | `v5.0.0-13.3.1`, `v5.0.0-13.3.2` | Real secrets must not be stored in command templates or sensitive literal defaults. Future reusable sensitive defaults use secret references to an encrypted vault. The first vault is passphrase-only with Node `crypto.scrypt` and AES-256-GCM. External secret managers, OS keychains, and runtime environment injection are future integration decisions, not existing behavior. |
| Sensitive data classification | `v5.0.0-14.1.1`, `v5.0.0-14.1.2`, `v5.0.0-14.2.4`, `v5.0.0-14.3.3` | Command definitions, variables, prompted values, local storage, exports, clipboard output, and diagnostics need sensitivity classification and protection rules. |
| Dangerous functionality documentation | `v5.0.0-15.1.5` | Shell execution is dangerous functionality and must be documented as such. |
| Logging and diagnostics | `v5.0.0-16.1.1`, `v5.0.0-16.2.1`, `v5.0.0-16.2.3`, `v5.0.0-16.2.5`, `v5.0.0-16.4.1`, `v5.0.0-16.4.2`, `v5.0.0-16.5.1` | Logs should have useful metadata, defined destinations, redaction, output encoding, access expectations, and safe error handling. |
| Future API/web surfaces | `v5.0.0-4.*`, `v5.0.0-6.*`, `v5.0.0-7.*`, `v5.0.0-8.*`, `v5.0.0-10.*`, `v5.0.0-12.*` | API, authentication, authorization, session, OAuth/OIDC, and transport controls become relevant only if those surfaces are introduced. |

Sources:

- [OWASP ASVS v5.0.0 repository branch](https://github.com/OWASP/ASVS/tree/v5.0.0)
- [OWASP ASVS v5.0.0 CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)
- OWASP ASVS v5.0.0 taxonomy pages for
  [input validation](https://cornucopia.owasp.org/taxonomy/asvs-5.0/02-validation-and-business-logic/02-input-validation),
  [file storage](https://cornucopia.owasp.org/taxonomy/asvs-5.0/05-file-handling/03-file-storage),
  [secret management](https://cornucopia.owasp.org/taxonomy/asvs-5.0/13-configuration/03-secret-management),
  [data protection documentation](https://cornucopia.owasp.org/taxonomy/asvs-5.0/14-data-protection/01-data-protection-documentation),
  [general data protection](https://cornucopia.owasp.org/taxonomy/asvs-5.0/14-data-protection/02-general-data-protection),
  [secure coding documentation](https://cornucopia.owasp.org/taxonomy/asvs-5.0/15-secure-coding-and-architecture/01-secure-coding-and-architecture-documentation),
  and [general logging](https://cornucopia.owasp.org/taxonomy/asvs-5.0/16-security-logging-and-error-handling/02-general-logging).

## Relevant Now

### Command Execution Safety

- Command execution must be explicit and separate from copy behavior.
- The final command text must be visible before execution.
- The shell, working directory, workspace, and environment source must be
  visible before execution.
- Risky commands must be classified by shared core/domain logic and surfaced to
  the CLI and future desktop/interface.
- Safety classification is advisory result data. It is not a sandbox, shell
  parser, formal compliance guarantee, or proof that arbitrary commands are
  safe.
- Production-affecting commands must require deliberate confirmation once
  production context is detectable or declared.
- No hidden command mutation may occur between preview and execution.

### OS Command Injection Risk

- User-controlled variables must not be silently interpolated into executable
  shell text without validation and preview.
- Variable values should be treated as untrusted until resolved by shared
  core/domain logic.
- Any execution API chosen later should avoid unnecessary shell parsing when a
  structured process invocation can satisfy the use case.
- When shell parsing is necessary, the command preview and safety
  classification must reflect the exact shell-bound command.

### Input Validation

- Validate command names, command bodies, tags, workspace identifiers,
  variable names, non-sensitive variable defaults, secret references,
  environment source metadata, paths, and import/export metadata.
- Use allow-list and structure-based validation where possible.
- Enforce validation in shared core/domain logic. CLI and future
  desktop/interface checks are usability aids, not independent security
  controls.
- Current shared validation returns structured issue data with codes, paths,
  messages, and severity for normal invalid input.

### Import Validation

- Treat imported command libraries as untrusted input.
- Define permitted import formats before accepting imports.
- Validate structure, field names, field types, size limits, path values, and
  command metadata.
- Reject or quarantine unknown unsafe fields by default.
- Avoid unsafe deserialization and any parser mode that can execute code.
- Flag commands with risky shell constructs for review before they can be run.
- Current shared import/export behavior validates versioned portable bundles
  and creates import plans before apply. Import planning must not mutate
  storage, execute commands, resolve variables, access the filesystem, access
  the clipboard, or call storage adapters.

### Secrets, Secret References, and Sensitive Variables

- Do not store real credentials in command templates or command definitions.
- Reject raw literal defaults for sensitive variables.
- Sensitive defaults may use secret references when a secrets vault exists.
- Secret references and aliases may be visible when they are safe to show; raw
  secret values must not be visible in normal UI, previews, logs, diagnostics,
  errors, exports, examples, or tests.
- Prefer placeholders, hidden prompts, secret references, and runtime
  materialization rules for real secrets. Runtime prompts, a secrets vault,
  external secret managers, OS keychains, and environment injection require
  separate scoped design before they can be treated as implemented behavior.
- Support marking variables as sensitive.
- Sensitive prompted values must not be echoed in previews, logs, diagnostics,
  exports, or clipboard output unless the user explicitly asks to materialize
  them.
- Secret values should materialize only in memory for an explicitly approved
  copy or run action.
- The first encrypted vault implementation uses passphrase-only unlock,
  `crypto.scrypt` with `N=2^17`, `r=8`, `p=1`, `keyLength=32`, a random
  32-byte vault salt, and explicit `maxmem` above `128 * N * r` with safe
  margin.
- Encrypted secret records use AES-256-GCM with a fresh random 12-byte
  nonce/IV per record, a 16-byte authentication tag, explicit AAD metadata
  boundary, and versioned vault/record/crypto/KDF metadata.
- Argon2id and OS keychain integration are deferred for the first vault
  implementation, and there is no passphrase recovery.
- Current shared variable resolution redacts sensitive values in preview data
  and exposes materialized command text only through explicit
  materialization modes.
- Raw prompted sensitive runtime values and vault secret values are not stored
  in command templates or exported by default.
- Passing secrets as command-line arguments should not be recommended.
- Obvious inline secrets in templates should be blocked or warned strongly
  when detection exists.

### Sensitive Data Classification

At minimum, classify:

- Command definitions.
- Variable names, defaults, and resolved values.
- Sensitive prompted values.
- Workspace paths and project metadata.
- Environment source metadata.
- Local command library storage.
- Import/export bundles.
- Command packs.
- Secret references and aliases.
- Clipboard materialization.
- Logs and diagnostics.

### Local Storage

- Shared storage contracts exist for storage snapshots, results,
  availability, and migrations.
- The Node storage adapter persists local JSON snapshots through an explicit
  caller-provided file path.
- No default app data directory, hidden discovery, encryption, keychain,
  backup, or recovery mechanism is selected.
- Use least-privilege local file permissions where applicable.
- Do not assume synced folders, shared drives, or Git repositories are private.
- Exports should preserve safety metadata and sensitivity markers.
- Backups and migrations should not silently weaken sensitive data handling.
- Storage files remain sensitive because they may include command text,
  workspace paths, metadata, non-sensitive defaults, secret references or
  aliases, sensitivity markers, and
  safety metadata.
- Storage JSON is local persistence only and must not be treated as the
  import/export contract.
- Sensitive literal defaults must not be stored. Future storage may store
  secret references or aliases, but the raw vault values remain separate from
  command templates and normal export.

### Command Packs

- Treat command packs as untrusted until validated and reviewed.
- Command packs must contain templates and metadata, not executable
  installation scripts.
- Command packs must not contain real secrets.
- Command packs may include sensitive markers or secret-reference guidance,
  but they must not include raw secret values.
- Adding or installing a command pack must not execute anything.
- Pack examples must avoid real credentials and sensitive values.

### Logs and Diagnostics

- Logs should record stable event names and useful metadata without raw secrets.
- Diagnostics should distinguish command metadata from resolved sensitive
  values.
- Sensitive values must be redacted or omitted.
- Log destinations and retention expectations should be documented once
  tooling exists.

## Future-Facing

Future desktop/interface security implications:

- Desktop warnings must consume shared core/domain safety decisions.
- Desktop UI convenience must not bypass CLI-equivalent preview,
  confirmation, variable substitution, redaction, or import validation.
- Desktop storage integrations, system clipboard access, notifications, and OS
  keychain use require explicit security requirements when designed.

Future CLI product behavior:

- Future CLI behavior beyond the current explicit-path local storage,
  command-library, and metadata foundation requires separate scoped design and
  validation before it is documented as available CLI behavior, including
  guided prompts, copy, run, clipboard access, import/export CLI commands,
  secrets vault commands, command pack add/apply workflows, dynamic selection
  adapters, and shell execution.
- Normal CLI product flows should be no-flags-first. Future advanced
  automation flags require separate design, especially for secret handling and
  confirmation behavior.

Future sync/API/security surfaces:

- Remote sync, local HTTP daemons, backend APIs, plugin APIs, and web surfaces
  require separate threat modeling and security requirements.
- Authentication, authorization, session management, OAuth/OIDC, transport
  security, browser security headers, and API validation become relevant only
  when those surfaces exist.
- OpenAPI documentation should be introduced only for real HTTP API contracts.

## Out of Scope for First Milestone

- ASVS compliance certification.
- Full web application ASVS coverage.
- Production security readiness claims.
- Claims that secrets vault encryption, keychain integration, external secret
  manager integration, dynamic selections, command packs, clipboard
  integration, or shell execution exist before those surfaces are implemented.
- User accounts.
- OAuth/OIDC.
- Browser session management.
- Remote sync protocol.
- Backend API.
- Local HTTP daemon.
- Plugin API contract.
- OpenAPI documentation.
- Vulnerability tickets, incident reports, audit status, or live security
  state.
