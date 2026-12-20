/**
 * useTabActionMenu関連のヘルパー関数
 *
 * - 選んだタブへの操作の一覧（Cmd/Ctrl+K #329）の行を作る
 * - 選んだ行の URL・Markdown のリンクをコピーする（Cmd/Ctrl+C・Cmd/Ctrl+Shift+C #339）
 */

import type { Action } from "@/services/action/types";
import { TAB_COMMAND_IDS, type TabCommandId } from "@/services/command/types";
import type { Kind, Result } from "@/services/result/types";

/** コピーする形 */
export type CopyFormat = "url" | "markdown";

type ModifierKeys = Pick<
  React.KeyboardEvent,
  "key" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey"
>;

/** Mac は Cmd、それ以外は Ctrl。もう片方が押されていたら当てはまらない */
const isModOnly = (event: ModifierKeys, isMac: boolean): boolean =>
  isMac
    ? event.metaKey && !event.ctrlKey && !event.altKey
    : event.ctrlKey && !event.metaKey && !event.altKey;

/**
 * 操作の一覧を開く・閉じるキー（Cmd/Ctrl+K）かどうか
 * @param event - キーボードイベント
 * @param isMac - Mac かどうか
 * @returns 当てはまれば true
 */
export function isActionMenuKey(event: ModifierKeys, isMac: boolean): boolean {
  return (
    isModOnly(event, isMac) &&
    !event.shiftKey &&
    event.key.toLowerCase() === "k"
  );
}

/**
 * コピーのキーから、コピーする形を決める
 *
 * - Cmd/Ctrl+C: URL
 * - Cmd/Ctrl+Shift+C: Markdown のリンク
 * @param event - キーボードイベント
 * @param isMac - Mac かどうか
 * @returns コピーする形。コピーのキーでなければ null
 */
export function copyFormatOf(
  event: ModifierKeys,
  isMac: boolean,
): CopyFormat | null {
  // Shift 付きでは key が "C" になる
  if (!isModOnly(event, isMac) || event.key.toLowerCase() !== "c") return null;
  return event.shiftKey ? "markdown" : "url";
}

/**
 * URL をコピーできる行か
 *
 * 開く先のある行（タブ・ブックマーク・履歴・候補・URL を開く行など）だけ。
 * 計算の行の URL は式を検索するページなので除く（Enter で値をコピーできる）。
 * @param result - 行
 * @returns コピーできれば true
 */
export function hasCopyableUrl(result: Result<Kind>): boolean {
  return result.url !== "" && result.type !== "Action.Calculation";
}

/** Markdown のリンクの文字で、そのままだと壊れるものを逃がす */
const escapeMarkdownText = (text: string): string =>
  text.replace(/[\\[\]]/g, (c) => `\\${c}`);

/** リンク先の括弧・空白はリンクの終わりと読まれるので、URL の形で逃がす */
const escapeMarkdownUrl = (url: string): string =>
  url.replace(
    /[()\s]/g,
    // encodeURIComponent は括弧を逃がさないので、文字コードから作る
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
  );

/**
 * 一つの行のコピーする文字
 * @param page - タイトルと URL
 * @param format - コピーする形
 * @returns コピーする文字
 */
export function formatCopyText(
  page: Pick<Result<Kind>, "title" | "url">,
  format: CopyFormat,
): string {
  if (format === "url") return page.url;
  // タイトルが無いときは URL を見出しにする
  const title = page.title.trim() || page.url;
  return `[${escapeMarkdownText(title)}](${escapeMarkdownUrl(page.url)})`;
}

/**
 * いくつかの行をまとめてコピーする文字（一行に一つ）
 * @param pages - 行（コピーできない行は除く）
 * @param format - コピーする形
 * @returns コピーする文字。コピーできる行が無ければ null
 */
export function copyTextOf(
  pages: readonly Result<Kind>[],
  format: CopyFormat,
): string | null {
  const lines = pages
    .filter(hasCopyableUrl)
    .map((page) => formatCopyText(page, format));
  return lines.length > 0 ? lines.join("\n") : null;
}

/** 操作の一覧の行に出す名前の翻訳キー */
const COMMAND_LABEL_KEYS: Record<TabCommandId, string> = {
  [TAB_COMMAND_IDS.pin]: "commands.pinTab",
  [TAB_COMMAND_IDS.unpin]: "commands.unpinTab",
  [TAB_COMMAND_IDS.mute]: "commands.muteTab",
  [TAB_COMMAND_IDS.unmute]: "commands.unmuteTab",
  [TAB_COMMAND_IDS.duplicate]: "commands.duplicateTab",
  [TAB_COMMAND_IDS.reload]: "commands.reloadTab",
  [TAB_COMMAND_IDS.moveToNewWindow]: "commands.moveTabToNewWindow",
  [TAB_COMMAND_IDS.bookmark]: "commands.bookmarkTab",
  [TAB_COMMAND_IDS.close]: "commands.closeTab",
};

/** 行の id の接頭辞（検索結果の行の id と重ならないように） */
const ROW_ID_PREFIX = "tab-action-";

/**
 * 選んだタブへの操作の一覧の行を作る
 *
 * 固定・ミュートは、すべてのタブがその状態のときだけ「外す」を出す（混ざっていれば揃える方）。
 * @param tabs - 対象のタブの行（一つ以上）
 * @param t - 翻訳
 * @returns 操作の行（コマンドの行とコピーの行）
 */
export function buildTabActionRows(
  tabs: readonly Result<"Tab">[],
  t: (key: string) => string,
): Result<"Action.Command" | "Action.Copy">[] {
  if (tabs.length === 0) return [];
  const tabIds = tabs.map((tab) => tab.data.id);
  const allPinned = tabs.every((tab) => tab.data.pinned);
  const allMuted = tabs.every((tab) => tab.data.mutedInfo?.muted);

  const command = (commandId: TabCommandId): Action<"Action.Command"> => {
    const label = t(COMMAND_LABEL_KEYS[commandId]);
    return {
      id: `${ROW_ID_PREFIX}${commandId}`,
      type: "Action.Command",
      title: label,
      url: "",
      data: { commandId, label, tabIds },
    };
  };
  const copy = (format: CopyFormat): Action<"Action.Copy"> | null => {
    const value = copyTextOf(tabs, format);
    if (value === null) return null;
    const label = t(
      format === "url" ? "tabActions.copyUrl" : "tabActions.copyMarkdown",
    );
    return {
      id: `${ROW_ID_PREFIX}copy-${format}`,
      type: "Action.Copy",
      title: label,
      url: "",
      data: { value, label },
    };
  };

  const rows: (Action<"Action.Command"> | Action<"Action.Copy"> | null)[] = [
    command(allPinned ? TAB_COMMAND_IDS.unpin : TAB_COMMAND_IDS.pin),
    command(allMuted ? TAB_COMMAND_IDS.unmute : TAB_COMMAND_IDS.mute),
    command(TAB_COMMAND_IDS.duplicate),
    command(TAB_COMMAND_IDS.reload),
    command(TAB_COMMAND_IDS.moveToNewWindow),
    command(TAB_COMMAND_IDS.close),
    copy("url"),
    copy("markdown"),
    command(TAB_COMMAND_IDS.bookmark),
  ];
  return rows.filter((row) => row !== null);
}
