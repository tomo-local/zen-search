/**
 * useSearchResults関連の定数
 */

import type { UseSearchResultsOptions } from "./types";

/** デフォルトオプション */
export const DEFAULT_OPTIONS: Required<UseSearchResultsOptions> = {
  enableCache: true,
  cacheExpireMs: 60000, // 1分
  enableRetry: true,
  maxRetries: 3,
  retryDelayMs: 1000, // 1秒
  timeoutMs: 10000, // 10秒
};

/** デフォルトの最大取得件数 */
export const DEFAULT_MAX_COUNT = 1000;

/**
 * タブ・ブックマーク・履歴の変更通知を受けてから再検索するまでの待ち時間（ミリ秒）。
 * ページの読み込みなどで通知が続けて届いても、再検索は最後の一回だけにする
 */
export const INVALIDATE_DEBOUNCE_MS = 300;

/** キャッシュの最大エントリ数（FIFO eviction） */
export const MAX_CACHE_SIZE = 50;

/** エラーコード */
export const ERROR_CODES = {
  TIMEOUT: "TIMEOUT",
  NETWORK: "NETWORK",
  UNKNOWN: "UNKNOWN",
  MAX_RETRIES: "MAX_RETRIES",
} as const;

/** エラーコードごとのメッセージ（src/locales のキー）。表示する側で翻訳する */
export const ERROR_MESSAGE_KEYS = {
  TIMEOUT: "errors.searchTimeout",
  NETWORK: "errors.searchNetwork",
  UNKNOWN: "errors.searchUnknown",
  MAX_RETRIES: "errors.searchMaxRetries",
} as const;
