/**
 * useSearchResults - 検索結果の取得と管理を行うhook
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Kind, Result, ResultScope } from "@/services/result";
import { runtimeService } from "@/services/runtime";
import {
  DEFAULT_MAX_COUNT,
  DEFAULT_OPTIONS,
  INVALIDATE_DEBOUNCE_MS,
  MAX_CACHE_SIZE,
} from "./constants";
import {
  excludeRemovedTabs,
  generateCacheKey,
  generateScopedCacheKey,
  getFailureHandling,
  invalidateLocalCache,
  isCacheable,
  isCacheValid,
  isInvalidateCacheMessage,
  kindsAffectedBy,
  resolveResultParts,
  toResultError,
  withRetry,
  withTimeout,
} from "./helper";
import type {
  CacheEntry,
  LoadingState,
  ResultError,
  ResultPart,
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

  // キャッシュ（Ref使用で再レンダリングを防ぐ）。ローカルとサジェストで別のエントリにする
  const cacheRef = useRef<Map<string, CacheEntry<Result<Kind>[]>>>(new Map());

  // 取得中の問い合わせ。同じ問い合わせを重ねて送らない（再検索でサジェストを取り直さない）
  const inflightRef = useRef<
    Map<string, { promise: Promise<Result<Kind>[]>; epoch: number }>
  >(new Map());

  // ローカルのキャッシュを無効にした回数。無効にする前に送ったローカルの問い合わせは、
  // 古い内容なのでキャッシュに残さず、取得中でも相乗りしない
  const localEpochRef = useRef(0);

  // 今の検索（generateCacheKey）。これと違う検索の結果は表示に使わない
  const searchKeyRef = useRef<string | null>(null);

  // 範囲ごとのリクエストID（古いレスポンスを無視するため）。
  // ローカルだけ取り直しても、取得中のサジェストを捨てないよう別々に数える
  const localRequestIdRef = useRef(0);
  const suggestionRequestIdRef = useRef(0);

  // サジェストを最後に送った回。これより前の送信は background で取り消されている
  const suggestionSendIdRef = useRef(0);

  // 今の検索で受け取った範囲ごとの結果
  const localPartRef = useRef<ResultPart | null>(null);
  const suggestionPartRef = useRef<ResultPart | null>(null);

  // 結果を表示した検索（generateCacheKey）。裏での再検索が失敗したとき、表示を残すか決めるのに使う
  const shownSearchKeyRef = useRef<string | null>(null);

  // 閉じたタブの id。実行中の検索や再検索の結果で、閉じた行が戻らないようにする
  const removedTabIdsRef = useRef<Set<number>>(new Set());

  /**
   * 範囲ごとの検索結果を取得（内部関数）
   * @param allowStale - 期限切れのキャッシュも使う（裏での再検索でサジェストを取り直さないため）
   */
  const fetchScope = useCallback(
    async (
      scope: ResultScope,
      query: string | undefined,
      categories: Kind[],
      searchEngines: UseSearchResultsParams["searchEngines"],
      suggestionsEnabled: UseSearchResultsParams["suggestionsEnabled"],
      { allowStale = false }: { allowStale?: boolean } = {},
    ): Promise<Result<Kind>[]> => {
      // キャッシュキー生成（設定を切り替えたら古いサジェストを使わない）
      const cacheKey = generateScopedCacheKey(
        scope,
        query,
        categories,
        searchEngines,
        suggestionsEnabled,
      );

      // キャッシュチェック
      if (opts.enableCache) {
        const cached = cacheRef.current.get(cacheKey);
        if (
          cached &&
          (allowStale || isCacheValid(cached, opts.cacheExpireMs))
        ) {
          return cached.data;
        }
      }

      const epoch = scope === "local" ? localEpochRef.current : 0;
      const inflight = inflightRef.current.get(cacheKey);
      if (inflight && inflight.epoch === epoch) return inflight.promise;

      // API呼び出し
      let sendId = 0;
      const fetchFn = async () => {
        if (scope === "suggestion") sendId = ++suggestionSendIdRef.current;
        return runtimeService.queryResults({
          filters: { query, categories, count: maxCount, searchEngines, scope },
        });
      };

      // タイムアウト + リトライ付き実行
      const run = async () => {
        const fetchedResults = opts.enableRetry
          ? await withRetry(
              () => withTimeout(fetchFn(), opts.timeoutMs),
              opts.maxRetries,
              opts.retryDelayMs,
            )
          : await withTimeout(fetchFn(), opts.timeoutMs);

        // 後から別のサジェストを送っていたら、この取得は background で取り消されて
        // 直接検索の行だけになっている。キャッシュには残さない
        // ローカルは、送ったあとにキャッシュを無効にしていたら古い内容なので残さない
        const superseded =
          scope === "suggestion"
            ? sendId !== suggestionSendIdRef.current
            : epoch !== localEpochRef.current;

        // キャッシュに保存（FIFO eviction でサイズ上限を維持）。
        // UUID・今の時刻の行は打ち直すたびに作り直すので残さない
        if (opts.enableCache && !superseded && isCacheable(fetchedResults)) {
          cacheRef.current.set(cacheKey, {
            data: fetchedResults,
            timestamp: Date.now(),
            key: cacheKey,
            scope,
            categories,
          });
          if (cacheRef.current.size > MAX_CACHE_SIZE) {
            const oldestKey = cacheRef.current.keys().next().value;
            if (oldestKey !== undefined) cacheRef.current.delete(oldestKey);
          }
        }

        return fetchedResults;
      };

      const promise = run().finally(() => {
        if (inflightRef.current.get(cacheKey)?.promise === promise) {
          inflightRef.current.delete(cacheKey);
        }
      });
      inflightRef.current.set(cacheKey, { promise, epoch });
      return promise;
    },
    [opts, maxCount],
  );

  /**
   * 受け取った範囲を合わせて表示し、両方そろったら読み込みを終える
   */
  const render = useCallback(
    (searchKey: string, wantLocal: boolean, wantSuggestion: boolean) => {
      if (searchKeyRef.current !== searchKey) return;

      const view = resolveResultParts(
        searchKey,
        wantLocal,
        wantSuggestion,
        localPartRef.current,
        suggestionPartRef.current,
      );
      // 失敗したときのエラーは取得した側で出す
      if (view.status !== "show") return;

      setResults(excludeRemovedTabs(view.results, removedTabIdsRef.current));
      shownSearchKeyRef.current = searchKey;
      // 裏での再検索（silent）で取り直せたら、前のエラーを消す
      setError(null);
      if (view.done) setLoadingState("success");
    },
    [],
  );

  /**
   * 検索を実行
   * @param silent - true なら読み込み中の表示にしない（キャッシュ無効化による裏での再検索用）
   * @param localOnly - true ならローカルだけ取り直し、サジェストは今のものを使う
   */
  const executeSearch = useCallback(
    async ({
      silent = false,
      localOnly = false,
    }: {
      silent?: boolean;
      localOnly?: boolean;
    } = {}) => {
      const query = params.query;
      const categories = params.categories;
      const searchEngines = params.searchEngines;
      const suggestionsEnabled = params.suggestionsEnabled;
      const searchKey = generateCacheKey(
        query,
        categories,
        searchEngines,
        suggestionsEnabled,
      );
      const isSameSearch = searchKeyRef.current === searchKey;
      searchKeyRef.current = searchKey;

      const wantLocal = categories.some((c) => c !== "Suggestion");
      const wantSuggestion =
        categories.includes("Suggestion") && !!query?.trim();

      // 裏での再検索（silent）では、今のエラーを出したままにする
      // （消すと、取り直している間「見つかりません」に見えてしまう。取り直せたら render で消す）
      if (!silent) {
        setLoadingState("loading");
        setError(null);
      }

      const tasks: Promise<void>[] = [];

      if (wantLocal) {
        const requestId = ++localRequestIdRef.current;
        tasks.push(
          fetchScope("local", query, categories, searchEngines, undefined)
            .then((data) => {
              if (requestId !== localRequestIdRef.current) return;
              localPartRef.current = { key: searchKey, status: "done", data };
              render(searchKey, wantLocal, wantSuggestion);
            })
            .catch((err) => {
              if (requestId !== localRequestIdRef.current) return;
              localPartRef.current = {
                key: searchKey,
                status: "failed",
                data: [],
              };
              if (searchKeyRef.current !== searchKey) return;
              console.error("Failed to fetch search results:", err);
              // 裏での再検索の失敗では、表示中の結果を残してエラーも出さない
              if (
                getFailureHandling(
                  silent,
                  shownSearchKeyRef.current === searchKey,
                ) === "ignore"
              )
                return;
              // 前の検索の結果を残すと、失敗したことが分からないので空にする
              shownSearchKeyRef.current = null;
              setResults([]);
              setError(toResultError(err));
              setLoadingState("error");
            }),
        );
      }

      // ローカルだけ取り直すときは、同じ検索で受け取った（または取得中の）サジェストを使う
      const reuseSuggestion = localOnly && isSameSearch;
      if (wantSuggestion && !reuseSuggestion) {
        const requestId = ++suggestionRequestIdRef.current;
        tasks.push(
          fetchScope(
            "suggestion",
            query,
            categories,
            searchEngines,
            suggestionsEnabled,
            { allowStale: silent },
          )
            .then((data) => {
              if (requestId !== suggestionRequestIdRef.current) return;
              suggestionPartRef.current = {
                key: searchKey,
                status: "done",
                data,
              };
              render(searchKey, wantLocal, wantSuggestion);
            })
            .catch((err) => {
              if (requestId !== suggestionRequestIdRef.current) return;
              suggestionPartRef.current = {
                key: searchKey,
                status: "failed",
                data: [],
              };
              console.error("Failed to fetch suggestions:", err);
              if (wantLocal) {
                // サジェストが取れなくてもローカルの結果は出したままにする
                render(searchKey, wantLocal, wantSuggestion);
                return;
              }
              // サジェストだけを検索しているときは、取れなければエラーにする
              if (searchKeyRef.current !== searchKey) return;
              if (
                getFailureHandling(
                  silent,
                  shownSearchKeyRef.current === searchKey,
                ) === "ignore"
              )
                return;
              shownSearchKeyRef.current = null;
              setResults([]);
              setError(toResultError(err));
              setLoadingState("error");
            }),
        );
      }

      // 問い合わせるものがない（サジェストだけを選んでクエリが空など）ときは、空の結果で終える
      if (!wantLocal && !wantSuggestion) {
        render(searchKey, wantLocal, wantSuggestion);
      }

      await Promise.all(tasks);
    },
    [
      fetchScope,
      render,
      params.query,
      params.categories,
      params.searchEngines,
      params.suggestionsEnabled,
    ],
  );

  // 遅らせて実行する再検索から、最新の検索条件で呼べるようにする
  const executeSearchRef = useRef(executeSearch);
  useEffect(() => {
    executeSearchRef.current = executeSearch;
  }, [executeSearch]);

  /**
   * キャッシュをクリア
   */
  const clearCache = useCallback(() => {
    localEpochRef.current++;
    cacheRef.current.clear();
  }, []);

  /**
   * 閉じたタブを結果から即時に除く
   */
  const removeTabResult = useCallback((tabId: number) => {
    removedTabIdsRef.current.add(tabId);
    setResults((prev) => excludeRemovedTabs(prev, removedTabIdsRef.current));
    // 除いた結果がキャッシュから戻らないようにする（サジェストのキャッシュは残す）
    localEpochRef.current++;
    invalidateLocalCache(cacheRef.current, "Tab");
  }, []);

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

  // バックグラウンドからの INVALIDATE_CACHE メッセージを受信して、
  // 変更のあった種類のキャッシュだけを消し、ローカルだけを取り直す
  const invalidateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const handleMessage = (message: unknown) => {
      if (!isInvalidateCacheMessage(message)) return;
      if (
        !kindsAffectedBy(message.kind).some((k) =>
          params.categories.includes(k),
        )
      )
        return;

      localEpochRef.current++;
      invalidateLocalCache(cacheRef.current, message.kind);
      // 通知が続けて届いても再検索は最後の一回だけにする。
      // 結果は残したまま裏で取り直す（フッターが読み込み中にちらつかないように）
      if (invalidateTimerRef.current) clearTimeout(invalidateTimerRef.current);
      invalidateTimerRef.current = setTimeout(() => {
        invalidateTimerRef.current = null;
        executeSearchRef.current({ silent: true, localOnly: true });
      }, INVALIDATE_DEBOUNCE_MS);
    };

    chrome.runtime.onMessage.addListener(handleMessage);
    return () => chrome.runtime.onMessage.removeListener(handleMessage);
  }, [params.categories]);

  // 閉じるときに、遅らせていた再検索を取り消す
  useEffect(
    () => () => {
      if (invalidateTimerRef.current) clearTimeout(invalidateTimerRef.current);
    },
    [],
  );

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
