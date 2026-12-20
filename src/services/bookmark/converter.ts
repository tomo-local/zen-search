/**
 * Bookmark Converter - chrome.bookmarks.BookmarkTreeNodeをBookmark型に変換
 */

import { getFaviconUrl } from "@/services/core/favicon";
import type { Bookmark } from "./types";

export function convertBookmark(
  bookmark: chrome.bookmarks.BookmarkTreeNode,
): Bookmark {
  return {
    // ブックマーク ID から決める（検索し直しても同じ行は同じ id）
    id: `bookmark-${bookmark.id}`,
    type: "Bookmark",
    title: bookmark.title || "",
    url: bookmark.url || "",
    data: {
      ...bookmark,
      favIconUrl: bookmark.url ? getFaviconUrl(bookmark.url) : undefined,
    },
  };
}
