export interface Tab {
  id: string;
  type: "Tab";
  title: string;
  url: string;
  data: chrome.tabs.Tab & { id: number; lastAccessed: number };
}

export interface QueryTabsRequest {
  query?: string;
  option?: QueryOption;
}

export type QueryOption = Pick<chrome.tabs.QueryInfo, "currentWindow"> & {
  count?: number;
};

/**
 * 結果の開き方
 * - `foreground`: 新しいタブを前面に開く（既定）
 * - `background`: 新しいタブを裏で開く
 * - `newWindow`: 新しいウィンドウに開く
 * - `currentTab`: 今のタブに開く
 */
export type OpenDisposition =
  | "foreground"
  | "background"
  | "newWindow"
  | "currentTab";

export const OPEN_DISPOSITIONS: readonly OpenDisposition[] = [
  "foreground",
  "background",
  "newWindow",
  "currentTab",
];

/**
 * 値が開き方として正しいかを確かめる型ガード
 * @param value - 確かめる値
 * @returns 開き方のいずれかなら true
 */
export function isOpenDisposition(value: unknown): value is OpenDisposition {
  return (
    typeof value === "string" &&
    (OPEN_DISPOSITIONS as readonly string[]).includes(value)
  );
}

export interface CreateTabRequest {
  url: string;
  /** 開き方。省略時は `foreground` */
  disposition?: OpenDisposition;
}

export interface UpdateTabRequest {
  tabId: number;
  windowId: number;
}

export interface RemoveTabRequest {
  tabId: number;
}
