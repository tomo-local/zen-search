import { commandService } from "@/services/command";
import { contentService } from "@/services/content";
import { type QueryResultsRequest, resultService } from "@/services/result";
import { MessageType } from "@/services/runtime/types";
import { type RestoreSessionRequest, sessionService } from "@/services/session";
import { getDefaultSearchKeywords, storageService } from "@/services/storage";
import type { SearchKeywordValue } from "@/services/storage/types";
import {
  type CreateTabRequest,
  isOpenDisposition,
  type RemoveTabRequest,
  tabService,
  type UpdateTabRequest,
} from "@/services/tab";
import { usageService } from "@/services/usage";
import { canRecordUsage } from "./usage";

const {
  OPEN_POPUP,
  CREATE_TAB,
  UPDATE_TAB,
  REMOVE_TAB,
  RESTORE_SESSION,
  RUN_COMMAND,
  GET_THEME,
  SET_THEME,
  GET_VIEW_MODE,
  SET_VIEW_MODE,
  GET_SEARCH_ENGINES,
  SET_SEARCH_ENGINES,
  GET_SEARCH_KEYWORDS,
  SET_SEARCH_KEYWORDS,
  GET_SUGGESTIONS_ENABLED,
  SET_SUGGESTIONS_ENABLED,
  GET_EMACS_BINDINGS_ENABLED,
  SET_EMACS_BINDINGS_ENABLED,
  QUERY_RESULT,
  SWITCH_VIEW_MODE,
  RECORD_USAGE,
  CLEAR_USAGE,
} = MessageType;

// 送信元コンテキスト（popup / sidepanel）ごとに AbortController を管理する。
// これにより、複数コンテキストが同時に開いていても互いにキャンセルしない。
const queryResultControllers = new Map<string, AbortController>();

function sendResponse(
  type: string,
  result: unknown,
  response: (res: object) => void,
) {
  response({ type, result });
}

type RouterMessage =
  | { type: MessageType.OPEN_POPUP }
  | { type: MessageType.SWITCH_VIEW_MODE }
  | ({ type: MessageType.CREATE_TAB } & CreateTabRequest)
  | ({ type: MessageType.UPDATE_TAB } & UpdateTabRequest)
  | ({ type: MessageType.REMOVE_TAB } & RemoveTabRequest)
  | ({ type: MessageType.RESTORE_SESSION } & RestoreSessionRequest)
  | { type: MessageType.RUN_COMMAND; commandId: string; tabIds?: number[] }
  | ({ type: MessageType.QUERY_RESULT } & QueryResultsRequest)
  | { type: MessageType.GET_THEME }
  | { type: MessageType.SET_THEME; theme: string }
  | { type: MessageType.GET_VIEW_MODE }
  | { type: MessageType.SET_VIEW_MODE; viewMode: string }
  | { type: MessageType.GET_SEARCH_ENGINES }
  | { type: MessageType.SET_SEARCH_ENGINES; engines: string[] }
  | { type: MessageType.GET_SEARCH_KEYWORDS }
  | { type: MessageType.SET_SEARCH_KEYWORDS; keywords: unknown[] }
  | { type: MessageType.GET_SUGGESTIONS_ENABLED }
  | { type: MessageType.SET_SUGGESTIONS_ENABLED; enabled: boolean }
  | { type: MessageType.GET_EMACS_BINDINGS_ENABLED }
  | { type: MessageType.SET_EMACS_BINDINGS_ENABLED; enabled: boolean }
  | { type: MessageType.RECORD_USAGE; url: string; incognito?: boolean }
  | { type: MessageType.CLEAR_USAGE };

