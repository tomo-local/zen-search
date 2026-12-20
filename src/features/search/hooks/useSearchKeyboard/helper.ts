/**
 * useSearchKeyboard関連のヘルパー関数
 */

import type { OpenDisposition } from "@/services/tab/types";
import type { KeyBinding, NavigationAction } from "./types";

/**
 * キーボードイベントがキーバインドにマッチするかチェック
 * @param event - キーボードイベント
 * @param binding - キーバインド
 * @returns マッチしたらtrue
 */
export function matchesKeyBinding(
  event: React.KeyboardEvent,
  binding: KeyBinding,
): boolean {
  if (event.key !== binding.key) return false;
  if (!!event.ctrlKey !== !!binding.ctrlKey) return false;
  if (!!event.altKey !== !!binding.altKey) return false;
  if (!!event.metaKey !== !!binding.metaKey) return false;
  if (!!event.shiftKey !== !!binding.shiftKey) return false;
  return true;
}

/**
 * キーバインドの配列からアクションを検索
 * @param event - キーボードイベント
 * @param bindings - キーバインドの配列
 * @returns マッチしたアクション、なければnull
 */
export function findAction(
  event: React.KeyboardEvent,
  bindings: KeyBinding[],
): NavigationAction | null {
  const binding = bindings.find((b) => matchesKeyBinding(event, b));
  return binding ? binding.action : null;
}

/**
 * インデックスを計算
 * @param action - ナビゲーションアクション
 * @param currentIndex - 現在のインデックス
 * @param totalCount - 総数
 * @param pageStep - ページステップ
 * @returns 新しいインデックス
 */
export function calculateNewIndex(
  action: NavigationAction,
  currentIndex: number,
  totalCount: number,
  pageStep: number,
): number {
  if (totalCount === 0) return 0;

  switch (action) {
    case "next":
      return currentIndex < totalCount - 1 ? currentIndex + 1 : 0;

    case "prev":
      return currentIndex > 0 ? currentIndex - 1 : totalCount - 1;

    case "first":
      return 0;

    case "last":
      return totalCount - 1;

    case "nextPage":
      return Math.min(currentIndex + pageStep, totalCount - 1);

    case "prevPage":
      return Math.max(currentIndex - pageStep, 0);

    default:
      return currentIndex;
  }
}

/**
 * スクロール位置を調整
 * @param listRef - リストのRef
 * @param index - インデックス
 * @param behavior - スクロール動作
 */
export function scrollToIndex(
  listRef: React.RefObject<HTMLUListElement | null>,
  index: number,
  behavior: ScrollBehavior = "smooth",
): void {
  if (!listRef.current || index < 0) return;

  const selectedItem = listRef.current.children[index] as HTMLElement;
  if (!selectedItem) return;

  selectedItem.scrollIntoView({
    block: "nearest",
    behavior,
  });
}

/**
 * デバウンス処理
 * @param fn - 実行する関数
 * @param delayMs - 遅延時間（ミリ秒）
 * @returns デバウンスされた関数
 */
// biome-ignore lint/suspicious/noExplicitAny: デバウンス関数の汎用性のため
export function debounce<T extends (...args: any[]) => void>(
  fn: T,
  delayMs: number,
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      fn(...args);
    }, delayMs);
  };
}

/**
 * 選択中のタブを閉じるキー（Shift+Delete）かどうか
 *
 * Ctrl/Cmd+Backspace は入力欄の単語削除・行削除と衝突するため使わない。
 * Mac では fn+Shift+Backspace で Delete キーになる。
 * @param event - キーボードイベント
 * @returns 閉じるキーなら true
 */
export function isCloseTabKey(
  event: Pick<
    React.KeyboardEvent,
    "key" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey" | "repeat"
  >,
): boolean {
  // 押しっぱなしで連続して閉じないよう、リピートは無視する
  if (event.repeat) return false;
  return (
    event.key === "Delete" &&
    event.shiftKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey
  );
}

