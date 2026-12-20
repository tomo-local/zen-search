/**
 * useTabSelection関連のヘルパー関数（複数のタブを選ぶ #331）
 */

import { isTabResult, type Kind, type Result } from "@/services/result/types";

/**
 * 複数選択の状態
 *
 * 結果は検索し直すと並びが変わるので、行の位置ではなくタブの id で持つ。
 */
export interface TabSelectionState {
  /** 選んだタブの id（選んだ順） */
  ids: number[];
  /** Shift+↑/↓ で範囲を広げ始めた行の Result.id。ふつうの移動で null に戻す */
  anchorId: string | null;
  /** 範囲を広げ始める前に選んでいたタブ（範囲と合わせて選ぶ） */
  base: number[];
}

export const EMPTY_TAB_SELECTION: TabSelectionState = {
  ids: [],
  anchorId: null,
  base: [],
};

/** 範囲を広げる向き（↑ は -1、↓ は 1） */
export type SelectionStep = -1 | 1;

/**
 * 複数選択を広げるキー（Shift+↑/↓）かどうか
 * @param event - キーボードイベント
 * @returns 上へ広げるなら -1、下へなら 1、それ以外は null
 */
export function selectionStepOf(
  event: Pick<
    React.KeyboardEvent,
    "key" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey"
  >,
): SelectionStep | null {
  if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) {
    return null;
  }
  if (event.key === "ArrowUp") return -1;
  if (event.key === "ArrowDown") return 1;
  return null;
}

/**
 * Shift+↑/↓ で選択を一行広げる（または縮める）
 *
 * 始めた行（anchor）から今の行までのタブ行を選ぶ。始めた行より戻れば範囲は縮む。
 * 端では折り返さない。タブ以外の行は範囲に入っても選ばない。
 * @param state - 今の選択
 * @param results - 表示中の結果
 * @param cursor - 今の選択位置（カーソルの行）
 * @param step - 動かす向き
 * @returns 新しい選択と、カーソルの新しい位置
 */
export function extendTabSelection(
  state: TabSelectionState,
  results: readonly Result<Kind>[],
  cursor: number,
  step: SelectionStep,
): { state: TabSelectionState; index: number } {
  if (results.length === 0) return { state, index: 0 };
  const from = Math.min(Math.max(cursor, 0), results.length - 1);
  const index = Math.min(Math.max(from + step, 0), results.length - 1);

  // 始めた行が結果から消えていたら（またはまだ無ければ）、今の行から始め直す
  const anchorIndex =
    state.anchorId === null
      ? -1
      : results.findIndex((r) => r.id === state.anchorId);
  const restart = anchorIndex < 0;
  const start = restart ? from : anchorIndex;
  const anchorId = restart ? (results[from]?.id ?? null) : state.anchorId;
  const base = restart ? state.ids : state.base;

  const [lo, hi] = start <= index ? [start, index] : [index, start];
  const range = results
    .slice(lo, hi + 1)
    .filter(isTabResult)
    .map((r) => r.data.id);

  const ids = [...base];
  for (const id of range) if (!ids.includes(id)) ids.push(id);
  return { state: { ids, anchorId, base }, index };
}

/**
 * ふつうの移動（Shift なしの矢印など）のあとは、次の Shift+↑/↓ を今の行から始める。
 * 選んだタブはそのまま残す
 * @param state - 今の選択
 * @returns 範囲の始まりを外した選択
 */
export function releaseAnchor(state: TabSelectionState): TabSelectionState {
  if (state.anchorId === null) return state;
  return { ids: state.ids, anchorId: null, base: state.ids };
}

/**
 * 選んだタブのうち、今の結果に残っているもの（選んだ順）
 *
 * 閉じたタブや検索し直して消えた行は数えない・操作しない。
 * @param ids - 選んだタブの id
 * @param results - 表示中の結果
 * @returns 結果に残っているタブの行
 */
export function selectedTabResults(
  ids: readonly number[],
  results: readonly Result<Kind>[],
): Result<"Tab">[] {
  if (ids.length === 0) return [];
  const byId = new Map<number, Result<"Tab">>();
  for (const r of results) if (isTabResult(r)) byId.set(r.data.id, r);
  return ids.flatMap((id) => {
    const tab = byId.get(id);
    return tab ? [tab] : [];
  });
}

/**
 * いくつかの行を除いたあとの選択位置
 *
 * 選択中の行より前で消えた分だけ詰める。選択中の行が消えたら同じ位置（末尾なら最後の行）に留める。
 * @param selectedIndex - 除く前の選択位置
 * @param removedIndices - 除いた行の位置（除く前の位置）
 * @param newLength - 除いたあとの件数
 * @returns 新しい選択位置
 */
export function indexAfterRemovingRows(
  selectedIndex: number,
  removedIndices: readonly number[],
  newLength: number,
): number {
  if (newLength <= 0) return 0;
  const before = removedIndices.filter((i) => i < selectedIndex).length;
  return Math.min(Math.max(selectedIndex - before, 0), newLength - 1);
}
