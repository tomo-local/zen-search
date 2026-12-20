/**
 * Result Service Helper - Resultサービスのヘルパー関数
 */
import Fuse from "fuse.js";
import type { Kind, Result } from "./types";

/**
 * 指定された表示件数とサービス数から、各サービスが返すべき件数を計算する
 * @param count
 * @param serviceCount
 * @returns {number}
 */
export const calSingleCount = (
  count: number = 50,
  serviceCount: number,
): number => {
  return Math.floor(count / serviceCount);
};

/**
 * 件数を割り振るサービスの数を数える。入力から先頭に出す行（Action.*）は合わせて一つと数える
 * （Action の種類を増やしても、タブ・履歴などの件数が変わらないように）
 * @param categories
 * @returns {number}
 */
export const countSources = (categories: Kind[]): number => {
  const others = categories.filter((c) => !c.startsWith("Action.")).length;
  return others + (others === categories.length ? 0 : 1);
};

/** カタカナをひらがなに変換（ひらがな・カタカナ混在クエリの検索精度向上） */
const normalizeKana = (str: string): string =>
  str.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );

/**
 * Fuse.js で絞り込み、近い順に並べる。各結果に Fuse のスコアを付けて返す。
 *
 * スコアは結果ごとに決まり（集合の他の要素に依らない）、同点は渡した順に並ぶ。
 * そのため範囲ごとに検索した結果も、スコア順（同点はローカルが先）に混ぜれば
 * まとめて検索したときと同じ順になる。
 */
export const fuseSearch = (
  query: string,
  result: Result<Kind>[],
): Result<Kind>[] => {
  const fuse = new Fuse(result, {
    keys: ["title", "url"],
    threshold: 0.4,
    ignoreLocation: true,
    includeScore: true,
    getFn: (obj, path) => {
      const val = Fuse.config.getFn(obj, path);
      if (typeof val === "string") return normalizeKana(val);
      if (Array.isArray(val))
        return val.map((v) => (typeof v === "string" ? normalizeKana(v) : v));
      return val;
    },
  });

  return fuse
    .search(normalizeKana(query))
    .map((res) => ({ ...res.item, score: res.score }));
};
