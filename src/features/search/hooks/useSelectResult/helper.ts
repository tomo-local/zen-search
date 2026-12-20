/**
 * useSelectResult関連のヘルパー関数
 */

import {
  isBookmarkResult,
  isCalculationResult,
  isCopyResult,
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
  /** そのウィンドウを前に出して閉じる */
  | { action: "switchWindow"; closeView: true }
  /** 閉じたタブ・ウィンドウを復元して閉じる（戻る履歴も戻る） */
  | { action: "restoreSession"; closeView: true }
  /** 値（計算の結果・コピーの行の値）をクリップボードにコピーし、「コピーしました」を見せてから閉じる */
  | { action: "copy" }
  /** コマンドを background で実行して閉じる */
  | { action: "runCommand"; closeView: true }
  /** URL を指定の開き方で開く。裏で開くときは閉じない */
  | { action: "open"; disposition: OpenDisposition; closeView: boolean };

/**
 * 開き方にかかわらず決まった動きをする種類。種類を足すときはここに一行足す。
 * null を返すと、ふつうに URL を開く（open）
 */
const FIXED_PLANS: Partial<
  Record<Kind, (disposition: OpenDisposition) => SelectPlan | null>
> = {
  // タブの結果は開き方を無視して、今まで通りそのタブへ切り替える
  Tab: () => ({ action: "switchTab", closeView: true }),
  // 閉じたタブ・ウィンドウは開き直さず復元する（開き方は無視する）
  Session: () => ({ action: "restoreSession", closeView: true }),
  // 計算の結果は、修飾キーなしなら値をコピーし、修飾キー付きなら式を検索するページを開く
  "Action.Calculation": (disposition) =>
    disposition === "foreground" ? { action: "copy" } : null,
  // コマンド・コピーの行には開く先が無いので、修飾キー・中クリックでも同じ動きにする
  "Action.Command": () => ({ action: "runCommand", closeView: true }),
  "Action.Copy": () => ({ action: "copy" }),
  // ウィンドウの行は開き方を無視して、そのウィンドウを前に出す
  Window: () => ({ action: "switchWindow", closeView: true }),
};

/**
 * 結果の種類と開き方から、選んだときにすることを決める
 * @param type - 結果の種類
 * @param disposition - 修飾キーから決めた開き方
 * @returns すること
 */
export function planSelect(
  type: Kind,
  disposition: OpenDisposition,
): SelectPlan {
  const fixed = FIXED_PLANS[type]?.(disposition);
  if (fixed) return fixed;
  return {
    action: "open",
    disposition,
    // 裏で開くときは、続けて開けるようにポップアップを残す
    closeView: disposition !== "background",
  };
}

/**
 * コピーする値を返す（planSelect が copy を返す種類だけ）
 * @param result - 選んだ結果
 * @returns コピーする文字列。コピーする種類でなければ null
 */
export function copyValueOf(result: Result<Kind>): string | null {
  if (isCalculationResult(result)) return String(result.data.result);
  if (isCopyResult(result)) return result.data.value;
  return null;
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
