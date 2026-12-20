/**
 * Window Service Converter - 内部データ変換関数
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

import { getFaviconUrl } from "@/services/core/favicon";
import { i18n } from "@/shared/lib/i18n";
import { toResultId } from "./helper";
import type { Window } from "./types";

/**
 * ウィンドウの名前。前面のタブの題名と、ほかのタブの数（「GitHub ほか12タブ」）。
 * タブが一つだけなら題名だけにする
 * @param title - 前面のタブの題名
 * @param tabCount - タブの数
 */
export const formatWindowTitle = (title: string, tabCount: number): string => {
  const others = tabCount - 1;
  if (others < 1) return title;
  // 題名は翻訳に渡さない（" | " を含む題名で、複数形の切り分けが壊れないように）
  return `${title} ${i18n.t("windows.others", others)}`;
};

/**
 * chrome.windows.Window（タブ付き）を結果に変える。タブが無いウィンドウは null
 * @param window - chrome.windows.getAll({ populate: true }) の一件
 * @param number - 作った順の番号
 * @param currentId - 今のウィンドウの ID
 */
export const convertWindow = (
  window: chrome.windows.Window,
  number: number,
  currentId: number | undefined,
): Window | null => {
  const tabs = window.tabs ?? [];
  if (window.id === undefined || tabs.length === 0) return null;
  const active = tabs.find((t) => t.active) ?? tabs[0];
  if (active?.id === undefined) return null;
  const activeTabTitle = active.title || active.url || "";
  const url = active.url || "";
  return {
    id: toResultId(window.id),
    type: "Window",
    title: formatWindowTitle(activeTabTitle, tabs.length),
    url,
    data: {
      id: window.id,
      activeTabId: active.id,
      activeTabTitle,
      tabCount: tabs.length,
      number,
      current: window.id === currentId,
      lastAccessed: Math.max(0, ...tabs.map((t) => t.lastAccessed ?? 0)),
      // サイトへ直接取りに行かないよう、tab.favIconUrl は読まずに _favicon を使う
      favIconUrl: active.favIconUrl && url ? getFaviconUrl(url) : undefined,
    },
  };
};
