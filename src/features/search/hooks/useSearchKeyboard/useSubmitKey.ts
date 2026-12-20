/**
 * useSubmitKey - Enter / Tab / Backspace / Shift+Delete キーによる選択・補完・タブを閉じる操作を管理するhook
 */

import { useCallback, useMemo } from "react";
import { isTabResult, type Kind, type Result } from "@/services/result/types";
import type { OpenDisposition } from "@/services/tab/types";
import { isImeComposing } from "@/shared/utils/keyboard";
import { detectPlatform } from "../useSearchShortcut/helper";
import { getEnterAction, getOpenDisposition, isCloseTabKey } from "./helper";
import type { UseSearchKeyboardOptions } from "./types";

interface UseSubmitKeyParams {
  results: Result<Kind>[];
  selectedIndex: number;
  isComposing: boolean;
  onSelect: (result: Result<Kind>, disposition: OpenDisposition) => void;
  onTab?: () => void;
  onBackspace?: () => void;
  onCloseTab?: (result: Result<"Tab">, index: number) => void;
  /** 検索に失敗しているときだけ渡す。Enter で検索をやり直す */
  onRetry?: () => void;
}

interface UseSubmitKeyReturn {
  handleEnterKey: (e: React.KeyboardEvent) => void;
  handleClick: (result: Result<Kind>, e: React.MouseEvent) => void;
  handleTabKey: (e: React.KeyboardEvent) => void;
  handleBackspaceKey: (e: React.KeyboardEvent) => void;
  handleCloseTabKey: (e: React.KeyboardEvent) => void;
}

/**
 * Enter / Tab / Backspace キーによる選択・補完を管理するhook
 * @param params パラメータ（結果リスト、選択インデックス、コールバック）
 * @param opts キーボードオプション
 * @returns Enter / Tab / Backspace キーハンドラー
 */
export default function useSubmitKey(
  params: UseSubmitKeyParams,
  opts: Pick<Required<UseSearchKeyboardOptions>, "disableOnComposing">,
): UseSubmitKeyReturn {
  const {
    results,
    selectedIndex,
    isComposing,
    onSelect,
    onTab,
    onBackspace,
    onCloseTab,
    onRetry,
  } = params;

  // Mac は Cmd、それ以外は Ctrl を「裏で開く」キーにする
  const isMac = useMemo(() => detectPlatform() === "mac", []);

  const handleEnterKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (opts.disableOnComposing && isComposing) return;
      if (e.key === "Enter") {
        e.preventDefault();
        // 押しっぱなしで同じ結果を続けて開かない（裏で開くときはポップアップが残るため）
        if (e.repeat) return;
        const selectedResult = results[selectedIndex];
        const action = getEnterAction(!!onRetry, !!selectedResult);
        if (action === "retry") onRetry?.();
        else if (action === "select" && selectedResult)
          onSelect(selectedResult, getOpenDisposition(e, isMac));
      }
    },
    [
      opts.disableOnComposing,
      isComposing,
      results,
      selectedIndex,
      onSelect,
      onRetry,
      isMac,
    ],
  );

  const handleClick = useCallback(
    (result: Result<Kind>, e: React.MouseEvent) => {
      onSelect(result, getOpenDisposition(e, isMac));
    },
    [onSelect, isMac],
  );

  const handleTabKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== "Tab") return;
      // IME の変換中は preventDefault もせず IME に任せる
      if (
        opts.disableOnComposing &&
        (isComposing || isImeComposing(e.nativeEvent))
      ) {
        return;
      }
      e.preventDefault();
      onTab?.();
    },
    [opts.disableOnComposing, isComposing, onTab],
  );

  const handleBackspaceKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Backspace") onBackspace?.();
    },
    [onBackspace],
  );

  const handleCloseTabKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (opts.disableOnComposing && isComposing) return;
      if (!onCloseTab || !isCloseTabKey(e)) return;
      const selectedResult = results[selectedIndex];
      // タブ以外の行では何もしない（入力欄の通常の操作に任せる）
      if (!selectedResult || !isTabResult(selectedResult)) return;
      e.preventDefault();
      onCloseTab(selectedResult, selectedIndex);
    },
    [opts.disableOnComposing, isComposing, onCloseTab, results, selectedIndex],
  );

  return {
    handleEnterKey,
    handleClick,
    handleTabKey,
    handleBackspaceKey,
    handleCloseTabKey,
  };
}
