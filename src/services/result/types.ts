/**
 * Result Service Types - Result関連の型定義
 */

import type { Action, Kind as ActionKind } from "@/services/action/types";
import type { Bookmark } from "@/services/bookmark/types";
import type { ChromePage } from "@/services/chromePage/types";
import type { History } from "@/services/history/types";
import type { Session } from "@/services/session/types";
import type { SearchEngineValue } from "@/services/storage/types";
import type { Suggestion } from "@/services/suggestion/types";
import type { Tab } from "@/services/tab/types";
import type { Window } from "@/services/window/types";

export type Kind =
  | "Tab"
  | "Bookmark"
  | "History"
  | "Session"
  | "Suggestion"
  | "Window"
  | "ChromePage"
  | ActionKind;

export interface Result<T extends Kind> {
  id: string;
  type: T;
  title: string;
  url: string;
  data: ResultData<T>;
  /**
   * Fuse.js のスコア（0 が完全一致、大きいほど遠い）。クエリがあるときだけ付く。
   * タブ・ブックマーク・履歴は、よく選ぶほど加点の分だけ小さくなる（負にもなる）。
   * UI が範囲ごとに分けて受け取った結果を、まとめて検索したときと同じ順に並べるのに使う。
   */
  score?: number;
  /**
   * 検索語と一致した範囲（#336）。行の部品が太字にするだけで、計算は検索の側でする。
   * 検索語があり、タブ・ブックマーク・履歴・最近閉じたタブ・ウィンドウ・Chrome のページの行だけに付く
   */
  highlights?: Highlights;
}

/** 文字列の中の範囲。start から end の手前まで（UTF-16 の位置） */
export interface TextRange {
  start: number;
  end: number;
}

/**
 * 行に表示する文字の、検索語と一致した範囲
 * - `title`: 行の題名（行の部品が出す文字と同じ。displayTitleOf）
 * - `subtitle`: 題名の横・下に出す文字（ブックマーク・履歴はドメイン、Chrome のページは URL）
 */
export interface Highlights {
  title?: TextRange[];
  subtitle?: TextRange[];
}

export type ResultDataMap = {
  Tab: Tab["data"];
  Bookmark: Bookmark["data"];
  History: History["data"];
  Session: Session["data"];
  Suggestion: Suggestion["data"];
  Window: Window["data"];
  ChromePage: ChromePage["data"];
  // 特殊なAction機能
  "Action.Calculation": Action<"Action.Calculation">["data"];
  "Action.OpenUrl": Action<"Action.OpenUrl">["data"];
  "Action.Command": Action<"Action.Command">["data"];
  "Action.Copy": Action<"Action.Copy">["data"];
};

export type ResultData<T extends Kind> = ResultDataMap[T];

/** Result<Kind> を特定の型に絞り込む型ガード関数 */
export function isTabResult(result: Result<Kind>): result is Result<"Tab"> {
  return result.type === "Tab";
}

export function isBookmarkResult(
  result: Result<Kind>,
): result is Result<"Bookmark"> {
  return result.type === "Bookmark";
}

export function isHistoryResult(
  result: Result<Kind>,
): result is Result<"History"> {
  return result.type === "History";
}

export function isSessionResult(
  result: Result<Kind>,
): result is Result<"Session"> {
  return result.type === "Session";
}

export function isWindowResult(
  result: Result<Kind>,
): result is Result<"Window"> {
  return result.type === "Window";
}

export function isChromePageResult(
  result: Result<Kind>,
): result is Result<"ChromePage"> {
  return result.type === "ChromePage";
}

/** 入力から先頭に出す行（計算・URL を開く・コマンド・コピー）かどうか */
export function isActionResult(
  result: Result<Kind>,
): result is Result<ActionKind> {
  return result.type.startsWith("Action.");
}

export function isCalculationResult(
  result: Result<Kind>,
): result is Result<"Action.Calculation"> {
  return result.type === "Action.Calculation";
}

export function isCommandResult(
  result: Result<Kind>,
): result is Result<"Action.Command"> {
  return result.type === "Action.Command";
}

export function isCopyResult(
  result: Result<Kind>,
): result is Result<"Action.Copy"> {
  return result.type === "Action.Copy";
}

export function isOpenUrlResult(
  result: Result<Kind>,
): result is Result<"Action.OpenUrl"> {
  return result.type === "Action.OpenUrl";
}

/** UI → background メッセージとして使用する公開型（構造化クローン可能） */
export interface QueryResultsRequest {
  filters: ResultFilters;
}

/** バックグラウンドサービスワーカー内部でのみ使用する型。メッセージ境界を越えない。 */
export interface QueryResultsInternalRequest extends QueryResultsRequest {
  signal?: AbortSignal;
}

/**
 * 問い合わせる範囲。
 * - "local": タブ・ブックマーク・履歴・最近閉じたタブ・Chrome のページ・操作の行（計算・URL を開く・コマンド・コピー）（ネットワークに出ない）
 * - "suggestion": サジェスト（ネットワークに出ることがある）
 * 省くと両方を問い合わせる。
 */
export type ResultScope = "local" | "suggestion";

export interface ResultFilters {
  query?: string;
  count?: number;
  /** 範囲を絞っても全カテゴリを渡す（カテゴリごとの件数は categories の数で割って決まる） */
  categories: Kind[];
  searchEngines?: SearchEngineValue[];
  scope?: ResultScope;
}
