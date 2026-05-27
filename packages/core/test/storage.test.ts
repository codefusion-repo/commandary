import { describe, expect, it } from "vitest";

import {
  CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
  associateWorkspace,
  createStorageError,
  createStorageMigrationError,
  createStorageWarning,
  defaultStorageSensitiveDataPolicy,
  defineCommand,
  defineCommandLibrary,
  defineCommandLibraryStorageSnapshot,
  defineCommandSensitivityMetadata,
  defineStorageSnapshotMetadata,
  defineTag,
  defineVariable,
  defineWorkspace,
  sensitiveVariableMarker,
  storageFailure,
  storageMigrationFailure,
  storageMigrationSuccess,
  storageSuccess,
  validateCommandLibrary,
  variablePromptNeeded,
} from "@commandary/core";
import type {
  CommandLibrary,
  CommandLibraryStorageAdapter,
  CommandLibraryStorageSnapshot,
  StorageMigrationDefinition,
} from "@commandary/core";

function buildLibrary(): CommandLibrary {
  const workspace = defineWorkspace({
    id: "workspace:web-app",
    name: "Web App",
  });
  const tag = defineTag({ id: "tag:deploy", label: "deploy" });
  const runtimeValue = defineVariable({
    name: "runtime_value",
    sensitivity: sensitiveVariableMarker({ label: "prompted at runtime" }),
    prompt: variablePromptNeeded({ label: "Runtime value" }),
  });
  const command = defineCommand({
    id: "command:deploy",
    title: "Deploy service",
    commandTemplate: "deploy --value {{runtime_value}}",
    workspace: associateWorkspace({ workspaceId: workspace.id }),
    tags: [tag],
    variables: [runtimeValue],
    sensitivity: defineCommandSensitivityMetadata({
      sensitiveVariableNames: [runtimeValue.name],
    }),
  });

  return defineCommandLibrary({
    id: "library:local",
    name: "Local command library",
    commands: [command],
    workspaces: [workspace],
    tags: [tag],
  });
}

