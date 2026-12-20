import type * as Type from "./types";

/** Searches and retrieves browser bookmarks. */
export interface BookmarkService {
  /** Searches bookmarks by query, or returns all if no query is provided. */
  query: (request: Type.QueryBookmarksRequest) => Promise<Type.Bookmark[]>;
  /** Returns the most recently added bookmarks. */
  getRecent: (
    request: Type.GetRecentBookmarksRequest,
  ) => Promise<Type.Bookmark[]>;
  /** Returns the bookmarks whose URL is exactly the given URL. */
  findByUrl: (
    request: Type.FindBookmarksByUrlRequest,
  ) => Promise<Type.Bookmark[]>;
  /** Adds a bookmark to "Other bookmarks". */
  add: (request: Type.AddBookmarkRequest) => Promise<void>;
}
