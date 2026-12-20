/**
 * キーワード検索の設定（#333）の入力を確かめる
 */

import { UTILITY_NAMES } from "@/services/action/intent";
import {
  isValidSearchKeywordUrl,
  SEARCH_KEYWORD_LIMITS,
  type SearchKeywordValue,
} from "@/services/storage";

/** 入力欄の値（前後の空白はまだ除いていない） */
export interface SearchKeywordDraft {
  keyword: string;
  name: string;
  url: string;
}

/** 入力が正しくないときの理由（`keywords.errors.*` の翻訳キー） */
export type SearchKeywordError =
  | "keywordRequired"
  | "keywordHasSpace"
  | "keywordReserved"
  | "keywordTaken"
  | "nameRequired"
  | "urlInvalid"
  | "tooMany";

/** 入力欄の前後の空白を除く */
export const normalizeDraft = (
  draft: SearchKeywordDraft,
): SearchKeywordValue => ({
  keyword: draft.keyword.trim(),
  name: draft.name.trim(),
  url: draft.url.trim(),
});

/**
 * 入力を確かめる
 *
 * - キーワードは空白を含まず、`>` で始まらない（コマンドモードと取り違えない）
 * - 予約した語（`uuid`・`url` など。開発者向けの変換で使う）は選べない
 * - ほかのキーワードと重ならない（大文字小文字は区別しない）
 * - URL は http(s) で `%s` を含む
 * @param draft - 入力欄の値
 * @param keywords - 今の一覧
 * @param editingIndex - 書き換えている行の位置。足すときは null
 * @returns 正しくない理由。正しければ null
 */
export function validateDraft(
  draft: SearchKeywordDraft,
  keywords: readonly SearchKeywordValue[],
  editingIndex: number | null,
): SearchKeywordError | null {
  const { keyword, name, url } = normalizeDraft(draft);
  if (editingIndex === null && keywords.length >= SEARCH_KEYWORD_LIMITS.count) {
    return "tooMany";
  }
  if (!keyword || /^[>＞]/.test(keyword)) return "keywordRequired";
  if (/\s/.test(keyword)) return "keywordHasSpace";
  if (keyword.length > SEARCH_KEYWORD_LIMITS.keyword) return "keywordRequired";
  const lower = keyword.toLowerCase();
  if ((UTILITY_NAMES as readonly string[]).includes(lower)) {
    return "keywordReserved";
  }
  if (
    keywords.some(
      (k, i) => i !== editingIndex && k.keyword.toLowerCase() === lower,
    )
  ) {
    return "keywordTaken";
  }
  if (!name || name.length > SEARCH_KEYWORD_LIMITS.name) return "nameRequired";
  if (!isValidSearchKeywordUrl(url)) return "urlInvalid";
  return null;
}

/**
 * 入力を一覧に入れる（足す・書き換える）
 * @param keywords - 今の一覧
 * @param draft - 入力欄の値（validateDraft で確かめたもの）
 * @param editingIndex - 書き換える行の位置。足すときは null（末尾に足す）
 * @returns 新しい一覧
 */
export function applyDraft(
  keywords: readonly SearchKeywordValue[],
  draft: SearchKeywordDraft,
  editingIndex: number | null,
): SearchKeywordValue[] {
  const value = normalizeDraft(draft);
  if (editingIndex === null) return [...keywords, value];
  return keywords.map((k, i) => (i === editingIndex ? value : k));
}

/**
 * 一覧から一件を消す
 */
export function removeAt(
  keywords: readonly SearchKeywordValue[],
  index: number,
): SearchKeywordValue[] {
  return keywords.filter((_, i) => i !== index);
}
