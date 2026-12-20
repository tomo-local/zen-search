import type * as Type from "./types";

/** Manages browser tabs: query, create, activate, and remove. */
export interface TabService {
  /** Returns all open tabs sorted by last accessed time. */
  query: (request: Type.QueryTabsRequest) => Promise<Type.Tab[]>;
  /** Opens the given URL in a new foreground/background tab, a new window, or the current tab. */
  create: (request: Type.CreateTabRequest) => Promise<void>;
  /** Activates the specified tab and focuses its window. */
  update: (request: Type.UpdateTabRequest) => Promise<void>;
  /** Closes the specified tab. */
  remove: (request: Type.RemoveTabRequest) => Promise<void>;
  /** Returns the normal windows with their tabs (in tab order) and the last focused normal window. */
  getWindows: () => Promise<Type.GetWindowsResponse>;
  /** Closes the specified tabs. */
  removeMany: (request: Type.RemoveTabsRequest) => Promise<void>;
  /** Moves the specified tabs, in the given order, to the window and index. */
  move: (request: Type.MoveTabsRequest) => Promise<void>;
  /** Pins or unpins the given tabs. */
  setPinned: (request: Type.SetPinnedRequest) => Promise<void>;
  /** Mutes or unmutes the given tabs. */
  setMuted: (request: Type.SetMutedRequest) => Promise<void>;
  /** Duplicates the given tabs, one after another in the given order. */
  duplicate: (request: Type.TabIdsRequest) => Promise<void>;
  /** Reloads the given tabs. */
  reload: (request: Type.TabIdsRequest) => Promise<void>;
  /** Moves the tab into a new focused window and returns the window id. */
  createWindowWithTab: (
    request: Type.CreateWindowWithTabRequest,
  ) => Promise<number>;
}
