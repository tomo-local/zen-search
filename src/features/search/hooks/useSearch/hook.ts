/**
 * 検索クエリと状態を管理するhook
 */

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { categoriesMap, initialState } from "./constants";
import { matchType, siteDomainOf, toInputQuery, toSearchQuery } from "./helper";
import { queryReducer } from "./reducer";
import type { ResultType, UseSearchOptions } from "./types";

/**
 * 検索クエリと状態を管理するhook
 *
 * @description
 * このhookは以下の機能を提供します：
 * - クエリの入力と管理
 * - デバウンス処理
 * - タイプ（All/Tab/History等）の切り替え
 * - サジェスション機能
 * - クエリ履歴の保存・読み込み
 * - バリデーション（最大文字数、自動トリム）
 *
 * @param options - オプション設定
 * @returns 検索状態と操作関数
 *
 * @example
 * ```tsx
 * const {
 *   state: { query, type, suggestion },
 *   debouncedQuery,
 *   setQuery,
 *   updateType,
 *   queryHistory,
 * } = useSearch({ debounceMs: 300 });
 * ```
 */
const NO_KEYWORDS: readonly string[] = [];

export default function useSearch(options: UseSearchOptions = {}) {
  const {
    debounceMs = 200,
    maxQueryLength = 500,
    autoTrim = true,
    similarityThreshold = 0.6,
    keywords = NO_KEYWORDS,
  } = options;

  const [state, dispatch] = useReducer(queryReducer, initialState);
  const [debouncedQuery, setDebouncedQuery] = useState(
    toSearchQuery(state.query, autoTrim),
  );
  const [isComposing, setIsComposing] = useState(false);

  // デバウンス処理
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(toSearchQuery(state.query, autoTrim));
    }, debounceMs);

    return () => {
      clearTimeout(handler);
    };
  }, [state.query, debounceMs, autoTrim]);

  // サジェスション判定
  useEffect(() => {
    const searchQuery = toSearchQuery(state.query, autoTrim);
    if (state.type === "All" && searchQuery) {
      const suggestion = matchType(searchQuery, similarityThreshold);
      if (suggestion !== state.suggestion) {
        dispatch({ type: "suggestion", value: suggestion });
      }
    } else if (state.suggestion !== null) {
      dispatch({ type: "suggestion", value: null });
    }
  }, [
    state.query,
    state.type,
    state.suggestion,
    similarityThreshold,
    autoTrim,
  ]);

  // site:<ドメイン> で絞っているときのドメイン（検索欄に見せる）
  const siteDomain = useMemo(
    () => siteDomainOf(state.query, keywords),
    [state.query, keywords],
  );

  /**
   * クエリを更新
   * @param rawQuery - 入力されたクエリ
   */
  const setQuery = useCallback(
    (rawQuery: string) => {
      // 空白は削らずに持つ。trim は検索に使うとき(toSearchQuery)だけ
      dispatch({
        type: "query",
        value: toInputQuery(rawQuery, maxQueryLength),
      });
    },
    [maxQueryLength],
  );

  /**
   * タイプを更新
   * @param type - 新しいタイプ
   */
  const updateType = useCallback((type: ResultType) => {
    dispatch({ type: "type", value: type });
  }, []);

  /**
   * カテゴリを更新
   * @param type - タイプに基づいてカテゴリを設定
   */
  const updateCategory = useCallback((type: ResultType) => {
    const categories = categoriesMap[type];
    dispatch({ type: "category", value: categories });
  }, []);

  /**
   * タイプをリセット
   */
  const reset = useCallback(() => {
    dispatch({ type: "resetType" });
  }, []);

  return {
    /** 現在の検索状態 */
    state,
    /** デバウンス後のクエリ */
    debouncedQuery,
    /** site:<ドメイン> で絞っているときのドメイン。絞っていなければ null */
    siteDomain,
    /** IME入力中かどうか */
    isComposing,
    /** クエリを設定 */
    setQuery,
    /** タイプを更新 */
    updateType,
    /** カテゴリを更新 */
    updateCategory,
    /** タイプをリセット */
    reset,
    /** IME状態を設定 */
    setIsComposing,
  };
}
