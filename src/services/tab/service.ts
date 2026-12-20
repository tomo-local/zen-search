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

// サービスファクトリー（依存性注入対応）
const createTabService = (): TabService => ({
  query: queryTabs,
  create: createTab,
  update: updateTab,
  remove: removeTab,
});

// デフォルトサービスインスタンス
export const tabService = createTabService();
