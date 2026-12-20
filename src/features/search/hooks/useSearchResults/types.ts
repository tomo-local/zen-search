/**
 * useSearchResults関連の型定義
 */

import type { Kind, Result, ResultScope } from "@/services/result";
import type { SearchEngineValue } from "@/services/storage/types";
import type { ERROR_CODES, ERROR_MESSAGE_KEYS } from "./constants";

/** ローディング状態 */
export type LoadingState = "idle" | "loading" | "success" | "error";

/** 検索結果の取得パラメータ */
export interface UseSearchResultsParams {
  /** 検索クエリ */
  query?: string;
  /** 検索対象のカテゴリ */
  categories: Kind[];
  /** 取得する最大件数。デフォルト: 1000 */
  maxCount?: number;
  /** 有効な検索エンジン一覧 */
  searchEngines?: SearchEngineValue[];
  /**
   * オンラインのサジェスト取得が有効か（表示用）。
   * キャッシュキーと再検索のきっかけにだけ使い、バックグラウンドへは送らない。
   * 取得するかどうかはバックグラウンドが保存された設定で決める。
   */
  suggestionsEnabled?: boolean;
}

/** 検索結果のオプション */
export interface UseSearchResultsOptions {
  /** キャッシュを有効にするか。デフォルト: true */
  enableCache?: boolean;
  /** キャッシュの有効期限（ミリ秒）。デフォルト: 60000 (1分) */
  cacheExpireMs?: number;
  /** リトライを有効にするか。デフォルト: true */
  enableRetry?: boolean;
  /** リトライの最大回数。デフォルト: 3 */
  maxRetries?: number;
  /** リトライの待機時間（ミリ秒）。デフォルト: 1000 */
  retryDelayMs?: number;
  /** タイムアウト時間（ミリ秒）。デフォルト: 10000 (10秒) */
  timeoutMs?: number;
}

/** エラーコード */
export type ResultErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** エラーメッセージの翻訳キー（src/locales） */
export type ResultErrorMessageKey =
  (typeof ERROR_MESSAGE_KEYS)[keyof typeof ERROR_MESSAGE_KEYS];

/** エラー情報 */
export interface ResultError {
  /** エラーコード */
  code: ResultErrorCode;
  /** 表示するメッセージの翻訳キー（src/locales）。表示する側で翻訳する */
  messageKey: ResultErrorMessageKey;
  /** 元のエラー */
  originalError?: unknown;
}

/** キャッシュエントリ */
export interface CacheEntry<T> {
  /** キャッシュされたデータ */
  data: T;
  /** キャッシュの作成時刻 */
  timestamp: number;
  /** キャッシュキー */
  key: string;
  /** 問い合わせた範囲。変更のあった種類のキャッシュだけを消すのに使う */
  scope?: ResultScope;
  /** 問い合わせたカテゴリ。変更のあった種類のキャッシュだけを消すのに使う */
  categories?: Kind[];
}

/**
 * 今の検索で受け取った範囲ごとの結果。
 * key は受け取った時点の検索（generateCacheKey）で、今の検索と同じときだけ表示に使う。
 */
export interface ResultPart {
  key: string;
  /** done: 受け取った / failed: 取得に失敗した */
  status: "done" | "failed";
  data: Result<Kind>[];
}

/** useSearchResultsの戻り値 */
export interface UseSearchResultsReturn {
  /** 検索結果 */
  results: Result<Kind>[];
  /** ローディング状態 */
  loadingState: LoadingState;
  /** ローディング中かどうか（後方互換性のため） */
  loading: boolean;
  /** エラー情報 */
  error: ResultError | null;
  /** 結果を再取得 */
  refresh: () => Promise<void>;
  /** キャッシュをクリア */
  clearCache: () => void;
  /** 閉じたタブを結果から即時に除く。以後の検索結果にも出さない */
  removeTabResult: (tabId: number) => void;
  /** リトライ */
  retry: () => Promise<void>;
}
