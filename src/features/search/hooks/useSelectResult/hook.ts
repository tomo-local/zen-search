/**
 * useSelectResult - 結果を選んだときの動き（切り替え・開く・値のコピー・コマンドの実行）を管理するhook
 */

import { useCallback, useEffect, useRef, useState } from "react";
import useControlTab from "@/features/search/hooks/useControlTab";
import { OPEN_SETTINGS_COMMAND_ID } from "@/services/command/types";
import {
  isCalculationResult,
  isCommandResult,
  isSessionResult,
  isTabResult,
  isWindowResult,
  type Kind,
  type Result,
} from "@/services/result/types";
import { runtimeService } from "@/services/runtime";
import type { OpenDisposition } from "@/services/tab/types";
import {
  copyValueOf,
  planSelect,
  planUsageRecord,
  shouldCloseView,
} from "./helper";

/** 「コピーしました」を見せてから閉じるまでの時間（ミリ秒） */
export const COPIED_NOTICE_MS = 700;

export interface UseSelectResultParams {
  /** ポップアップ・サイドパネルを閉じる */
  onClose: () => void;
  /** 結果を選んでも閉じない（サイドパネル） */
  keepOpen?: boolean;
  /** 設定のメニューを開く（`>` の「設定を開く」。画面は閉じない） */
  onOpenSettings?: () => void;
}

/**
 * 結果を選んだときの動きを返す
 * @param params パラメータ
 * @returns 選択のハンドラーと、コピーし終えたかどうか
 */
export default function useSelectResult({
  onClose,
  keepOpen = false,
  onOpenSettings,
}: UseSelectResultParams) {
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

  /**
   * 文字をコピーし、「コピーしました」を見せてから閉じる（サイドパネルは閉じない）。
   * ユーザーの操作の中（await より前）で呼ぶ。拡張のページでは操作の中なら clipboardWrite の権限は要らない
   * @param value - コピーする文字
   * @param onError - コピーできなかったとき
   */
  const copyValue = useCallback(
    (value: string, onError?: () => void) => {
      if (copyingRef.current) return;
      copyingRef.current = true;
      navigator.clipboard
        .writeText(value)
        .then(() => {
          setCopied(true);
          timerRef.current = setTimeout(() => {
            if (shouldCloseView(keepOpen, true)) {
              onClose();
              return;
            }
            // 開いたままのときは「コピーしました」を消し、続けて選べるようにする
            setCopied(false);
            copyingRef.current = false;
          }, COPIED_NOTICE_MS);
        })
        .catch((error) => {
          console.error("Failed to copy value:", error);
          copyingRef.current = false;
          onError?.();
        });
    },
    [onClose, keepOpen],
  );

  const handleSelect = useCallback(
    (result: Result<Kind>, disposition: OpenDisposition = "foreground") => {
      if (copyingRef.current) return;
      // サイドパネルは結果を選んでも閉じない（続けて使えるように開いたままにする）
      const closeView = (planned = true) => {
        if (shouldCloseView(keepOpen, planned)) onClose();
      };
      const plan = planSelect(result.type, disposition);

      // よく選ぶ結果を上に並べるために、端末の中に記録する（閉じる前に送る）
      const usage = planUsageRecord(result);
      if (usage) void runtimeService.recordUsage(usage);

      if (plan.action === "switchTab") {
        if (!isTabResult(result)) return;
        closeView();
        const { id: tabId, windowId } = result.data;
        updateTab(tabId, windowId);
        return;
      }

      if (plan.action === "switchWindow") {
        if (!isWindowResult(result)) return;
        closeView();
        // 前面のタブを選び直し、そのウィンドウを前に出す（UPDATE_TAB と同じ）
        updateTab(result.data.activeTabId, result.data.id);
        return;
      }

      if (plan.action === "restoreSession") {
        if (!isSessionResult(result)) return;
        closeView();
        restoreSession(result.data.sessionId);
        return;
      }

      if (plan.action === "runCommand") {
        if (!isCommandResult(result)) return;
        // 設定は検索の画面の中のメニューなので、background に送らずここで開く
        if (result.data.commandId === OPEN_SETTINGS_COMMAND_ID) {
          onOpenSettings?.();
          return;
        }
        closeView();
        const { commandId, tabIds } = result.data;
        runtimeService
          .runCommand({ commandId, ...(tabIds ? { tabIds } : {}) })
          .catch((error) => {
            console.error("Failed to run command:", error);
          });
        return;
      }

      if (plan.action === "copy") {
        const value = copyValueOf(result);
        if (value === null) return;
        copyValue(value, () => {
          // 計算の結果は、今まで通り式を検索するページを開く。開く先の無い行は何もしない
          if (!isCalculationResult(result)) return;
          closeView();
          createTab(result.url);
        });
        return;
      }

      closeView(plan.closeView);
      createTab(result.url, plan.disposition);
    },
    [
      onClose,
      keepOpen,
      onOpenSettings,
      updateTab,
      createTab,
      restoreSession,
      copyValue,
    ],
  );

  return { handleSelect, copyText: copyValue, copied };
}
