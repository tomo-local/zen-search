/**
 * useSearchResults - 検索結果の取得と管理を行うhook
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Kind, Result } from "@/services/result";
import { runtimeService } from "@/services/runtime";
import {
  DEFAULT_MAX_COUNT,
  DEFAULT_OPTIONS,
  ERROR_CODES,
  ERROR_MESSAGES,
  MAX_CACHE_SIZE,
} from "./constants";
import {
  excludeRemovedTabs,
  generateCacheKey,
  isCacheValid,
  isInvalidateCacheMessage,
  withRetry,
  withTimeout,
} from "./helper";
import type {
  CacheEntry,
  LoadingState,
  ResultError,
  UseSearchResultsOptions,
  UseSearchResultsParams,
  UseSearchResultsReturn,
} from "./types";

/**
 * 検索結果の取得と管理を行うhook
 *
 * @description
 * このhookは以下の機能を提供します：
 * - 検索結果の取得
 * - キャッシュ機能（重複リクエスト防止）
 * - エラーハンドリング（タイムアウト、ネットワークエラー）
 * - リトライ機能（失敗時の自動再試行）
 * - ローディング状態の詳細管理（idle, loading, success, error）
 *
 * @param params - 検索パラメータ
 * @param options - オプション設定
 * @returns 検索結果と操作関数
 *
 * @example
 * ```tsx
 * const {
 *   results,
 *   loadingState,
 *   error,
 *   refresh,
 * } = useSearchResults(
 *   { query: "test", categories: ["Tab", "History"] },
 *   { enableCache: true, maxRetries: 3 }
 * );
 * ```
 */
