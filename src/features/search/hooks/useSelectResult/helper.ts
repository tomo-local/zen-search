/**
 * useSelectResult関連のヘルパー関数
 */

import type { Kind } from "@/services/result/types";
import type { OpenDisposition } from "@/services/tab/types";

/** 結果を選んだときにすること */
export type SelectPlan =
  /** そのタブへ切り替えて閉じる */
  | { action: "switchTab"; closeView: true }
  /** 閉じたタブ・ウィンドウを復元して閉じる（戻る履歴も戻る） */
  | { action: "restoreSession"; closeView: true }
  /** 計算の結果の値をクリップボードにコピーし、「コピーしました」を見せてから閉じる */
  | { action: "copy" }
  /** URL を指定の開き方で開く。裏で開くときは閉じない */
  | { action: "open"; disposition: OpenDisposition; closeView: boolean };

/**
 * 結果の種類と開き方から、選んだときにすることを決める
 *
 * タブの結果は開き方を無視して、今まで通りそのタブへ切り替える。
 * 計算の結果は、修飾キーなしなら値をコピーし、修飾キー付きなら式を検索するページをその開き方で開く。
 * @param type - 結果の種類
 * @param disposition - 修飾キーから決めた開き方
 * @returns すること
 */
export function planSelect(
  type: Kind,
  disposition: OpenDisposition,
): SelectPlan {
  if (type === "Tab") return { action: "switchTab", closeView: true };
  // 閉じたタブ・ウィンドウは開き直さず復元する（開き方は無視する）
  if (type === "Session") return { action: "restoreSession", closeView: true };
  if (type === "Action.Calculation" && disposition === "foreground")
    return { action: "copy" };
  return {
    action: "open",
    disposition,
    // 裏で開くときは、続けて開けるようにポップアップを残す
    closeView: disposition !== "background",
  };
}
