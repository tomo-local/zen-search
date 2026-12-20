/**
 * useSearch関連の定数
 */

import type { Kind } from "@/services/result";
import type { QueryState, ResultType } from "./types";

/** デフォルトのカテゴリ */
export const defaultCategories: Kind[] = [
  "Tab",
  "History",
  "Bookmark",
  "Suggestion",
  // Chrome のページ（chrome://…）は検索語があるときだけ出る
  "ChromePage",
  "Action.Calculation",
  "Action.OpenUrl",
  "Action.Command",
  "Action.Copy",
];

/** 初期状態 */
export const initialState: QueryState = {
  type: "All",
  categories: [...defaultCategories],
  suggestion: null,
  query: "",
  init: false,
};

/** タイプごとのカテゴリマッピング */
export const categoriesMap: { [key in ResultType]: Kind[] } = {
  All: defaultCategories,
  Tab: ["Tab"],
  History: ["History"],
  Bookmark: ["Bookmark"],
  Google: ["Suggestion"],
  // 最近閉じたタブ・ウィンドウは履歴と重なるので、絞り込んだときだけ出す
  Closed: ["Session"],
  // 開いているウィンドウの一覧。`window` と打って Tab で切り替える
  Window: ["Window"],
  // Chrome のページ（chrome://settings など）。検索語が無ければ一覧の全部を出す
  Chrome: ["ChromePage"],
};
