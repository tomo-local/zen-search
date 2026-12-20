/**
 * Storage Service Types - Chrome storage関連の型定義
 */

export enum SyncStorageKey {
  Theme = "theme",
  ViewMode = "viewMode",
  SearchEngines = "searchEngines",
  SuggestionsEnabled = "suggestionsEnabled",
  EmacsBindingsEnabled = "emacsBindingsEnabled",
  SearchKeywords = "searchKeywords",
}

export type ThemeValue = "light" | "dark" | "system";
export type ViewModeValue = "popup" | "sidepanel";
export type SearchEngineValue =
  | "google"
  | "bing"
  | "duckduckgo"
  | "brave"
  | "ecosia"
  | "yahoo_japan"
  | "perplexity";

/**
 * キーワード検索の一件（#333）。`gh react` と打つと url の `%s` を検索語に置き換えて開く
 */
export interface SearchKeywordValue {
  /** 最初に打つ語（空白なし。大文字小文字は区別しない） */
  keyword: string;
  /** 行に出す名前（例 "GitHub"） */
  name: string;
  /** 開く先。`%s` を検索語（URL エンコード済み）に置き換える */
  url: string;
}

export interface SyncStorage {
  [SyncStorageKey.Theme]: ThemeValue;
  [SyncStorageKey.ViewMode]: ViewModeValue;
  [SyncStorageKey.SearchEngines]: SearchEngineValue[];
  [SyncStorageKey.SuggestionsEnabled]: boolean;
  [SyncStorageKey.EmacsBindingsEnabled]: boolean;
  [SyncStorageKey.SearchKeywords]: SearchKeywordValue[];
}

// リクエスト型定義
export interface GetStorageRequest<K extends SyncStorageKey> {
  key: K;
}

export interface SetStorageRequest<K extends SyncStorageKey> {
  key: K;
  value: SyncStorage[K];
}

export interface SetThemeRequest {
  theme: ThemeValue;
}
