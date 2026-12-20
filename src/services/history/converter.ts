import { getFaviconUrl } from "@/services/core/favicon";
import type * as Type from "./types";

export const convertItemToHistory = (
  history: chrome.history.HistoryItem,
): Type.History => {
  return {
    // 履歴の ID から決める（検索し直しても同じ行は同じ id）
    id: `history-${history.id}`,
    type: "History",
    title: history.title || "",
    url: history.url || "",
    data: {
      ...history,
      favIconUrl: history.url ? getFaviconUrl(history.url) : undefined,
    },
  };
};