/**
 * 行を一つ除いたあとの選択位置を計算
 *
 * 選択中の行より前が消えたら一つ詰め、選択中の行が消えたら同じ位置（末尾なら一つ前）に留める。
 * @param selectedIndex - 除く前の選択位置
 * @param removedIndex - 除いた行の位置
 * @param newLength - 除いたあとの件数
 * @returns 新しい選択位置
 */
export function indexAfterRemoval(
  selectedIndex: number,
  removedIndex: number,
  newLength: number,
): number {
  if (newLength <= 0) return 0;
  const shifted =
    removedIndex < selectedIndex ? selectedIndex - 1 : selectedIndex;
  return Math.min(Math.max(shifted, 0), newLength - 1);
}

/**
 * 修飾キーとマウスのボタンから、結果の開き方を決める
 *
 * - 中クリック・Cmd（Mac）/ Ctrl（Mac 以外）: 裏で新しいタブ
 * - Shift: 新しいウィンドウ
 * - Alt: 今のタブ
 * - なし: 新しいタブを前面に
 *
 * 修飾キーを複数押したときは、上の順で先に当たったものを使う。
 * Mac の Ctrl は右クリック扱いになるため見ない。Mac 以外の Meta（Windows キー）も見ない。
 * @param event - キーボードかマウスのイベント（`button` はマウスのときだけ）
 * @param isMac - Mac かどうか
 * @returns 開き方
 */
export function getOpenDisposition(
  event: Pick<
    React.KeyboardEvent,
    "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
  > & {
    button?: number;
  },
  isMac: boolean,
): OpenDisposition {
  if (event.button === 1) return "background";
  if (isMac ? event.metaKey : event.ctrlKey) return "background";
  if (event.shiftKey) return "newWindow";
  if (event.altKey) return "currentTab";
  return "foreground";
}

/**
 * 選択位置を結果の範囲内に収める
 *
 * 再検索で結果が減ったときに、選択が一覧の外を指したままにならないようにする。
 * @param selectedIndex - 今の選択位置
 * @param length - 結果の件数
 * @returns 範囲内の選択位置（結果がなければ 0）
 */
export function clampIndex(selectedIndex: number, length: number): number {
  if (length <= 0) return 0;
  return Math.min(Math.max(selectedIndex, 0), length - 1);
}

/** 入力欄で Enter を押したときにすること */
export type EnterAction = "retry" | "select" | "none";

/**
 * 入力欄で Enter を押したときにすることを決める
 *
 * 検索に失敗しているとき（再試行できるとき）は、結果を開く代わりに検索をやり直す。
 * @param canRetry - 再試行できるか（検索に失敗しているか）
 * @param hasSelection - 選択中の結果があるか
 * @returns すること
 */
export function getEnterAction(
  canRetry: boolean,
  hasSelection: boolean,
): EnterAction {
  if (canRetry) return "retry";
  if (hasSelection) return "select";
  return "none";
}

/**
 * 入力欄の矢印キー以外で、一覧の選択を動かすために回すキーかどうか
 *
 * - PageUp / PageDown: 1行の入力欄では使わないので、一覧のページ移動に回す
 * - Ctrl+N / Ctrl+P: Emacs 風のキー操作（設定がオンのときだけ効く）
 *
 * Home / End は入力欄のカーソル移動に使うので回さない。
 * @param event - キーボードイベント
 * @returns 一覧の選択に回すキーなら true
 */
export function isListNavigationKey(
  event: Pick<
    React.KeyboardEvent,
    "key" | "ctrlKey" | "altKey" | "metaKey" | "shiftKey"
  >,
): boolean {
  const { key, ctrlKey, altKey, metaKey, shiftKey } = event;
  if (key === "PageUp" || key === "PageDown") {
    return !ctrlKey && !altKey && !metaKey && !shiftKey;
  }
  return (
    (key === "n" || key === "p") && ctrlKey && !altKey && !metaKey && !shiftKey
  );
}
