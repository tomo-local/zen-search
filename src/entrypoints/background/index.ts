import { resultService } from "@/services/result";
import {
  type InvalidateCacheKind,
  MessageType,
} from "@/services/runtime/types";
import {
  getDefaultViewMode,
  isValidViewMode,
  storageService,
} from "@/services/storage";
import { SyncStorageKey, type ViewModeValue } from "@/services/storage/types";
import { suggestionService } from "@/services/suggestion";
import { tabService } from "@/services/tab";
import { i18n } from "@/shared/lib/i18n";
import { routeCommand, routeMessage } from "./router";
import { createOmniboxHandlers, omniboxFilters } from "./router/omnibox";

// chrome.sidePanel.open() はユーザージェスチャートークンが必要なため、
// await の前に呼び出せるよう viewMode をキャッシュしておく
let cachedViewMode: ViewModeValue = "popup";

// サイドパネルの開閉状態をポート接続で追跡する
// ポートが存在する = サイドパネルが開いている
let sidePanelPort: chrome.runtime.Port | null = null;

/**
 * ポップアップ・サイドパネルへメッセージをブロードキャストする。
 * 拡張機能ページが開いていない場合は無視する。
 */
const broadcast = (message: object) => {
  chrome.runtime.sendMessage(message).catch(() => {
    // ポップアップ・サイドパネルが開いていない場合は正常系
  });
};

const broadcastInvalidateCache = (kind: InvalidateCacheKind) => {
  broadcast({ type: MessageType.INVALIDATE_CACHE, kind });
};

export default defineBackground(() => {
  const updateViewMode = (viewMode: ViewModeValue) => {
    cachedViewMode = viewMode;
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: viewMode === "sidepanel" })
      .catch(console.error);
  };

  // サイドパネルの初期化
  // getViewMode() は内部でエラーをキャッチしデフォルト値を返すため .catch() は不要
  storageService.getViewMode().then(updateViewMode);

  // viewMode変更時にキャッシュとサイドパネルの動作を更新
  storageService.subscribe(SyncStorageKey.ViewMode, (viewMode) => {
    updateViewMode(isValidViewMode(viewMode) ? viewMode : getDefaultViewMode());
  });

  // ポート接続の処理:
  // - "sidepanel": サイドパネルの開閉状態を追跡する
  // - "keepalive": ポップアップからの SW 生存維持用（接続を受け入れるだけでよい）
  // いずれのポートも接続が続く限り MV3 Service Worker を生存させる
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name === "sidepanel") {
      sidePanelPort = port;
      port.onDisconnect.addListener(() => {
        sidePanelPort = null;
      });
    }
  });

  // タブの変更をキャッシュ無効化に反映する
  chrome.tabs.onCreated.addListener(() => broadcastInvalidateCache("Tab"));
  chrome.tabs.onRemoved.addListener(() => broadcastInvalidateCache("Tab"));
  chrome.tabs.onUpdated.addListener((_id, info) => {
    // 固定・ミュート・音の状態はタブの行に印を出すので、変わったら出し直す
    if (
      info.status === "complete" ||
      info.pinned !== undefined ||
      info.mutedInfo !== undefined ||
      info.audible !== undefined
    )
      broadcastInvalidateCache("Tab");
  });
  // 今のタブ・今のウィンドウが変わると、何も打っていないときの並び（今のタブを除く）と
  // ウィンドウの番号・一覧が変わる（サイドパネルは開いたままなので取り直す）
  chrome.tabs.onActivated.addListener(() => broadcastInvalidateCache("Tab"));
  chrome.tabs.onAttached.addListener(() => broadcastInvalidateCache("Tab"));
  chrome.windows.onCreated.addListener(() => broadcastInvalidateCache("Tab"));
  chrome.windows.onRemoved.addListener(() => broadcastInvalidateCache("Tab"));
  chrome.windows.onFocusChanged.addListener(() =>
    broadcastInvalidateCache("Tab"),
  );

  // ストレージ変更を UI へ通知する（UI 側は STORAGE_CHANGED を受信して state を更新する）
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") return;
    for (const [key, { newValue }] of Object.entries(changes)) {
      broadcast({ type: MessageType.STORAGE_CHANGED, key, value: newValue });
    }
    // キーワード検索の設定が変わったら、表示中のキーワード検索の行を取り直させる
    if (SyncStorageKey.SearchKeywords in changes) {
      broadcastInvalidateCache("Keyword");
    }
  });

  // ブックマークの変更をキャッシュ無効化に反映する
  chrome.bookmarks.onCreated.addListener(() =>
    broadcastInvalidateCache("Bookmark"),
  );
  chrome.bookmarks.onRemoved.addListener(() =>
    broadcastInvalidateCache("Bookmark"),
  );
  chrome.bookmarks.onChanged.addListener(() =>
    broadcastInvalidateCache("Bookmark"),
  );

  // 履歴の変更をキャッシュ無効化に反映する
  chrome.history.onVisited.addListener(() =>
    broadcastInvalidateCache("History"),
  );
  chrome.history.onVisitRemoved.addListener(() =>
    broadcastInvalidateCache("History"),
  );

  // 最近閉じたタブ・ウィンドウの変更をキャッシュ無効化に反映する
  chrome.sessions.onChanged.addListener(() =>
    broadcastInvalidateCache("Session"),
  );

  /**
   * @description コマンドのルーティング
   */
  chrome.commands.onCommand.addListener((command, tab) => {
    routeCommand(command, tab, cachedViewMode, sidePanelPort);
  });

  /**
   * @description アドレスバーの `z` キーワード（#338）。ローカルの結果だけを候補に出す
   */
  const omnibox = createOmniboxHandlers({
    queryLocal: (query) =>
      resultService.query({ filters: omniboxFilters(query) }),
    getSearchEngines: () => storageService.getSearchEngines(),
    directSearch: (request) => suggestionService.directSearch(request),
    createTab: (request) => tabService.create(request),
    updateTab: (request) => tabService.update(request),
    setDefaultSuggestion: (description) =>
      chrome.omnibox.setDefaultSuggestion({ description }),
    t: {
      switchToTab: () => i18n.t("actions.switchToTab"),
      noResults: () => i18n.t("omnibox.noResults"),
    },
    logError: (message, error) => console.error(message, error),
  });
  chrome.omnibox.onInputChanged.addListener((text, suggest) => {
    void omnibox.onInputChanged(text, suggest);
  });
  chrome.omnibox.onInputEntered.addListener((text, disposition) => {
    void omnibox.onInputEntered(text, disposition);
  });

  /**
   * @description メッセージのルーティング
   */
  chrome.runtime.onMessage.addListener((message, sender, response) =>
    routeMessage(message, sender, response),
  );
});
