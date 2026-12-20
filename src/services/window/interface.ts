import type * as Type from "./types";

/** Lists the open browser windows (chrome.windows needs no permission). */
export interface WindowService {
  /**
   * Returns the open normal windows, most recently used first, with the current window last.
   * Each window is numbered by creation order (1, 2, ...).
   */
  query: (request: Type.QueryWindowsRequest) => Promise<Type.Window[]>;
}
