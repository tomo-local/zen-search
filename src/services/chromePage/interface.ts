import type * as Type from "./types";

/** Searches Chrome's built-in pages (chrome://settings and others) from a local list. */
export interface ChromePageService {
  /** Returns the pages that match the query, closest first. An empty query returns every page in list order. */
  query: (request: Type.QueryChromePagesRequest) => Promise<Type.ChromePage[]>;
}
