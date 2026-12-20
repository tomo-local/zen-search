/**
 * Tab Converter - タブデータの変換を担当
 * 責任: chrome.tabs.Tab → Tab への変換ロジック
 */

import { getFaviconUrl } from "@/services/core/favicon";
import type { Tab } from "./types";

/**
 * Result の id はタブ ID から決める。検索し直しても同じ行は同じ id になり、
 * React の key が変わらないので一覧が作り直されない。
 */
export const convertTabToData = (newTab: chrome.tabs.Tab): Tab => ({
  id: `tab-${newTab.id ?? 0}`,
  type: "Tab",
  title: newTab.title || "",
  url: newTab.url || "",
  data: {
    ...newTab,
    id: newTab.id ?? 0,
    lastAccessed: newTab.lastAccessed ?? 0,
    // サイトへ直接取りに行かないよう、tab.favIconUrl は読まずに _favicon を使う。
    // アイコンの無いタブは既定のアイコンにするため、favIconUrl があるときだけ作る
    favIconUrl:
      newTab.favIconUrl && newTab.url ? getFaviconUrl(newTab.url) : undefined,
  },
});