export default function useSearchResults(
  params: UseSearchResultsParams,
  options: UseSearchResultsOptions = {},
): UseSearchResultsReturn {
  const maxCount = params.maxCount || DEFAULT_MAX_COUNT;

  const opts = useRef({ ...DEFAULT_OPTIONS, ...options }).current;

  const [results, setResults] = useState<Result<Kind>[]>([]);
  const [loadingState, setLoadingState] = useState<LoadingState>("idle");
  const [error, setError] = useState<ResultError | null>(null);

  // キャッシュ（Ref使用で再レンダリングを防ぐ）
  const cacheRef = useRef<Map<string, CacheEntry<Result<Kind>[]>>>(new Map());

  // リクエストID（古いレスポンスを無視するため）
  const requestIdRef = useRef(0);

  // 閉じたタブの id。実行中の検索や再検索の結果で、閉じた行が戻らないようにする
  const removedTabIdsRef = useRef<Set<number>>(new Set());

  /**
   * 検索結果を取得（内部関数）
   */
  const fetchResults = useCallback(
    async (
      query: string | undefined,
      categories: Kind[],
      searchEngines: UseSearchResultsParams["searchEngines"],
      suggestionsEnabled: UseSearchResultsParams["suggestionsEnabled"],
    ): Promise<Result<Kind>[]> => {
      // キャッシュキー生成（設定を切り替えたら古い結果を使わない）
      const cacheKey = generateCacheKey(
        query,
        categories,
        searchEngines,
        suggestionsEnabled,
      );

      // キャッシュチェック
      if (opts.enableCache) {
        const cached = cacheRef.current.get(cacheKey);
        if (cached && isCacheValid(cached, opts.cacheExpireMs)) {
          return cached.data;
        }
      }

      // API呼び出し
      const fetchFn = async () => {
        const results = await runtimeService.queryResults({
          filters: { query, categories, count: maxCount, searchEngines },
        });
        return results;
      };

      // タイムアウト + リトライ付き実行
      let fetchedResults: Result<Kind>[];

      if (opts.enableRetry) {
        fetchedResults = await withRetry(
          () => withTimeout(fetchFn(), opts.timeoutMs),
          opts.maxRetries,
          opts.retryDelayMs,
        );
      } else {
        fetchedResults = await withTimeout(fetchFn(), opts.timeoutMs);
      }

      // キャッシュに保存（FIFO eviction でサイズ上限を維持）
      if (opts.enableCache) {
        cacheRef.current.set(cacheKey, {
          data: fetchedResults,
          timestamp: Date.now(),
          key: cacheKey,
        });
        if (cacheRef.current.size > MAX_CACHE_SIZE) {
          const oldestKey = cacheRef.current.keys().next().value;
          if (oldestKey !== undefined) cacheRef.current.delete(oldestKey);
        }
      }

      return fetchedResults;
    },
    [opts, maxCount],
  );

  /**
   * 検索を実行
   * @param silent - true なら読み込み中の表示にしない（キャッシュ無効化による裏での再検索用）
   */
  const executeSearch = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      const requestId = ++requestIdRef.current;
      if (!silent) setLoadingState("loading");
      setError(null);

      try {
        const results = await fetchResults(
          params.query,
          params.categories,
          params.searchEngines,
          params.suggestionsEnabled,
        );
        if (requestId !== requestIdRef.current) return;
        setResults(excludeRemovedTabs(results, removedTabIdsRef.current));
        setLoadingState("success");
      } catch (err) {
        const error = err as Error;
        let resultError: ResultError;

        if (error.message === "TIMEOUT") {
          resultError = {
            message: ERROR_MESSAGES.TIMEOUT,
            code: ERROR_CODES.TIMEOUT,
            originalError: err,
          };
        } else if (error.message.includes("MAX_RETRIES")) {
          resultError = {
            message: ERROR_MESSAGES.MAX_RETRIES,
            code: ERROR_CODES.MAX_RETRIES,
            originalError: err,
          };
        } else if (error.message.includes("network")) {
          resultError = {
            message: ERROR_MESSAGES.NETWORK,
            code: ERROR_CODES.NETWORK,
            originalError: err,
          };
        } else {
          resultError = {
            message: ERROR_MESSAGES.UNKNOWN,
            code: ERROR_CODES.UNKNOWN,
            originalError: err,
          };
        }

        if (requestId !== requestIdRef.current) return;
        setError(resultError);
        setLoadingState("error");
        console.error("Failed to fetch search results:", err);
      }
    },
    [
      fetchResults,
      params.query,
      params.categories,
      params.searchEngines,
      params.suggestionsEnabled,
    ],
  );

  /**
   * キャッシュをクリア
   */
  const clearCache = useCallback(() => {
    cacheRef.current.clear();
  }, []);

  /**
   * 閉じたタブを結果から即時に除く
   */
  const removeTabResult = useCallback(
    (tabId: number) => {
      removedTabIdsRef.current.add(tabId);
      setResults((prev) => excludeRemovedTabs(prev, removedTabIdsRef.current));
      // 除いた結果がキャッシュから戻らないようにする
      clearCache();
    },
    [clearCache],
  );

  /**
   * 再取得（キャッシュをクリアして再検索）
   */
  const refresh = useCallback(async () => {
    clearCache();
    await executeSearch();
  }, [clearCache, executeSearch]);

  /**
   * リトライ（エラー時に再実行）
   */
  const retry = useCallback(async () => {
    if (loadingState === "error") {
      await executeSearch();
    }
  }, [loadingState, executeSearch]);

  // パラメータ変更時に自動実行
  useEffect(() => {
    executeSearch();
  }, [executeSearch]);

  // バックグラウンドからの INVALIDATE_CACHE メッセージを受信してキャッシュをクリア
  useEffect(() => {
    const handleMessage = (message: unknown) => {
      if (!isInvalidateCacheMessage(message)) return;
      if (!params.categories.includes(message.kind)) return;

      clearCache();
      // 結果は残したまま裏で取り直す（フッターが読み込み中にちらつかないように）
      executeSearch({ silent: true });
    };

    chrome.runtime.onMessage.addListener(handleMessage);
    return () => chrome.runtime.onMessage.removeListener(handleMessage);
  }, [params.categories, executeSearch, clearCache]);

  return {
    results,
    loadingState,
    loading: loadingState === "loading", // 後方互換性のため
    error,
    refresh,
    clearCache,
    removeTabResult,
    retry,
  };
}
