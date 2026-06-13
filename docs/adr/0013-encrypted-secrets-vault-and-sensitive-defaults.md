# ADR 0013: Encrypted Secrets Vault and Sensitive Defaults

## Status

Accepted

## Context

Commandary command templates may require sensitive values such as tokens, API
keys, passwords, connection strings, or other credentials. The existing
product and security model requires sensitive values to be redacted by default
and materialized only for explicit copy or run actions.

The current implementation has sensitive variable markers and explicit
materialization modes, but it does not implement a secrets vault, encryption,
keychain integration, external secret manager integration, command-pack
secrets, or CLI product flows for saving or using secrets.

The source basis is `docs/product/product-specification.md`,
`docs/roadmap/roadmap-analysis.md`, ADR 0001, ADR 0002, ADR 0003, ADR 0009,
ADR 0010, ADR 0011, `docs/architecture/arc42/index.md`,
`docs/architecture/c4/container.md`,
`docs/security/technical-security-requirements.md`,
`docs/security/command-execution-safety.md`,
`docs/operations/local-development.md`, and the umbrella roadmap issue as
planning context.

## Decision

Sensitive variables must not use raw literal defaults. A variable marked
sensitive may use a default only through a secret reference when secrets vault
support exists.

The secrets vault is a first-class future implementation surface. It stores
real secret values separately from command templates and command records.
Command templates store placeholders. Command records may store secret
references, aliases, sensitivity markers, and metadata that is safe to show.
The vault stores the real values.

When implemented, secret values must be encrypted at rest. The initial vault
implementation is passphrase-only and uses Node built-in cryptography:

- Key derivation uses `crypto.scrypt` with `N=2^17`, `r=8`, `p=1`,
  `keyLength=32`, and a fresh random 32-byte vault salt.
- The implementation must set `maxmem` explicitly above `128 * N * r` with a
  safe margin because Node's default memory bound is too low for the approved
  cost profile.
- Encrypted secret records use AES-256-GCM.
- Each encrypted record uses a fresh random 12-byte nonce/IV.
- Each encrypted record stores a 16-byte GCM authentication tag.
- The vault format must define the AAD metadata boundary explicitly.
- Vault format, crypto profile, KDF parameters, vault salt, nonce/IV, auth
  tag, AAD metadata boundary, vault version, and record version are explicit
  and versioned.

Argon2id is deferred until a separate Node runtime/dependency decision
authorizes it. OS keychain integration is optional/deferred and is not part of
the first vault implementation. External secret manager integration,
environment injection, and full-library encryption remain separate future
decisions.

Secret references should support:

- A stable internal identifier.
- A user-visible alias.
- Optional scope or association metadata.
- Optional safe-to-show metadata.
- No raw secret value outside the vault.

CLI and future desktop/interface displays may show the alias or `[REDACTED]`.
They must not show raw values in normal views, previews, logs, diagnostics,
errors, exports, or examples.

Vault behavior should be explicit:

- Unlock behavior is user-visible and deliberate.
- There is no passphrase recovery. If the passphrase is lost, the user must
  restore from backup or recreate the vault.
- Save, update, and delete flows are explicit.
- Values are materialized only in memory for an approved copy or run action.
- The materialized action payload must match the redacted preview plan except
  for approved sensitive substitution.
- Normal export excludes secret values.
- Import/export may preserve safe secret references, aliases, metadata, or
  sensitivity markers only when that behavior is explicitly designed and
  validated; normal export never includes raw vault values.
- GCM authentication failure is treated as passphrase mismatch, corruption, or
  tampering. It must not produce partial silent recovery.

Full-library encryption may be designed separately. It does not replace the
secrets vault model because command templates and metadata still need distinct
secret-reference, redaction, export, and materialization rules.

Inline secret policy:

- Raw secret literal defaults are rejected for sensitive variables.
- Obvious inline secrets in command templates should be blocked or warned
  strongly when detection exists.
- Commandary may offer to convert a raw secret-like value into a vault entry
  when vault support exists.
- Passing secrets as command-line arguments should not be recommended.
- Hidden prompts or vault references are preferred for sensitive values.

This ADR does not implement a vault, encryption, cryptography, keychain
integration, external secret manager integration, secret migration, CLI vault
commands, desktop vault UI, or command execution behavior.

## Follow-up Implementation Scopes

The next implementation work should be split into scoped child issues:

- Core: secret-reference and sensitive-default domain/validation model.
- Storage-node: encrypted vault adapter with AES-256-GCM/scrypt and
  corruption/tag validation tests.
- CLI secrets: create/list/show/edit/delete with hidden input and redaction.
- CLI variables: link sensitive variables to secret references in
  add/edit/show/preview.
- Import/export: preserve references, exclude raw vault values, and plan local
  remapping.
- Security: no-leak tests across output, errors, fixtures, storage, and
  exports.

## Consequences

- Command templates and command packs can remain reviewable without embedding
  real secrets.
- Sensitive defaults become reusable through references without storing raw
  values in command records.
- Export and logging behavior has a clear default boundary: no raw secret
  values.
- Future implementation must design vault storage, encryption, unlock,
  recovery, redaction, and migration behavior explicitly.
- Users may need to unlock or provide values before copy/run actions that
  require secrets.
- Secret references add product complexity, but they reduce the risk of raw
  credentials in templates, logs, exports, diagnostics, and examples.

## Alternatives Considered

- Store sensitive literal defaults in command templates or command records:
  rejected because it would expose raw secrets through local storage, export,
  previews, logs, diagnostics, and examples.
- Use only runtime prompts forever: rejected as the complete model because
  repeated sensitive values need a reusable future path that still avoids raw
  defaults.
- Full-library encryption only: rejected as a replacement because it does not
  define per-secret aliases, references, redaction, export exclusion, or
  materialization rules.
- Encrypted secrets vault with secret references: accepted because it keeps
  real values separate from templates while allowing future reusable sensitive
  defaults.

## Supersedes / Superseded By

- Supersedes: None
- Superseded by: None