describe("storage contracts", () => {
  it("constructs a versioned command library storage snapshot envelope", () => {
    const library = buildLibrary();
    const snapshot = defineCommandLibraryStorageSnapshot({
      library,
      metadata: {
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
        migration: {
          originalVersion: 1,
          appliedMigrations: [
            {
              migrationId: "storage.v1.no-op",
              sourceVersion: 1,
              targetVersion: 1,
              description: "No-op contract sample.",
            },
          ],
        },
      },
    });

    expect(snapshot).toMatchObject({
      kind: "command-library-storage-snapshot",
      storageVersion: CURRENT_COMMAND_LIBRARY_STORAGE_VERSION,
      library: {
        id: "library:local",
        name: "Local command library",
      },
      metadata: {
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
        migration: {
          originalVersion: 1,
          appliedMigrations: [
            expect.objectContaining({
              migrationId: "storage.v1.no-op",
              sourceVersion: 1,
              targetVersion: 1,
            }),
          ],
        },
      },
      sensitiveDataPolicy: defaultStorageSensitiveDataPolicy,
    });
  });

  it("represents storage success and failure without throwing for normal failures", () => {
    const library = buildLibrary();
    const snapshot = defineCommandLibraryStorageSnapshot({ library });
    const success = storageSuccess(snapshot, [
      createStorageWarning({
        code: "storage.warning.sample",
        message: "Sample warning metadata.",
        operation: "load",
      }),
    ]);
    const validation = validateCommandLibrary({ id: "", name: "", commands: [] });
    const failure = storageFailure(
      createStorageError({
        code: "storage.snapshot.invalid",
        message: "Loaded snapshot did not match the command library contract.",
        operation: "load",
        recoverable: true,
        validationIssues: validation.issues,
      }),
    );

    expect(success).toMatchObject({
      ok: true,
      value: snapshot,
      warnings: [
        {
          code: "storage.warning.sample",
          operation: "load",
        },
      ],
    });
    expect(failure).toMatchObject({
      ok: false,
      error: {
        code: "storage.snapshot.invalid",
        operation: "load",
        recoverable: true,
      },
      warnings: [],
    });
    expect(failure.error.validationIssues).toEqual(validation.issues);
  });

  it("allows storage adapters to satisfy the contract without filesystem or database details", async () => {
    const library = buildLibrary();
    let storedSnapshot: CommandLibraryStorageSnapshot | undefined;
    const adapter = {
      kind: "command-library-storage-adapter",
      adapterId: "test.in-memory-contract",
      async checkAvailability() {
        return storageSuccess({
          state: storedSnapshot === undefined ? "not-initialized" : "available",
          initialized: storedSnapshot !== undefined,
          ...(storedSnapshot === undefined
            ? {}
            : { currentStorageVersion: storedSnapshot.storageVersion }),
        });
      },
      async loadSnapshot() {
        if (storedSnapshot === undefined) {
          return storageFailure(
            createStorageError({
              code: "storage.not-initialized",
              message: "No snapshot has been stored in the contract sample.",
              operation: "load",
              recoverable: true,
            }),
          );
        }

        return storageSuccess(storedSnapshot);
      },
      async saveSnapshot(snapshot) {
        storedSnapshot = snapshot;
        return storageSuccess(snapshot);
      },
    } satisfies CommandLibraryStorageAdapter;
    const snapshot = defineCommandLibraryStorageSnapshot({ library });

    const initialAvailability = await adapter.checkAvailability();
    const initialLoad = await adapter.loadSnapshot();
    const saveResult = await adapter.saveSnapshot(snapshot);
    const loadResult = await adapter.loadSnapshot();

    expect(initialAvailability).toMatchObject({
      ok: true,
      value: { state: "not-initialized", initialized: false },
    });
    expect(initialLoad).toMatchObject({
      ok: false,
      error: { code: "storage.not-initialized", recoverable: true },
    });
    expect(saveResult).toMatchObject({ ok: true, value: snapshot });
    expect(loadResult).toMatchObject({ ok: true, value: snapshot });
  });

  it("represents explicit testable migration success and failure results", async () => {
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: buildLibrary(),
      metadata: defineStorageSnapshotMetadata(),
    });
    const noOpMigration = {
      id: "storage.v1.no-op",
      name: "No-op storage contract sample",
      description: "Proves the migration function contract without IO.",
      sourceVersion: 1,
      targetVersion: 1,
      destructiveBehavior: "none",
      async migrate(input) {
        return storageMigrationSuccess({
          migrationId: "storage.v1.no-op",
          sourceVersion: 1,
          targetVersion: 1,
          snapshot: input.snapshot,
        });
      },
    } satisfies StorageMigrationDefinition;
    const success = await noOpMigration.migrate({ snapshot, dryRun: true });
    const failure = storageMigrationFailure({
      migrationId: noOpMigration.id,
      sourceVersion: noOpMigration.sourceVersion,
      targetVersion: noOpMigration.targetVersion,
      error: createStorageMigrationError({
        code: "storage_migration.version_mismatch",
        message: "Snapshot version did not match the migration source version.",
        recoverable: true,
        migrationId: noOpMigration.id,
      }),
    });

    expect(noOpMigration.destructiveBehavior).toBe("none");
    expect(success).toMatchObject({
      ok: true,
      migrationId: "storage.v1.no-op",
      snapshot,
      recovery: {
        rollbackAvailable: false,
        backupRecommendedBeforeApply: true,
      },
    });
    expect(failure).toMatchObject({
      ok: false,
      error: {
        code: "storage_migration.version_mismatch",
        recoverable: true,
        migrationId: "storage.v1.no-op",
      },
    });
  });

  it("stores sensitive markers without storing raw prompted runtime values by default", () => {
    const sampleRuntimeValue = "sample-runtime-value";
    const snapshot = defineCommandLibraryStorageSnapshot({
      library: buildLibrary(),
    });
    const command = snapshot.library.commands[0];
    const variable = command?.variables[0];

    expect(snapshot.sensitiveDataPolicy).toEqual({
      rawPromptedSensitiveRuntimeValues: "not-stored-by-default",
      sensitiveMarkers: "stored",
      commandTemplates: "stored",
      nonSecretDefaults: "stored",
      disclosure: "storage-may-expose-command-text-paths-metadata-and-defaults",
    });
    expect(command?.commandTemplate).toBe("deploy --value {{runtime_value}}");
    expect(command?.commandTemplate).not.toContain(sampleRuntimeValue);
    expect(variable?.name).toBe("runtime_value");
    expect(variable?.defaultValue).toEqual({ kind: "not-provided" });
    expect(variable?.sensitivity).toEqual({
      kind: "sensitive",
      label: "prompted at runtime",
    });
  });
});
