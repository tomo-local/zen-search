/**
 * useSearchKeyboard - キーボードナビゲーションを管理するhook
 *
 * useNavigationKey / useSubmitKey / useEscapeKey を束ねるオーケストレーター。
 * 各サブhookは単独でテスト・拡張可能。
 *
 * @example
 * ```tsx
 * const {
 *   selectedIndex,
 *   listRef,
 *   handleKeyDown,
 * } = useSearchKeyboard(
 *   {
 *     results,
 *     isComposing,
 *     onSelect: (result) => console.log(result),
 *   },
 *   { enableVimBindings: true }
 * );
 * ```
 */

import { useCallback, useMemo } from "react";
import type { Result } from "@/services/result/types";
import { DEFAULT_OPTIONS } from "./constants";
import { debounce, indexAfterRemoval } from "./helper";
import type {
  UseSearchKeyboardOptions,
  UseSearchKeyboardParams,
  UseSearchKeyboardReturn,
} from "./types";
import useEscapeKey from "./useEscapeKey";
import useNavigationKey from "./useNavigationKey";
import useSubmitKey from "./useSubmitKey";

export default function useSearchKeyboard(
  params: UseSearchKeyboardParams,
  options: UseSearchKeyboardOptions = {},
): UseSearchKeyboardReturn {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const {
    results,
    isComposing,
    onSelect,
    onTab,
    onBackspace,
    onCloseTab,
    onEscape,
    onRetry,
  } = params;

  const navigation = useNavigationKey(
    { resultsLength: results.length, isComposing },
    opts,
  );

  // タブ行を閉じる。選択位置を同じ index（末尾なら一つ前）に保ってから呼び出し元に任せる
  const { selectedIndex: currentIndex, setSelectedIndex: setIndex } =
    navigation;
  const handleCloseTab = useCallback(
    (result: Result<"Tab">, index: number) => {
      setIndex(indexAfterRemoval(currentIndex, index, results.length - 1));
      onCloseTab?.(result, index);
    },
    [currentIndex, setIndex, results.length, onCloseTab],
  );

  const submit = useSubmitKey(
    {
      results,
      selectedIndex: navigation.selectedIndex,
      isComposing,
      onSelect,
      onTab,
      onBackspace,
      onCloseTab: onCloseTab ? handleCloseTab : undefined,
      onRetry,
    },
    opts,
  );

  const escapeKey = useEscapeKey({ onEscape });

  const {
    handleNavigationKey,
    setSelectedIndex,
    resetSelectedIndex,
    selectedIndex,
    listRef,
  } = navigation;
  const {
    handleEnterKey,
    handleClick,
    handleTabKey,
    handleBackspaceKey,
    handleCloseTabKey,
  } = submit;
  const { handleEscapeKey } = escapeKey;

  const handleKeyDownRaw = useCallback(
    (e: React.KeyboardEvent) => {
      handleNavigationKey(e);
      handleEscapeKey(e);
      handleEnterKey(e);
      handleTabKey(e);
      handleBackspaceKey(e);
      handleCloseTabKey(e);
    },
    [
      handleNavigationKey,
      handleEscapeKey,
      handleEnterKey,
      handleTabKey,
      handleBackspaceKey,
      handleCloseTabKey,
    ],
  );

  const handleKeyDown = useMemo(() => {
    if (opts.keyDebounceMs > 0) {
      return debounce(handleKeyDownRaw, opts.keyDebounceMs);
    }
    return handleKeyDownRaw;
  }, [handleKeyDownRaw, opts.keyDebounceMs]);

  return {
    selectedIndex,
    listRef,
    setSelectedIndex,
    resetSelectedIndex,
    handleNavigationKey,
    handleEnterKey,
    handleClick,
    handleTabKey,
    handleBackspaceKey,
    handleCloseTabKey,
    handleCloseTab,
    handleEscapeKey,
    handleKeyDown,
  };
}
