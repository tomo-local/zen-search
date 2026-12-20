/**
 * useSelectResult関連のヘルパー関数
 */

import {
  isBookmarkResult,
  isHistoryResult,
  isTabResult,
  type Kind,
  type Result,
} from "@/services/result/types";
import type { RecordUsageMessageRequest } from "@/services/runtime/types";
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

/**
 * 選んだ結果のうち、よく選ぶ順の並べ替えのために記録するものを決める
 *
 * 記録するのはタブ・ブックマーク・履歴だけ。サジェスト（検索語が入る）・計算・
 * 最近閉じたタブは記録しない。シークレットのタブは incognito を付け、記録させない。
 * @param result - 選んだ結果
 * @returns 記録の依頼。記録しないときは null
 */
export function planUsageRecord(
  result: Result<Kind>,
): RecordUsageMessageRequest | null {
  if (isTabResult(result)) {
    return { url: result.url, incognito: result.data.incognito === true };
  }
  if (isBookmarkResult(result) || isHistoryResult(result)) {
    return { url: result.url };
  }
  return null;
}

/**
 * 結果を選んだあとにポップアップ・サイドパネルを閉じるか決める
 *
 * サイドパネルは続けて使えるように、結果を選んでも閉じない。
 * ポップアップは、選んだ動き（planSelect の closeView）に従う。
 * @param keepOpen - 結果を選んでも閉じないか（サイドパネルなら true）
 * @param planned - 選んだ動きが閉じることを求めているか
 * @returns 閉じるなら true
 */
export function shouldCloseView(keepOpen: boolean, planned: boolean): boolean {
  return !keepOpen && planned;
}