function isRouterMessage(msg: unknown): msg is RouterMessage {
  if (typeof msg !== "object" || msg === null || !("type" in msg)) return false;
  const { type } = msg as { type: unknown };
  switch (type) {
    case MessageType.OPEN_POPUP:
    case MessageType.SWITCH_VIEW_MODE:
    case MessageType.GET_THEME:
    case MessageType.GET_VIEW_MODE:
    case MessageType.GET_SEARCH_ENGINES:
    case MessageType.GET_SEARCH_KEYWORDS:
    case MessageType.GET_SUGGESTIONS_ENABLED:
    case MessageType.GET_EMACS_BINDINGS_ENABLED:
    case MessageType.CLEAR_USAGE:
      return true;
    case MessageType.RECORD_USAGE: {
      if (!("url" in msg) || typeof (msg as { url: unknown }).url !== "string")
        return false;
      const { incognito } = msg as { incognito?: unknown };
      return incognito === undefined || typeof incognito === "boolean";
    }
    case MessageType.SET_THEME:
      return (
        "theme" in msg && typeof (msg as { theme: unknown }).theme === "string"
      );
    case MessageType.SET_VIEW_MODE:
      return (
        "viewMode" in msg &&
        typeof (msg as { viewMode: unknown }).viewMode === "string"
      );
    case MessageType.SET_SEARCH_ENGINES:
      return (
        "engines" in msg && Array.isArray((msg as { engines: unknown }).engines)
      );
    case MessageType.SET_SEARCH_KEYWORDS:
      // 中身は storageService.setSearchKeywords が確かめる（正しくなければ保存しない）
      return (
        "keywords" in msg &&
        Array.isArray((msg as { keywords: unknown }).keywords)
      );
    case MessageType.SET_SUGGESTIONS_ENABLED:
    case MessageType.SET_EMACS_BINDINGS_ENABLED:
      return (
        "enabled" in msg &&
        typeof (msg as { enabled: unknown }).enabled === "boolean"
      );
    case MessageType.CREATE_TAB: {
      if (!("url" in msg) || typeof (msg as { url: unknown }).url !== "string")
        return false;
      // disposition は省略可。渡されたときは既知の値だけ受け付ける
      const { disposition } = msg as { disposition?: unknown };
      return disposition === undefined || isOpenDisposition(disposition);
    }
    case MessageType.UPDATE_TAB:
      return (
        "tabId" in msg &&
        typeof (msg as { tabId: unknown }).tabId === "number" &&
        "windowId" in msg &&
        typeof (msg as { windowId: unknown }).windowId === "number"
      );
    case MessageType.REMOVE_TAB:
      return (
        "tabId" in msg && typeof (msg as { tabId: unknown }).tabId === "number"
      );
    case MessageType.RESTORE_SESSION:
      return (
        "sessionId" in msg &&
        typeof (msg as { sessionId: unknown }).sessionId === "string"
      );
    case MessageType.RUN_COMMAND: {
      if (
        !("commandId" in msg) ||
        typeof (msg as { commandId: unknown }).commandId !== "string"
      )
        return false;
      // tabIds は省略可。渡されたときはタブ ID（整数）の配列だけ受け付ける
      const { tabIds } = msg as { tabIds?: unknown };
      return (
        tabIds === undefined ||
        (Array.isArray(tabIds) && tabIds.every((id) => Number.isInteger(id)))
      );
    }
    case MessageType.QUERY_RESULT:
      return (
        "filters" in msg &&
        typeof (msg as { filters: unknown }).filters === "object" &&
        (msg as { filters: unknown }).filters !== null
      );
    default:
      return false;
  }
}

/**
 * 受信したメッセージを解析し、適切なサービスへルーティングします。
 *
 * @param message 受信したメッセージオブジェクト
 * @param sender メッセージの送信元情報
 * @param response レスポンスを返却するためのコールバック関数
 * @returns メッセージが正常に処理された場合は true、それ以外は false
 */
