/**
 * useSearch関連のユーティリティ関数
 */

import { parseQueryIntent } from "@/services/action/intent";
import { matchScore } from "@/shared/utils/algorithm";
import type { ResultType } from "./types";

/**
 * クエリタイプのマッチング判定
 * @param query - 入力クエリ
 * @param threshold - 類似度閾値（デフォルト: 0.6）
 * @returns マッチしたタイプまたはnull
 */
export function matchType(query: string, threshold = 0.5): ResultType | null {
  const count = query.length;

  if (count < 1) {
    return null;
  }

  const lowerQuery = query.toLowerCase();
  const match = [
    "All",
    "Tab",
    "History",
    "Bookmark",
    "Google",
    "Closed",
    "Window",
    "Chrome",
  ].find((type) => {
    const lowerType = type.toLowerCase();

    if (lowerType.length < lowerQuery.length) {
      return false;
    }

    if (lowerType === lowerQuery) {
      return true;
    }

    const score = matchScore(lowerQuery, lowerType);

    return score >= threshold;
  });

  return match ? (match as ResultType) : null;
}

/**
 * 入力欄に表示するクエリを作る
 * 打った空白はそのまま残す(ここで trim すると、末尾のスペースが消えて単語の区切りが打てない)
 * @param rawQuery - 入力されたクエリ
 * @param maxLength - 最大文字数
 */
export function toInputQuery(rawQuery: string, maxLength: number): string {
  return rawQuery.length > maxLength ? rawQuery.slice(0, maxLength) : rawQuery;
}

/**
 * 検索に使うクエリを作る
 * @param query - 入力欄のクエリ
 * @param autoTrim - 前後の空白を削るか
 */
export function toSearchQuery(query: string, autoTrim: boolean): string {
  return autoTrim ? query.trim() : query;
}

/**
 * `site:<ドメイン>` で絞っているときのドメインを返す(検索欄に絞り込みを見せるため)
 *
 * background と同じ解釈にするため、登録したキーワードも渡す。キーワード検索
 * (`gh site:github.com foo`)は site: より先に決まるので、絞り込みを見せない
 * @param query - 入力欄のクエリ
 * @param keywords - 登録したキーワード検索のキーワード(#333)
 * @returns 絞っているドメイン(小文字)。絞っていなければ null
 */
export function siteDomainOf(
  query: string,
  keywords: readonly string[] = [],
): string | null {
  const intent = parseQueryIntent(query, { keywords });
  return intent.kind === "site" ? intent.domain : null;
}
