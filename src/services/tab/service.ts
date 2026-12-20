/**
 * Tab Service - マイクロサービス形式のタブ管理サービス
 * 責任: タブの検索、作成、更新、削除を担当
 */

import { convertTabToData } from "./converter";
import { fuseFilter, limitResults } from "./helper";
import type { TabService } from "./interface";
import { logger, TabServiceError, toError } from "./internal";
import type * as Type from "./types";

const queryTabs = async ({
  query,
  option,
}: Type.QueryTabsRequest): Promise<Type.Tab[]> => {
  try {
    const response = await chrome.tabs.query({});

    const tabs = fuseFilter(
      response
        .map(convertTabToData)
        .sort((a, b) => b.data.lastAccessed - a.data.lastAccessed),
      query,
    );

    logger.info(`Queried tabs: ${tabs.length} tabs found`, {
      payload: { option },
      count: tabs.length,
    });

    return limitResults(option?.count)(tabs);
  } catch (error) {
    logger.error("Failed to query tabs:", error, { payload: { option } });
    throw new TabServiceError("Failed to query tabs", toError(error));
  }
};

const createTab = async ({
  url,
  disposition = "foreground",
}: Type.CreateTabRequest): Promise<void> => {
  try {
    logger.info(`Creating tab with URL: ${url}`, { payload: { disposition } });
    switch (disposition) {
      case "background":
        await chrome.tabs.create({ url, active: false });
        return;
      case "newWindow":
        await chrome.windows.create({ url, focused: true });
        return;
      case "currentTab": {
        // service worker には「今のウィンドウ」がないため、最後に触ったウィンドウの前面のタブを使う
        const [activeTab] = await chrome.tabs.query({
          active: true,
          lastFocusedWindow: true,
        });
        if (activeTab?.id !== undefined) {
          await chrome.tabs.update(activeTab.id, { url });
          return;
        }
        // 今のタブが見つからないときは新しいタブに開く
        await chrome.tabs.create({ url });
        return;
      }
      default:
        await chrome.tabs.create({ url });
        return;
    }
  } catch (error) {
    logger.error("Failed to create tab:", error, {
      payload: { url, disposition },
    });
    throw new TabServiceError("Failed to create tab", toError(error));
  }
};

const updateTab = async ({
  tabId,
  windowId,
}: Type.UpdateTabRequest): Promise<void> => {
  try {
    logger.info(`Updating tab with ID: ${tabId}`);
    await chrome.tabs.update(tabId, { active: true });

    // Focus on the window
    if (windowId) {
      await chrome.windows.update(windowId, { focused: true });
    }
  } catch (error) {
    logger.error("Failed to update tab:", error, {
      payload: { tabId, windowId },
    });
    throw new TabServiceError("Failed to update tab", toError(error));
  }
};

const removeTab = async ({ tabId }: Type.RemoveTabRequest): Promise<void> => {
  try {
    logger.info(`Removing tab with ID: ${tabId}`);
    await chrome.tabs.remove(tabId);
  } catch (error) {
    logger.error("Failed to remove tab:", error, { payload: { tabId } });
    throw new TabServiceError("Failed to remove tab", toError(error));
  }
};

const getWindows = async (): Promise<Type.GetWindowsResponse> => {
  try {
    const windowTypes = ["normal" as chrome.windows.WindowType];
    const [windows, current] = await Promise.all([
      chrome.windows.getAll({ populate: true, windowTypes }),
      // service worker には「今のウィンドウ」がないため、最後に触ったふつうのウィンドウを使う。
      // ポップアップ・サイドパネルから呼んでも、拡張のページではなく見ているページのウィンドウになる
      chrome.windows.getLastFocused({ windowTypes }).catch(() => undefined),
    ]);
    return {
      windows: windows.flatMap((w) =>
        w.id === undefined
          ? []
          : [
              {
                id: w.id,
                incognito: w.incognito,
                tabs: [...(w.tabs ?? [])].sort((a, b) => a.index - b.index),
              },
            ],
      ),
      currentWindowId: current?.id,
    };
  } catch (error) {
    logger.error("Failed to get windows:", error);
    throw new TabServiceError("Failed to get windows", toError(error));
  }
};

const removeTabs = async ({
  tabIds,
}: Type.RemoveTabsRequest): Promise<void> => {
  if (tabIds.length === 0) return;
  try {
    logger.info(`Removing ${tabIds.length} tabs`);
    await chrome.tabs.remove(tabIds);
  } catch (error) {
    logger.error("Failed to remove tabs:", error, { payload: { tabIds } });
    throw new TabServiceError("Failed to remove tabs", toError(error));
  }
};

const moveTabs = async ({
  tabIds,
  windowId,
  index,
}: Type.MoveTabsRequest): Promise<void> => {
  if (tabIds.length === 0) return;
  try {
    logger.info(`Moving ${tabIds.length} tabs`, {
      payload: { windowId, index },
    });
    await chrome.tabs.move(tabIds, { windowId, index });
  } catch (error) {
    logger.error("Failed to move tabs:", error, {
      payload: { tabIds, windowId, index },
    });
    throw new TabServiceError("Failed to move tabs", toError(error));
  }
};

/**
 * 複数のタブへの操作の共通の形。空の対象は失敗にする（何もせずに成功を返さない）
 * @param name - ログ・エラーに出す操作の名前
 * @param run - 対象のタブの id を受け取って実行する
 */
const forTabs =
  <R extends Type.TabIdsRequest>(
    name: string,
    run: (request: R) => Promise<void>,
  ) =>
  async (request: R): Promise<void> => {
    const { tabIds } = request;
    try {
      if (tabIds.length === 0) throw new Error("No tabs given");
      logger.info(`${name}: ${tabIds.length} tabs`, { payload: { tabIds } });
      await run(request);
    } catch (error) {
      logger.error(`Failed to ${name}:`, error, { payload: { tabIds } });
      throw new TabServiceError(`Failed to ${name}`, toError(error));
    }
  };

const setPinned = forTabs<Type.SetPinnedRequest>(
  "set pinned",
  async ({ tabIds, pinned }) => {
    await Promise.all(tabIds.map((id) => chrome.tabs.update(id, { pinned })));
  },
);

const setMuted = forTabs<Type.SetMutedRequest>(
  "set muted",
  async ({ tabIds, muted }) => {
    await Promise.all(tabIds.map((id) => chrome.tabs.update(id, { muted })));
  },
);

const duplicate = forTabs("duplicate tabs", async ({ tabIds }) => {
  // 複製したタブが元の並びになるよう、一つずつ順に複製する
  for (const id of tabIds) await chrome.tabs.duplicate(id);
});

const reload = forTabs("reload tabs", async ({ tabIds }) => {
  await Promise.all(tabIds.map((id) => chrome.tabs.reload(id)));
});

const createWindowWithTab = async ({
  tabId,
}: Type.CreateWindowWithTabRequest): Promise<number> => {
  try {
    const window = await chrome.windows.create({ tabId, focused: true });
    if (window?.id === undefined) throw new Error("No window was created");
    return window.id;
  } catch (error) {
    logger.error("Failed to create window:", error, { payload: { tabId } });
    throw new TabServiceError("Failed to create window", toError(error));
  }
};

// サービスファクトリー（依存性注入対応）
const createTabService = (): TabService => ({
  query: queryTabs,
  create: createTab,
  update: updateTab,
  remove: removeTab,
  getWindows,
  removeMany: removeTabs,
  move: moveTabs,
  setPinned,
  setMuted,
  duplicate,
  reload,
  createWindowWithTab,
});

// デフォルトサービスインスタンス
export const tabService = createTabService();
