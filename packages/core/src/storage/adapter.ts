import type { CommandLibraryStorageSnapshot } from "./snapshot.ts";
import type { StorageResult } from "./result.ts";

export type StorageAvailabilityState =
  | "available"
  | "not-initialized"
  | "unavailable";

export interface StorageAvailability {
  readonly state: StorageAvailabilityState;
  readonly initialized: boolean;
  readonly currentStorageVersion?: number;
  readonly message?: string;
}

export interface CommandLibraryStorageAdapter {
  readonly kind: "command-library-storage-adapter";
  readonly adapterId: string;
  checkAvailability(): Promise<StorageResult<StorageAvailability>>;
  loadSnapshot(): Promise<StorageResult<CommandLibraryStorageSnapshot>>;
  saveSnapshot(
    snapshot: CommandLibraryStorageSnapshot,
  ): Promise<StorageResult<CommandLibraryStorageSnapshot>>;
}
