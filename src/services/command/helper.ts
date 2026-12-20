/**
 * Command Service Helper - 内部ユーティリティ関数
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 *
 * タブを片付けるコマンドの「どのタブをどうするか」はここで決める（Chrome の API を呼ばない）。
 * 固定したタブは閉じない。
 */

import type { GetWindowsResponse, TabWindow } from "@/services/tab/types";
import type { Command, CommandRow } from "./types";

/**
 * id からコマンドを探す
 * @param commands - コマンドの一覧
 * @param commandId - 探す id
 * @returns 見つかったコマンド。無ければ undefined
 */
export const findCommand = (
  commands: readonly Command[],
  commandId: string,
): Command | undefined => commands.find((c) => c.id === commandId);

/** 一度だけ呼び、二回目からは同じ Promise を返す（一覧を作る間、ウィンドウを一度だけ読む） */
export const once = <T>(fn: () => Promise<T>): (() => Promise<T>) => {
  let promise: Promise<T> | undefined;
  return () => {
    promise ??= fn();
    return promise;
  };
};

/**
 * `>` の後ろの文字でコマンドの行を絞る。空白で区切った語が全部、名前か id に含まれる行を残す
 * （大文字・小文字は区別しない。id も見るので、日本語の画面でも英語の語で探せる）
 * @param rows - 行（名前は翻訳済み）
 * @param query - `>` の後ろの文字
 * @returns 絞った行（順番はそのまま）
 */
export const filterCommandRows = (
  rows: readonly CommandRow[],
  query: string,
): CommandRow[] => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...rows];
  return rows.filter((row) => {
    const words = row.id.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/-/g, " ");
    const text = `${row.label} ${words}`.toLowerCase();
    return terms.every((term) => text.includes(term));
  });
};

/** 今のウィンドウ（最後に触ったふつうのウィンドウ） */
export const currentWindowOf = ({
  windows,
  currentWindowId,
}: GetWindowsResponse): TabWindow | undefined =>
  windows.find((w) => w.id === currentWindowId);

/** ウィンドウの前面のタブ */
export const activeTabOf = (
  window: TabWindow | undefined,
): chrome.tabs.Tab | undefined => window?.tabs.find((t) => t.active);

const idsOf = (tabs: readonly chrome.tabs.Tab[]): number[] =>
  tabs.flatMap((t) => (t.id === undefined ? [] : [t.id]));

const urlOf = (tab: chrome.tabs.Tab): string => tab.url || tab.pendingUrl || "";

/**
 * 同じ URL のタブ（すべてのウィンドウ）を一つだけ残して閉じるタブ。
 * 固定したタブは閉じない（固定したタブがあれば、それを残して固定していないほうを閉じる）。
 * 残すのは、今のウィンドウの前面のタブ > 前面のタブ > 最後に見たタブ
 * （URL は完全に同じものだけ。`#` の後ろが違うページは別とみなす）
 */
export const duplicateTabIds = (response: GetWindowsResponse): number[] => {
  const groups = new Map<string, chrome.tabs.Tab[]>();
  for (const window of response.windows) {
    for (const tab of window.tabs) {
      const url = urlOf(tab);
      if (!url) continue;
      const key = `${window.incognito}:${url}`;
      groups.set(key, [...(groups.get(key) ?? []), tab]);
    }
  }
  const rank = (tab: chrome.tabs.Tab): number[] => [
    tab.pinned ? 1 : 0,
    tab.active && tab.windowId === response.currentWindowId ? 1 : 0,
    tab.active ? 1 : 0,
    tab.lastAccessed ?? 0,
  ];
  const compare = (a: chrome.tabs.Tab, b: chrome.tabs.Tab): number => {
    const ra = rank(a);
    const rb = rank(b);
    for (let i = 0; i < ra.length; i++) {
      const diff = (rb[i] ?? 0) - (ra[i] ?? 0);
      if (diff !== 0) return diff;
    }
    return 0;
  };
  return [...groups.values()].flatMap((tabs) => {
    if (tabs.length < 2) return [];
    const [, ...rest] = [...tabs].sort(compare);
    return idsOf(rest.filter((t) => !t.pinned));
  });
};

/** 今のウィンドウの、前面のタブと固定したタブ以外のタブ */
export const otherTabIds = (window: TabWindow | undefined): number[] => {
  const active = activeTabOf(window);
  if (!window || !active) return [];
  return idsOf(window.tabs.filter((t) => t !== active && !t.pinned));
};

/** 今のウィンドウの、前面のタブより右にある固定していないタブ */
export const rightTabIds = (window: TabWindow | undefined): number[] => {
  const active = activeTabOf(window);
  if (!window || !active) return [];
  return idsOf(window.tabs.filter((t) => t.index > active.index && !t.pinned));
};

/** 並べ替えに使うドメイン（先頭の `www.` を除いたホスト名。読めない URL は URL のまま） */
export const domainOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/**
 * 今のウィンドウの固定していないタブを、ドメインの順に並べ替える並び。
 * 同じドメインの中は今の順番のまま。固定したタブは動かさない（その後ろに並べる）
 * @returns 並べたタブの id と、置き始める位置（固定したタブの数）
 */
export const sortByDomainPlan = (
  window: TabWindow | undefined,
): { tabIds: number[]; index: number } => {
  if (!window) return { tabIds: [], index: 0 };
  const pinned = window.tabs.filter((t) => t.pinned);
  const sorted = window.tabs
    .filter((t) => !t.pinned)
    .map((tab, order) => ({ tab, order, domain: domainOf(urlOf(tab)) }))
    .sort((a, b) =>
      a.domain === b.domain ? a.order - b.order : a.domain < b.domain ? -1 : 1,
    )
    .map(({ tab }) => tab);
  return { tabIds: idsOf(sorted), index: pinned.length };
};

/**
 * ほかのウィンドウのタブ（今のウィンドウへ移すもの）。
 * シークレットとふつうのウィンドウの間では移せないので、今のウィンドウと同じ種類だけ。
 * 固定したタブと固定していないタブに分ける（固定したタブは固定したタブの後ろへ移す）
 */
export const mergeWindowsPlan = (
  response: GetWindowsResponse,
): { pinned: number[]; unpinned: number[] } => {
  const current = currentWindowOf(response);
  if (!current) return { pinned: [], unpinned: [] };
  const tabs = response.windows
    .filter((w) => w.id !== current.id && w.incognito === current.incognito)
    .flatMap((w) => w.tabs);
  return {
    pinned: idsOf(tabs.filter((t) => t.pinned)),
    unpinned: idsOf(tabs.filter((t) => !t.pinned)),
  };
};
