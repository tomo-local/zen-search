/**
 * useEscapeKey - Escape キーによるクローズ・クリアを管理するhook
 */

import { useCallback } from "react";
import { isImeComposing } from "@/shared/utils/keyboard";

interface UseEscapeKeyParams {
  onEscape?: () => void;
}

interface UseEscapeKeyReturn {
  handleEscapeKey: (e: React.KeyboardEvent) => void;
}

/**
 * Escape キーによるクローズ・クリアを管理するhook
 * @param params パラメータ（Escape 押下時のコールバック）
 * @returns Escape キーハンドラー
 */
export default function useEscapeKey(
  params: UseEscapeKeyParams,
): UseEscapeKeyReturn {
  const { onEscape } = params;

  const handleEscapeKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // IME の変換中の Escape は変換の取り消しなので、閉じずに IME に任せる
      if (isImeComposing(e.nativeEvent)) return;
      e.preventDefault();
      onEscape?.();
    },
    [onEscape],
  );

  return { handleEscapeKey };
}
