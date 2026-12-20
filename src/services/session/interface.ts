import type * as Type from "./types";

/** Searches and restores recently closed tabs and windows. */
export interface SessionService {
  /** Returns recently closed tabs and windows, most recent first. */
  query: (request: Type.QuerySessionsRequest) => Promise<Type.Session[]>;
  /** Restores the closed tab or window with the given session ID, or the most recently closed one when the ID is omitted. */
  restore: (request: Type.RestoreSessionRequest) => Promise<void>;
}
