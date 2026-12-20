/**
 * useTabSelection - Shift+↑/↓ で複数のタブを選ぶ状態を管理するhook（#331）
 */

import { useCallback, useMemo, useState } from "react";
import type { Kind, Result } from "@/services/result/types";
import {
  EMPTY_TAB_SELECTION,
  extendTabSelection,
  releaseAnchor,
  type SelectionStep,
  selectedTabResults,
  type TabSelectionState,
} from "./helper";

/**
 * 複数のタブの選択を返す
 * @param results - 表示中の結果（選べるのはタブの行だけ）
 * @returns 選んだタブの行と、選択を変える関数
 */
export default function useTabSelection(results: readonly Result<Kind>[]) {
  const [state, setState] = useState<TabSelectionState>(EMPTY_TAB_SELECTION);

  // 閉じたタブ・結果から消えた行は除いて数える
  const selectedTabs = useMemo(
    () => selectedTabResults(state.ids, results),
    [state.ids, results],
  );
  const markedIds = useMemo(
    () => new Set(selectedTabs.map((tab) => tab.data.id)),
    [selectedTabs],
  );

  /** 選択を一行広げ、カーソルの新しい位置を返す */
  const extend = useCallback(
    (cursor: number, step: SelectionStep): number => {
      const next = extendTabSelection(state, results, cursor, step);
      setState(next.state);
      return next.index;
    },
    [state, results],
  );

  const release = useCallback(() => setState(releaseAnchor), []);

  const clear = useCallback(
    () =>
      setState((s) =>
        s.ids.length === 0 && s.anchorId === null ? s : EMPTY_TAB_SELECTION,
      ),
    [],
  );

  return { selectedTabs, markedIds, extend, release, clear };
}
