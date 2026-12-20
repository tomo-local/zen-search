/**
 * Command Service Constants - コマンドの一覧
 *
 * コマンドを足すときは、ここに一件足し、src/locales/{en,ja}.json の commands.* に名前を足す。
 * 実行は background で動くので、Chrome の API はサービス（deps）経由で呼ぶ。
 * 並びは `>` だけを打ったときの行の順番。
 */

import {
  activeTabOf,
  currentWindowOf,
  duplicateTabIds,
  mergeWindowsPlan,
  otherTabIds,
  rightTabIds,
  sortByDomainPlan,
} from "./helper";
import {
  type Command,
  type CommandServiceDependencies,
  OPEN_SETTINGS_COMMAND_ID,
  TAB_COMMAND_IDS,
} from "./types";

/** 拡張のキーボードショートカットの設定ページ */
export const SHORTCUT_SETTINGS_URL = "chrome://extensions/shortcuts";

/** 今のウィンドウが無い（ふつうのウィンドウが開いていない）ときのエラー */
const noWindow = (): never => {
  throw new Error("No normal window is focused");
};

/** タブを閉じるコマンド。行には閉じる数を出し、実行するときに改めて数え直す */
const closeTabsCommand = (
  id: string,
  labelKey: string,
  plan: (deps: CommandServiceDependencies) => Promise<number[]>,
): Command => ({
  id,
  labelKey,
  status: async (deps) => ({ count: (await plan(deps)).length }),
  run: async (deps) => {
    await deps.tabService.removeMany({ tabIds: await plan(deps) });
  },
});

/** 今のページ（最後に触ったふつうのウィンドウの前面のタブ）。拡張のポップアップ・サイドパネルはタブではないので入らない */
const currentPage = async (
  deps: CommandServiceDependencies,
): Promise<chrome.tabs.Tab | undefined> =>
  activeTabOf(currentWindowOf(await deps.tabService.getWindows()));

const isBookmarked = async (
  deps: CommandServiceDependencies,
  url: string,
): Promise<boolean> =>
  (await deps.bookmarkService.findByUrl({ url })).length > 0;

/**
 * 選んだタブへの操作（操作の一覧 #329）。target: "tabs" なので `>` の一覧には出ない。
 * 行は UI が作る（useTabActionMenu）ので、名前の翻訳キーもそちらと合わせる
 */
const TAB_COMMANDS: readonly Command[] = [
  {
    id: TAB_COMMAND_IDS.pin,
    labelKey: "commands.pinTab",
    target: "tabs",
    run: (deps, { tabIds }) =>
      deps.tabService.setPinned({ tabIds, pinned: true }),
  },
  {
    id: TAB_COMMAND_IDS.unpin,
    labelKey: "commands.unpinTab",
    target: "tabs",
    run: (deps, { tabIds }) =>
      deps.tabService.setPinned({ tabIds, pinned: false }),
  },
  {
    id: TAB_COMMAND_IDS.mute,
    labelKey: "commands.muteTab",
    target: "tabs",
    run: (deps, { tabIds }) =>
      deps.tabService.setMuted({ tabIds, muted: true }),
  },
  {
    id: TAB_COMMAND_IDS.unmute,
    labelKey: "commands.unmuteTab",
    target: "tabs",
    run: (deps, { tabIds }) =>
      deps.tabService.setMuted({ tabIds, muted: false }),
  },
  {
    id: TAB_COMMAND_IDS.duplicate,
    labelKey: "commands.duplicateTab",
    target: "tabs",
    run: (deps, { tabIds }) => deps.tabService.duplicate({ tabIds }),
  },
  {
    id: TAB_COMMAND_IDS.reload,
    labelKey: "commands.reloadTab",
    target: "tabs",
    run: (deps, { tabIds }) => deps.tabService.reload({ tabIds }),
  },
  {
    id: TAB_COMMAND_IDS.moveToNewWindow,
    labelKey: "commands.moveTabToNewWindow",
    target: "tabs",
    run: async (deps, { tabIds }) => {
      // 一つ目のタブで新しいウィンドウを作り、残りを後ろに並べる。
      // シークレットと通常のタブは同じウィンドウに入れられないので、混ざると move が失敗する
      const [first, ...rest] = tabIds;
      if (first === undefined) throw new Error("No tabs given");
      const windowId = await deps.tabService.createWindowWithTab({
        tabId: first,
      });
      await deps.tabService.move({ tabIds: rest, windowId, index: -1 });
    },
  },
  {
    id: TAB_COMMAND_IDS.bookmark,
    labelKey: "commands.bookmarkTab",
    target: "tabs",
    run: async (deps, { tabIds }) => {
      const { windows } = await deps.tabService.getWindows();
      const byId = new Map(
        windows.flatMap((w) => w.tabs).map((tab) => [tab.id, tab]),
      );
      const pages = tabIds.flatMap((id) => {
        const tab = byId.get(id);
        return tab?.url ? [{ url: tab.url, title: tab.title || tab.url }] : [];
      });
      if (pages.length === 0) throw new Error("No tabs to bookmark");
      // 並びを保つため一つずつ足す。すでにブックマークしたページは足さない
      for (const page of pages) {
        if (await isBookmarked(deps, page.url)) continue;
        await deps.bookmarkService.add(page);
      }
    },
  },
  {
    id: TAB_COMMAND_IDS.close,
    labelKey: "commands.closeTab",
    target: "tabs",
    run: (deps, { tabIds }) => deps.tabService.removeMany({ tabIds }),
  },
];

