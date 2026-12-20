/**
 * Storage Helper - Chrome storage関連のヘルパー関数
 */

import { UTILITY_NAMES } from "@/services/action/intent";
import type {
  SearchEngineValue,
  SearchKeywordValue,
  SyncStorage,
  SyncStorageKey,
  ThemeValue,
  ViewModeValue,
} from "./types";

/**
 * Promise化されたchrome.storage.sync.get
 */
export const chromeStorageGet = <K extends SyncStorageKey>(
  key: K,
): Promise<SyncStorage[K] | undefined> => {
  return new Promise((resolve, reject) => {
    chrome.storage.sync.get(key, (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }
      resolve(result[key] as SyncStorage[K] | undefined);
    });
  });
};

/**
 * Promise化されたchrome.storage.sync.set
 */
export const chromeStorageSet = <K extends SyncStorageKey>(
  key: K,
  value: SyncStorage[K],
): Promise<boolean> => {
  return new Promise((resolve, reject) => {
    chrome.storage.sync.set({ [key]: value }, () => {
      if (chrome.runtime.lastError) {
        return reject(chrome.runtime.lastError);
      }
      resolve(true);
    });
  });
};

/**
 * デフォルトテーマ値を取得
 */
export const getDefaultTheme = (): ThemeValue => "system";

/**
 * テーマ値のバリデーション
 */
export const isValidTheme = (value: unknown): value is ThemeValue => {
  return ["light", "dark", "system"].includes(value as string);
};

/**
 * デフォルト表示モード値を取得
 */
export const getDefaultViewMode = (): ViewModeValue => "popup";

/**
 * 表示モード値のバリデーション
 */
export const isValidViewMode = (value: unknown): value is ViewModeValue => {
  return ["popup", "sidepanel"].includes(value as string);
};

const VALID_SEARCH_ENGINES: SearchEngineValue[] = [
  "google",
  "bing",
  "duckduckgo",
  "brave",
  "ecosia",
  "yahoo_japan",
  "perplexity",
];

/**
 * デフォルト有効検索エンジン一覧を取得
 */
export const getDefaultSearchEngines = (): SearchEngineValue[] => ["google"];

/**
 * 検索エンジン値のバリデーション（単体）
 */
export const isValidSearchEngine = (
  value: unknown,
): value is SearchEngineValue => {
  return VALID_SEARCH_ENGINES.includes(value as SearchEngineValue);
};

/**
 * 検索エンジン配列のバリデーション
 */
export const isValidSearchEngines = (
  value: unknown,
): value is SearchEngineValue[] => {
  return (
    Array.isArray(value) && value.length > 0 && value.every(isValidSearchEngine)
  );
};

/**
 * オンラインのサジェスト取得の既定値。既定はオン（従来どおりの挙動）
 */
export const getDefaultSuggestionsEnabled = (): boolean => true;

/**
 * サジェスト取得の有効・無効値のバリデーション
 */
export const isValidSuggestionsEnabled = (value: unknown): value is boolean => {
  return typeof value === "boolean";
};

/**
 * Emacs 風のキー操作（Ctrl+N / Ctrl+P）の既定値。既定はオフ
 */
export const getDefaultEmacsBindingsEnabled = (): boolean => false;

/**
 * Emacs 風のキー操作の有効・無効値のバリデーション
 */
export const isValidEmacsBindingsEnabled = (
  value: unknown,
): value is boolean => {
  return typeof value === "boolean";
};

/** キーワード検索の上限（chrome.storage.sync の 1 項目 8KB に収めるため） */
export const SEARCH_KEYWORD_LIMITS = {
  count: 50,
  keyword: 32,
  name: 40,
  url: 1000,
} as const;

/**
 * 初めから入れておくキーワード検索（#333）。設定で変更・削除できる
 */
export const getDefaultSearchKeywords = (): SearchKeywordValue[] => [
  { keyword: "gh", name: "GitHub", url: "https://github.com/search?q=%s" },
  {
    keyword: "yt",
    name: "YouTube",
    url: "https://www.youtube.com/results?search_query=%s",
  },
  {
    keyword: "w",
    name: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Special:Search?search=%s",
  },
  { keyword: "npm", name: "npm", url: "https://www.npmjs.com/search?q=%s" },
  {
    keyword: "mdn",
    name: "MDN",
    url: "https://developer.mozilla.org/search?q=%s",
  },
];

/**
 * キーワード検索の URL のひな形として正しいか（http(s) で、`%s` を含む）
 */
export const isValidSearchKeywordUrl = (url: string): boolean => {
  if (url.length > SEARCH_KEYWORD_LIMITS.url || !url.includes("%s")) {
    return false;
  }
  try {
    const parsed = new URL(url.replaceAll("%s", "test"));
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

/**
 * キーワード検索の一件のバリデーション
 *
 * キーワードは空白を含まず `>` で始まらない（コマンドモードと取り違えない）。
 * 名前は空でない。URL は isValidSearchKeywordUrl。
 */
export const isValidSearchKeyword = (
  value: unknown,
): value is SearchKeywordValue => {
  if (typeof value !== "object" || value === null) return false;
  const { keyword, name, url } = value as Record<string, unknown>;
  return (
    typeof keyword === "string" &&
    keyword.length > 0 &&
    keyword.length <= SEARCH_KEYWORD_LIMITS.keyword &&
    !/\s/.test(keyword) &&
    !/^[>＞]/.test(keyword) &&
    typeof name === "string" &&
    name.trim().length > 0 &&
    name.length <= SEARCH_KEYWORD_LIMITS.name &&
    typeof url === "string" &&
    isValidSearchKeywordUrl(url)
  );
};

/**
 * キーワードとして選べない語か（大文字小文字は区別しない）
 *
 * - 予約した語（UTILITY_NAMES。開発者向けの変換 #341 で使う）。キーワードはそれより先に
 *   判定されるので、登録すると変換が使えなくなる
 * - `site:` を含むもの（#335 の絞り込みと取り違えない）
 * - `>` で始まるもの（コマンドモード #330 と取り違えない）
 */
export const isReservedSearchKeyword = (keyword: string): boolean => {
  const lower = keyword.toLowerCase();
  return (
    (UTILITY_NAMES as readonly string[]).includes(lower) ||
    lower.includes("site:") ||
    /^[>＞]/.test(lower)
  );
};

/**
 * 保存してよい一覧か（isValidSearchKeywords に加えて、予約した語を含まない）
 *
 * 読むときは isValidSearchKeywords だけを使う。予約した語が後から増えても、
 * 同期済みの一覧が丸ごと既定に戻らないようにするため（その行は検索で使われないだけ）。
 */
export const isSavableSearchKeywords = (
  value: unknown,
): value is SearchKeywordValue[] =>
  isValidSearchKeywords(value) &&
  !value.some((k) => isReservedSearchKeyword(k.keyword));

/**
 * キーワード検索の一覧のバリデーション
 *
 * 空の一覧は正しい（全部消したときは空のまま残す。既定に戻さない）。
 * キーワードは大文字小文字を区別せずに重ならない。
 */
export const isValidSearchKeywords = (
  value: unknown,
): value is SearchKeywordValue[] => {
  if (!Array.isArray(value)) return false;
  if (value.length > SEARCH_KEYWORD_LIMITS.count) return false;
  if (!value.every(isValidSearchKeyword)) return false;
  const keys = value.map((v) => v.keyword.toLowerCase());
  return new Set(keys).size === keys.length;
};