export function routeMessage(
  message: unknown,
  sender: chrome.runtime.MessageSender,
  response: (res?: object) => void,
): boolean {
  if (!isRouterMessage(message)) return false;

  switch (message.type) {
    case OPEN_POPUP:
      contentService.openTabs(() => contentService.open({}));
      return true;

    case CREATE_TAB: {
      const { url, disposition } = message;
      tabService
        .create({ url, disposition })
        .then(() => {
          sendResponse(CREATE_TAB, true, response);
        })
        .catch((error) => {
          console.error("Error handling CREATE_TAB:", error);
          sendResponse(CREATE_TAB, false, response);
        });
      return true;
    }
    case UPDATE_TAB: {
      const { tabId, windowId } = message;
      tabService
        .update({ tabId, windowId })
        .then(() => {
          sendResponse(UPDATE_TAB, true, response);
        })
        .catch((error) => {
          console.error("Error handling UPDATE_TAB:", error);
          sendResponse(UPDATE_TAB, false, response);
        });
      return true;
    }
    case REMOVE_TAB: {
      const { tabId } = message;
      tabService
        .remove({ tabId })
        .then(() => {
          sendResponse(REMOVE_TAB, true, response);
        })
        .catch((error) => {
          console.error("Error handling REMOVE_TAB:", error);
          sendResponse(REMOVE_TAB, false, response);
        });
      return true;
    }

    case RESTORE_SESSION: {
      const { sessionId } = message;
      sessionService
        .restore({ sessionId })
        .then(() => {
          sendResponse(RESTORE_SESSION, true, response);
        })
        .catch((error) => {
          console.error("Error handling RESTORE_SESSION:", error);
          sendResponse(RESTORE_SESSION, false, response);
        });
      return true;
    }

    case RUN_COMMAND: {
      const { commandId, tabIds } = message;
      // 知らない id・実行の失敗は false を返す（UI の runtimeService.runCommand が reject する）
      commandService
        .run({ commandId, tabIds })
        .then(() => sendResponse(RUN_COMMAND, true, response))
        .catch((error) => {
          console.error("Error handling RUN_COMMAND:", error);
          sendResponse(RUN_COMMAND, false, response);
        });
      return true;
    }

    case QUERY_RESULT: {
      const { filters } = message;

      // ローカル（タブ・ブックマーク・履歴）だけの問い合わせはネットワークに出ないので取り消さない。
      // ここで取り消すと、同じ送信元が並行して出しているサジェストの取得まで止めてしまう
      if (filters.scope === "local") {
        resultService
          .query({ filters })
          .then((results) => sendResponse(QUERY_RESULT, results, response))
          .catch((error) => {
            console.error("Error handling QUERY_RESULT:", error);
            sendResponse(QUERY_RESULT, [], response);
          });
        return true;
      }

      // 送信元ごとに前回のリクエストをキャンセルして新しいコントローラーを作成
      const senderKey = sender.documentId ?? sender.url ?? "unknown";
      queryResultControllers.get(senderKey)?.abort();
      const controller = new AbortController();
      queryResultControllers.set(senderKey, controller);
      const { signal } = controller;
      // 後から来たリクエストのコントローラーを消さないよう、自分のときだけ消す
      const release = () => {
        if (queryResultControllers.get(senderKey) === controller) {
          queryResultControllers.delete(senderKey);
        }
      };

      resultService
        .query({ filters, signal })
        .then((results) => {
          sendResponse(QUERY_RESULT, results, response);
          release();
        })
        .catch((error) => {
          if (!signal.aborted) {
            console.error("Error handling QUERY_RESULT:", error);
          }
          sendResponse(QUERY_RESULT, [], response);
          release();
        });
      return true;
    }

    case SWITCH_VIEW_MODE: {
      // ユーザージェスチャートークンが有効なうちに同期的に呼ぶ
      chrome.action.openPopup().catch(console.error);
      sendResponse(SWITCH_VIEW_MODE, true, response);
      return true;
    }

    case GET_THEME: {
      storageService
        .getTheme()
        .then((theme) => sendResponse(GET_THEME, theme, response))
        .catch((error) => {
          console.error("Error handling GET_THEME:", error);
          sendResponse(GET_THEME, "system", response);
        });
      return true;
    }

    case SET_THEME: {
      const { theme } = message;
      storageService
        .setTheme({
          theme: theme as import("@/services/storage/types").ThemeValue,
        })
        .then(() => sendResponse(SET_THEME, true, response))
        .catch((error) => {
          console.error("Error handling SET_THEME:", error);
          sendResponse(SET_THEME, false, response);
        });
      return true;
    }

    case GET_VIEW_MODE: {
      storageService
        .getViewMode()
        .then((viewMode) => sendResponse(GET_VIEW_MODE, viewMode, response))
        .catch((error) => {
          console.error("Error handling GET_VIEW_MODE:", error);
          sendResponse(GET_VIEW_MODE, "popup", response);
        });
      return true;
    }

    case SET_VIEW_MODE: {
      const { viewMode } = message;
      storageService
        .setViewMode(
          viewMode as import("@/services/storage/types").ViewModeValue,
        )
        .then(() => sendResponse(SET_VIEW_MODE, true, response))
        .catch((error) => {
          console.error("Error handling SET_VIEW_MODE:", error);
          sendResponse(SET_VIEW_MODE, false, response);
        });
      return true;
    }

    case GET_SEARCH_ENGINES: {
      storageService
        .getSearchEngines()
        .then((engines) => sendResponse(GET_SEARCH_ENGINES, engines, response))
        .catch((error) => {
          console.error("Error handling GET_SEARCH_ENGINES:", error);
          sendResponse(GET_SEARCH_ENGINES, ["google"], response);
        });
      return true;
    }

    case SET_SEARCH_ENGINES: {
      const { engines } = message;
      storageService
        .setSearchEngines(
          engines as import("@/services/storage/types").SearchEngineValue[],
        )
        .then(() => sendResponse(SET_SEARCH_ENGINES, true, response))
        .catch((error) => {
          console.error("Error handling SET_SEARCH_ENGINES:", error);
          sendResponse(SET_SEARCH_ENGINES, false, response);
        });
      return true;
    }

    case GET_SEARCH_KEYWORDS: {
      storageService
        .getSearchKeywords()
        .then((keywords) =>
          sendResponse(GET_SEARCH_KEYWORDS, keywords, response),
        )
        .catch((error) => {
          console.error("Error handling GET_SEARCH_KEYWORDS:", error);
          sendResponse(
            GET_SEARCH_KEYWORDS,
            getDefaultSearchKeywords(),
            response,
          );
        });
      return true;
    }

    case SET_SEARCH_KEYWORDS: {
      const { keywords } = message;
      storageService
        .setSearchKeywords(keywords as SearchKeywordValue[])
        .then(() => sendResponse(SET_SEARCH_KEYWORDS, true, response))
        .catch((error) => {
          console.error("Error handling SET_SEARCH_KEYWORDS:", error);
          sendResponse(SET_SEARCH_KEYWORDS, false, response);
        });
      return true;
    }

    case GET_SUGGESTIONS_ENABLED: {
      storageService
        .getSuggestionsEnabled()
        .then((enabled) =>
          sendResponse(GET_SUGGESTIONS_ENABLED, enabled, response),
        )
        .catch((error) => {
          console.error("Error handling GET_SUGGESTIONS_ENABLED:", error);
          sendResponse(GET_SUGGESTIONS_ENABLED, true, response);
        });
      return true;
    }

    case SET_SUGGESTIONS_ENABLED: {
      const { enabled } = message;
      storageService
        .setSuggestionsEnabled(enabled)
        .then(() => sendResponse(SET_SUGGESTIONS_ENABLED, true, response))
        .catch((error) => {
          console.error("Error handling SET_SUGGESTIONS_ENABLED:", error);
          sendResponse(SET_SUGGESTIONS_ENABLED, false, response);
        });
      return true;
    }

    case GET_EMACS_BINDINGS_ENABLED: {
      storageService
        .getEmacsBindingsEnabled()
        .then((enabled) =>
          sendResponse(GET_EMACS_BINDINGS_ENABLED, enabled, response),
        )
        .catch((error) => {
          console.error("Error handling GET_EMACS_BINDINGS_ENABLED:", error);
          sendResponse(GET_EMACS_BINDINGS_ENABLED, false, response);
        });
      return true;
    }

    case SET_EMACS_BINDINGS_ENABLED: {
      const { enabled } = message;
      storageService
        .setEmacsBindingsEnabled(enabled)
        .then(() => sendResponse(SET_EMACS_BINDINGS_ENABLED, true, response))
        .catch((error) => {
          console.error("Error handling SET_EMACS_BINDINGS_ENABLED:", error);
          sendResponse(SET_EMACS_BINDINGS_ENABLED, false, response);
        });
      return true;
    }

    case RECORD_USAGE: {
      const { url, incognito } = message;
      canRecordUsage(incognito, sender)
        .then((allowed) => (allowed ? usageService.record({ url }) : undefined))
        .then(() => sendResponse(RECORD_USAGE, true, response))
        .catch((error) => {
          console.error("Error handling RECORD_USAGE:", error);
          sendResponse(RECORD_USAGE, false, response);
        });
      return true;
    }

    case CLEAR_USAGE: {
      usageService
        .clear()
        .then(() => {
          sendResponse(CLEAR_USAGE, true, response);
          // 開いているポップアップ・サイドパネルのローカルのキャッシュを捨て、並びをすぐ戻す
          chrome.runtime
            .sendMessage({ type: MessageType.INVALIDATE_CACHE, kind: "Usage" })
            .catch(() => {
              // 受け取るページが無いときは正常系
            });
        })
        .catch((error) => {
          console.error("Error handling CLEAR_USAGE:", error);
          sendResponse(CLEAR_USAGE, false, response);
        });
      return true;
    }

    default: {
      const _exhaustive: never = message;
      return false;
    }
  }
}
