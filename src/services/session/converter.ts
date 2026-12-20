/**
 * Session Service Converter - 内部データ変換関数
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

import { getFaviconUrl } from "@/services/core/favicon";
import { toResultId } from "./helper";
import type * as Type from "./types";

const convertTab = (
  tab: chrome.tabs.Tab,
  lastModified: number,
): Type.Session | null => {
  if (!tab.sessionId) return null;
  const url = tab.url ?? "";
  const title = tab.title || url;
  return {
    id: toResultId(tab.sessionId),
    type: "Session",
    title,
    url,
    data: {
      sessionId: tab.sessionId,
      kind: "tab",
      title,
      url,
      // サイトへ直接取りに行かないよう、_favicon を使う(タブの結果と同じ)
      favIconUrl: tab.favIconUrl && url ? getFaviconUrl(url) : undefined,
      lastModified,
      tabCount: 1,
    },
  };
};

const convertWindow = (
  window: chrome.windows.Window,
  lastModified: number,
): Type.Session | null => {
  if (!window.sessionId) return null;
  const tabs = window.tabs ?? [];
  const first = tabs.find((tab) => tab.active) ?? tabs[0];
  const url = first?.url ?? "";
  // ウィンドウ内のどのタブの名前でも引けるように、全タブの名前をつなぐ
  const title =
    tabs
      .map((tab) => tab.title || tab.url || "")
      .filter(Boolean)
      .join(" / ") || url;
  return {
    id: toResultId(window.sessionId),
    type: "Session",
    title,
    url,
    data: {
      sessionId: window.sessionId,
      kind: "window",
      title,
      url,
      favIconUrl: first?.favIconUrl && url ? getFaviconUrl(url) : undefined,
      lastModified,
      tabCount: tabs.length,
    },
  };
};

/** chrome.sessions.Session をドメイン型に変換する。復元できないもの(sessionId なし)は null */
export const convertSession = (
  session: chrome.sessions.Session,
): Type.Session | null => {
  if (session.tab) return convertTab(session.tab, session.lastModified);
  if (session.window)
    return convertWindow(session.window, session.lastModified);
  return null;
};
