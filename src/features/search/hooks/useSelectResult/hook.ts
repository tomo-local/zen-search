/**
 * useSelectResult - 結果を選んだときの動き（切り替え・開く）を管理するhook
 */

import { useCallback } from "react";
import useControlTab from "@/features/search/hooks/useControlTab";
import {
  isSessionResult,
  isTabResult,
  type Kind,
  type Result,
} from "@/services/result/types";
import type { OpenDisposition } from "@/services/tab/types";
import { planSelect } from "./helper";

export interface UseSelectResultParams {
  /** ポップアップ・サイドパネルを閉じる */
  onClose: () => void;
}

/**
 * 結果を選んだときの動きを返す
 * @param params パラメータ
 * @returns 選択のハンドラー
 */
export default function useSelectResult({ onClose }: UseSelectResultParams) {
  const { updateTab, createTab, restoreSession } = useControlTab();

  const handleSelect = useCallback(
    (result: Result<Kind>, disposition: OpenDisposition = "foreground") => {
      const plan = planSelect(result.type, disposition);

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

      if (plan.closeView) onClose();
      createTab(result.url, plan.disposition);
    },
    [onClose, updateTab, createTab, restoreSession],
  );

  return { handleSelect };
}
