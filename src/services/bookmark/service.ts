/**
 * Bookmark Service - マイクロサービス形式のブックマーク管理サービス
 * 責任: ブックマークの検索、作成、更新、削除を担当
 */

import { convertBookmark } from "./converter";
import { filterValidBookmarks } from "./helper";
import type { BookmarkService } from "./interface";
import { BookmarkServiceError, logger, toError } from "./internal";
import type * as Type from "./types";

const queryBookmarks = async ({
  query,
  option,
}: Type.QueryBookmarksRequest): Promise<Type.Bookmark[]> => {
  try {
    const count = option?.count;
    let nodes: chrome.bookmarks.BookmarkTreeNode[];

    if (query) {
      nodes = await chrome.bookmarks.search({ query });
    } else {
      const tree = await chrome.bookmarks.getTree();
      nodes = filterValidBookmarks(tree);
    }

    const bookmarks = nodes
      .filter((n) => !!n.url)
      .slice(0, count)
      .map(convertBookmark);

    return bookmarks;
  } catch (error) {
    logger.error("Failed to query bookmarks:", error, {
      payload: { query, option },
    });
    throw new BookmarkServiceError("Failed to query bookmarks", toError(error));
  }
};

const getRecentBookmarks = async ({
  option,
}: Type.GetRecentBookmarksRequest): Promise<Type.Bookmark[]> => {
  try {
    const count = option?.count || 10;

    const response = await chrome.bookmarks.getRecent(count);
    const bookmarks = filterValidBookmarks(response).map(convertBookmark);

    return bookmarks;
  } catch (error) {
    logger.error("Failed to get recent bookmarks:", error, {
      payload: { option },
    });
    throw new BookmarkServiceError(
      "Failed to get recent bookmarks",
      toError(error),
    );
  }
};

const findBookmarksByUrl = async ({
  url,
}: Type.FindBookmarksByUrlRequest): Promise<Type.Bookmark[]> => {
  try {
    const nodes = await chrome.bookmarks.search({ url });
    return nodes.filter((n) => !!n.url).map(convertBookmark);
  } catch (error) {
    logger.error("Failed to find bookmarks by URL:", error, {
      payload: { url },
    });
    throw new BookmarkServiceError(
      "Failed to find bookmarks by URL",
      toError(error),
    );
  }
};

const addBookmark = async ({
  url,
  title,
}: Type.AddBookmarkRequest): Promise<void> => {
  try {
    logger.info(`Adding bookmark: ${url}`);
    // parentId を省くと「その他のブックマーク」に入る
    await chrome.bookmarks.create({ url, title });
  } catch (error) {
    logger.error("Failed to add bookmark:", error, { payload: { url } });
    throw new BookmarkServiceError("Failed to add bookmark", toError(error));
  }
};

const createBookmarkService = (): BookmarkService => ({
  query: queryBookmarks,
  getRecent: getRecentBookmarks,
  findByUrl: findBookmarksByUrl,
  add: addBookmark,
});

export const bookmarkService = createBookmarkService();
