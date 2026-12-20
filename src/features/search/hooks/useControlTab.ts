import { useCallback } from "react";
import { runtimeService } from "@/services/runtime";
import type { OpenDisposition } from "@/services/tab/types";

export default function useTabControl() {
  const createTab = useCallback(
    async (url: string, disposition?: OpenDisposition) => {
      try {
        await runtimeService.createTab({ url, disposition });
      } catch (error) {
        console.error("Failed to create tab:", error);
      }
    },
    [],
  );

  const updateTab = useCallback(async (tabId: number, windowId: number) => {
    try {
      await runtimeService.updateTab({ tabId, windowId });
    } catch (error) {
      console.error("Failed to update tab:", error);
    }
  }, []);

  const removeTab = useCallback(async (tabId: number) => {
    try {
      await runtimeService.removeTab({ tabId });
    } catch (error) {
      console.error("Failed to remove tab:", error);
    }
  }, []);

  const restoreSession = useCallback(async (sessionId: string) => {
    try {
      await runtimeService.restoreSession({ sessionId });
    } catch (error) {
      console.error("Failed to restore session:", error);
    }
  }, []);

  return {
    createTab,
    updateTab,
    removeTab,
    restoreSession,
  };
}
