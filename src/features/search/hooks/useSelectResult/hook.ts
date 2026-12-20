/**
 * useSelectResult - 結果を選んだときの動き（切り替え・開く・計算の結果のコピー）を管理するhook
 */

import { useCallback, useEffect, useRef, useState } from "react";
import useControlTab from "@/features/search/hooks/useControlTab";
import {
  isCalculationResult,
  isSessionResult,
  isTabResult,
  type Kind,
  type Result,
} from "@/services/result/types";
import { runtimeService } from "@/services/runtime";
import type { OpenDisposition } from "@/services/tab/types";
import { planSelect, planUsageRecord } from "./helper";

/** 「コピーしました」を見せてから閉じるまでの時間（ミリ秒） */
export const COPIED_NOTICE_MS = 700;

export interface UseSelectResultParams {
  /** ポップアップ・サイドパネルを閉じる */
  onClose: () => void;
}

/**
 * 結果を選んだときの動きを返す
 * @param params パラメータ
 * @returns 選択のハンドラーと、コピーし終えたかどうか
 */
export default function useSelectResult({ onClose }: UseSelectResultParams) {
  const { updateTab, createTab, restoreSession } = useControlTab();
  const [copied, setCopied] = useState(false);
  // コピー中・コピー後に続けて選ばれても、もう一度コピーしたり閉じたりしない
  const copyingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const handleSelect = useCallback(
    (result: Result<Kind>, disposition: OpenDisposition = "foreground") => {
      if (copyingRef.current) return;
      const plan = planSelect(result.type, disposition);

      // よく選ぶ結果を上に並べるために、端末の中に記録する（閉じる前に送る）
      const usage = planUsageRecord(result);
      if (usage) void runtimeService.recordUsage(usage);

      if (plan.action === "switchTab") {
        if (!isTabResult(result)) return;
        onClose();
        const { id: tabId, windowId } = result.data;
        updateTab(tabId, windowId);
        return;
      }

      if (plan.action === "restoreSession") {
        if (!isSessionResult(result)) return;
        onClose();
        restoreSession(result.data.sessionId);
        return;
      }

      if (plan.action === "copy") {
        if (!isCalculationResult(result)) return;
        copyingRef.current = true;
        // ユーザーの操作の中（await より前）で呼ぶ。拡張のページでは操作の中なら clipboardWrite の権限は要らない
        navigator.clipboard
          .writeText(String(result.data.result))
          .then(() => {
            setCopied(true);
            timerRef.current = setTimeout(onClose, COPIED_NOTICE_MS);
          })
          .catch((error) => {
            // コピーできなかったときは、今まで通り式を検索するページを開く
            console.error("Failed to copy calculation result:", error);
            copyingRef.current = false;
            onClose();
            createTab(result.url);
          });
        return;
      }

      if (plan.closeView) onClose();
      createTab(result.url, plan.disposition);
    },
    [onClose, updateTab, createTab, restoreSession],
  );

  return { handleSelect, copied };
}
