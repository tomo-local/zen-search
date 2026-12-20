import type { RunCommandRequest } from "@/services/command/types";
import type {
  Kind,
  QueryResultsRequest,
  Result,
} from "@/services/result/types";
import type { RestoreSessionRequest } from "@/services/session/types";
import type {
  SearchEngineValue,
  SearchKeywordValue,
  ThemeValue,
  ViewModeValue,
} from "@/services/storage/types";
import type {
  CreateTabRequest,
  RemoveTabRequest,
  UpdateTabRequest,
} from "@/services/tab/types";
import { KEEPALIVE_INTERVAL_MS } from "./constants";
import runtimeServiceDependencies from "./container";
import type { RuntimeService } from "./interface";
import { logger, RuntimeServiceError, toError } from "./internal";
import {
  isRuntimeResponse,
  MessageType,
  type RecordUsageMessageRequest,
} from "./types";

function connectPort(
  name: string,
  onMessage?: (message: unknown) => void,
  attemptCount = 0,
): void {
  const port = chrome.runtime.connect({ name });
  const interval = setInterval(
    () => port.postMessage({ type: "PING" }),
    KEEPALIVE_INTERVAL_MS,
  );

  if (onMessage) {
    port.onMessage.addListener(onMessage);
  }

  port.onDisconnect.addListener(() => {
    clearInterval(interval);
    const delay = Math.min(1000 * 2 ** attemptCount, 30000);
    setTimeout(() => connectPort(name, onMessage, attemptCount + 1), delay);
  });
}

const createTab = async ({
  url,
  disposition,
}: CreateTabRequest): Promise<void> => {
  try {
    await chrome.runtime.sendMessage({
      type: MessageType.CREATE_TAB,
      url,
      disposition,
    });
  } catch (error) {
    if (error instanceof RuntimeServiceError) {
      throw error;
    }

    logger.error("Failed to create tab via runtime:", error);
    throw new RuntimeServiceError("Failed to create tab", toError(error));
  }
};

const updateTab = async ({
  tabId,
  windowId,
}: UpdateTabRequest): Promise<void> => {
  try {
    await chrome.runtime.sendMessage({
      type: MessageType.UPDATE_TAB,
      tabId,
      windowId,
    });
  } catch (error) {
    if (error instanceof RuntimeServiceError) {
      throw error;
    }

    logger.error("Failed to update tab via runtime:", error);
    throw new RuntimeServiceError("Failed to update tab", toError(error));
  }
};

const removeTab = async ({ tabId }: RemoveTabRequest): Promise<void> => {
  try {
    await chrome.runtime.sendMessage({
      type: MessageType.REMOVE_TAB,
      tabId,
    });
  } catch (error) {
    if (error instanceof RuntimeServiceError) {
      throw error;
    }

    logger.error("Failed to remove tab via runtime:", error);
    throw new RuntimeServiceError("Failed to remove tab", toError(error));
  }
};

const restoreSession = async ({
  sessionId,
}: RestoreSessionRequest): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.RESTORE_SESSION,
      sessionId,
    });
    // バックグラウンドで復元に失敗したときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to restore session");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to restore session via runtime:", error);
    throw new RuntimeServiceError("Failed to restore session", toError(error));
  }
};

const runCommand = async ({
  commandId,
  tabIds,
}: RunCommandRequest): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.RUN_COMMAND,
      commandId,
      ...(tabIds ? { tabIds } : {}),
    });
    // バックグラウンドで実行に失敗したとき・知らない id のときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to run command");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to run command via runtime:", error);
    throw new RuntimeServiceError("Failed to run command", toError(error));
  }
};

const queryResults = async ({
  filters,
}: QueryResultsRequest): Promise<Result<Kind>[]> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.QUERY_RESULT,
      filters,
    });

    if (!isRuntimeResponse<Result<Kind>[]>(raw)) {
      throw new RuntimeServiceError(
        "Unexpected response shape from QUERY_RESULT",
      );
    }

    return raw.result;
  } catch (error) {
    if (error instanceof RuntimeServiceError) {
      throw error;
    }

    logger.error("Failed to query results via runtime:", error);
    throw new RuntimeServiceError("Failed to query results", toError(error));
  }
};

const openContent = async (): Promise<void> => {
  try {
    await chrome.runtime.sendMessage({ type: MessageType.OPEN_POPUP });
  } catch (error) {
    logger.error("Failed to open content:", error);
    // WARN: 処理が失敗した場合はPopup のサービスを表示する
    // Contentが表示できない場合はにPopupを表示する
    runtimeServiceDependencies.contentService.open({});
  }
};

const closeContent = (): void => {
  runtimeServiceDependencies.contentService.close();
};

const getTheme = async (): Promise<ThemeValue> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.GET_THEME,
    });
    if (!isRuntimeResponse<ThemeValue>(raw)) {
      throw new RuntimeServiceError("Unexpected response shape from GET_THEME");
    }
    return raw.result;
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to get theme via runtime:", error);
    throw new RuntimeServiceError("Failed to get theme", toError(error));
  }
};

const setTheme = async (theme: ThemeValue): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.SET_THEME,
      theme,
    });
    // バックグラウンドで保存に失敗したときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to save theme");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to set theme via runtime:", error);
    throw new RuntimeServiceError("Failed to set theme", toError(error));
  }
};

