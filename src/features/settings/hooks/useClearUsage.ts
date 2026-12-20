import { useCallback, useState } from "react";
import { runtimeService } from "@/services/runtime";

/** 選んだ記録を消す操作の状態 */
export type ClearUsageStatus = "idle" | "clearing" | "cleared" | "failed";

/**
 * 選んだ記録（よく選ぶ順の並べ替えに使う、端末の中だけの記録）を消す
 * @returns 状態と、消す操作
 */
export default function useClearUsage() {
  const [status, setStatus] = useState<ClearUsageStatus>("idle");

  const clearUsage = useCallback(async () => {
    setStatus("clearing");
    try {
      await runtimeService.clearUsage();
      setStatus("cleared");
    } catch (error) {
      console.error("Failed to clear usage", error);
      setStatus("failed");
    }
  }, []);

  return { status, clearUsage };
}