export const COMMANDS: readonly Command[] = [
  closeTabsCommand(
    "close-duplicate-tabs",
    "commands.closeDuplicateTabs",
    async (deps) => duplicateTabIds(await deps.tabService.getWindows()),
  ),
  closeTabsCommand(
    "close-other-tabs",
    "commands.closeOtherTabs",
    async (deps) =>
      otherTabIds(currentWindowOf(await deps.tabService.getWindows())),
  ),
  closeTabsCommand(
    "close-tabs-to-right",
    "commands.closeTabsToRight",
    async (deps) =>
      rightTabIds(currentWindowOf(await deps.tabService.getWindows())),
  ),
  {
    id: "sort-tabs-by-domain",
    labelKey: "commands.sortTabsByDomain",
    run: async (deps) => {
      const windows = await deps.tabService.getWindows();
      const current = currentWindowOf(windows) ?? noWindow();
      const { tabIds, index } = sortByDomainPlan(current);
      await deps.tabService.move({ tabIds, windowId: current.id, index });
    },
  },
  {
    id: "merge-windows",
    labelKey: "commands.mergeWindows",
    run: async (deps) => {
      const windows = await deps.tabService.getWindows();
      const current = currentWindowOf(windows) ?? noWindow();
      const { pinned, unpinned } = mergeWindowsPlan(windows);
      // 固定したタブは今のウィンドウの固定したタブの後ろへ、ほかは末尾へ
      await deps.tabService.move({
        tabIds: pinned,
        windowId: current.id,
        index: current.tabs.filter((t) => t.pinned).length,
      });
      await deps.tabService.move({
        tabIds: unpinned,
        windowId: current.id,
        index: -1,
      });
    },
  },
  {
    id: "reopen-closed-tab",
    labelKey: "commands.reopenClosedTab",
    // id を省くと、最後に閉じたタブ（ウィンドウ）を開き直す（Ctrl+Shift+T と同じ）
    run: (deps) => deps.sessionService.restore({}),
  },
  {
    id: "bookmark-current-page",
    labelKey: "commands.bookmarkCurrentPage",
    status: async (deps) => {
      const url = (await currentPage(deps))?.url;
      return url && (await isBookmarked(deps, url))
        ? { labelKey: "commands.alreadyBookmarked" }
        : {};
    },
    run: async (deps) => {
      const tab = await currentPage(deps);
      if (!tab?.url) throw new Error("No page to bookmark");
      // すでにあるときは足さない（行は「ブックマーク済み」になっている）
      if (await isBookmarked(deps, tab.url)) return;
      await deps.bookmarkService.add({
        url: tab.url,
        title: tab.title || tab.url,
      });
    },
  },
  {
    // 設定は検索の画面の中のメニューなので、UI が開く（run は無い）
    id: OPEN_SETTINGS_COMMAND_ID,
    labelKey: "commands.openSettings",
  },
  {
    id: "openShortcutSettings",
    labelKey: "commands.openShortcutSettings",
    run: (deps) => deps.tabService.create({ url: SHORTCUT_SETTINGS_URL }),
  },
  ...TAB_COMMANDS,
];
