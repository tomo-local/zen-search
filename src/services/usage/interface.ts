import type * as Type from "./types";

/**
 * Records which results the user selects, in chrome.storage.local only (never synced).
 * Keeps at most MAX_USAGE_ENTRIES records and drops the oldest first.
 */
export interface UsageService {
  /** Returns all records, oldest first. Returns an empty list when nothing is stored or reading fails. */
  getEntries: () => Promise<Type.UsageEntry[]>;
  /** Appends a record for the selected URL. */
  record: (request: Type.RecordUsageRequest) => Promise<void>;
  /** Deletes all records. */
  clear: () => Promise<void>;
}