const getViewMode = async (): Promise<ViewModeValue> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.GET_VIEW_MODE,
    });
    if (!isRuntimeResponse<ViewModeValue>(raw)) {
      throw new RuntimeServiceError(
        "Unexpected response shape from GET_VIEW_MODE",
      );
    }
    return raw.result;
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to get viewMode via runtime:", error);
    throw new RuntimeServiceError("Failed to get viewMode", toError(error));
  }
};

const setViewMode = async (viewMode: ViewModeValue): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.SET_VIEW_MODE,
      viewMode,
    });
    // バックグラウンドで保存に失敗したときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to save viewMode");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to set viewMode via runtime:", error);
    throw new RuntimeServiceError("Failed to set viewMode", toError(error));
  }
};

const getSearchEngines = async (): Promise<SearchEngineValue[]> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.GET_SEARCH_ENGINES,
    });
    if (!isRuntimeResponse<SearchEngineValue[]>(raw)) {
      throw new RuntimeServiceError(
        "Unexpected response shape from GET_SEARCH_ENGINES",
      );
    }
    return raw.result;
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to get searchEngines via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to get searchEngines",
      toError(error),
    );
  }
};

const setSearchEngines = async (
  engines: SearchEngineValue[],
): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.SET_SEARCH_ENGINES,
      engines,
    });
    // バックグラウンドで保存に失敗したときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to save searchEngines");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to set searchEngines via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to set searchEngines",
      toError(error),
    );
  }
};

const getSearchKeywords = async (): Promise<SearchKeywordValue[]> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.GET_SEARCH_KEYWORDS,
    });
    if (!isRuntimeResponse<SearchKeywordValue[]>(raw)) {
      throw new RuntimeServiceError(
        "Unexpected response shape from GET_SEARCH_KEYWORDS",
      );
    }
    return raw.result;
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to get searchKeywords via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to get searchKeywords",
      toError(error),
    );
  }
};

const setSearchKeywords = async (
  keywords: SearchKeywordValue[],
): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.SET_SEARCH_KEYWORDS,
      keywords,
    });
    // バックグラウンドで保存に失敗した・正しくない一覧だったときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to save searchKeywords");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to set searchKeywords via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to set searchKeywords",
      toError(error),
    );
  }
};

const getSuggestionsEnabled = async (): Promise<boolean> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.GET_SUGGESTIONS_ENABLED,
    });
    if (!isRuntimeResponse<boolean>(raw)) {
      throw new RuntimeServiceError(
        "Unexpected response shape from GET_SUGGESTIONS_ENABLED",
      );
    }
    return raw.result;
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to get suggestionsEnabled via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to get suggestionsEnabled",
      toError(error),
    );
  }
};

const setSuggestionsEnabled = async (enabled: boolean): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.SET_SUGGESTIONS_ENABLED,
      enabled,
    });
    // バックグラウンドで保存に失敗したときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to save suggestionsEnabled");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to set suggestionsEnabled via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to set suggestionsEnabled",
      toError(error),
    );
  }
};

const getEmacsBindingsEnabled = async (): Promise<boolean> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.GET_EMACS_BINDINGS_ENABLED,
    });
    if (!isRuntimeResponse<boolean>(raw)) {
      throw new RuntimeServiceError(
        "Unexpected response shape from GET_EMACS_BINDINGS_ENABLED",
      );
    }
    return raw.result;
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to get emacsBindingsEnabled via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to get emacsBindingsEnabled",
      toError(error),
    );
  }
};

const setEmacsBindingsEnabled = async (enabled: boolean): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.SET_EMACS_BINDINGS_ENABLED,
      enabled,
    });
    // バックグラウンドで保存に失敗したときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to save emacsBindingsEnabled");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to set emacsBindingsEnabled via runtime:", error);
    throw new RuntimeServiceError(
      "Failed to set emacsBindingsEnabled",
      toError(error),
    );
  }
};

const recordUsage = async ({
  url,
  incognito,
}: RecordUsageMessageRequest): Promise<void> => {
  // split モードのシークレットのページでは、ここで止めて background にも送らない
  const inIncognito =
    incognito === true || chrome.extension?.inIncognitoContext === true;
  if (inIncognito) return;
  try {
    await chrome.runtime.sendMessage({
      type: MessageType.RECORD_USAGE,
      url,
    });
  } catch (error) {
    // 記録できなくても結果は開けるので、ログだけ残す
    logger.error("Failed to record usage via runtime:", error);
  }
};

const clearUsage = async (): Promise<void> => {
  try {
    const raw: unknown = await chrome.runtime.sendMessage({
      type: MessageType.CLEAR_USAGE,
    });
    // バックグラウンドで消せなかったときは result が false で返る
    if (!isRuntimeResponse<boolean>(raw) || raw.result !== true) {
      throw new RuntimeServiceError("Failed to clear usage");
    }
  } catch (error) {
    if (error instanceof RuntimeServiceError) throw error;
    logger.error("Failed to clear usage via runtime:", error);
    throw new RuntimeServiceError("Failed to clear usage", toError(error));
  }
};

const createRuntimeService = (): RuntimeService => ({
  createTab,
  updateTab,
  removeTab,
  restoreSession,
  runCommand,
  queryResults,
  openContent,
  closeContent,
  connectPort,
  getTheme,
  setTheme,
  getViewMode,
  setViewMode,
  getSearchEngines,
  setSearchEngines,
  getSearchKeywords,
  setSearchKeywords,
  getSuggestionsEnabled,
  setSuggestionsEnabled,
  getEmacsBindingsEnabled,
  setEmacsBindingsEnabled,
  recordUsage,
  clearUsage,
});

export const runtimeService = createRuntimeService();
