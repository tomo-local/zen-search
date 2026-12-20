/**
 * Result Service Helper - Resultサービスのヘルパー関数
 */
import Fuse from "fuse.js";
import { normalizeUrl } from "@/services/core/url";
import type { UsageEntry } from "@/services/usage/types";
import type { Window } from "@/services/window/types";
import {
  isTabResult,
  type Kind,
  type Result,
  type ResultFilters,
} from "./types";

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

/** 件数を割り振るときに、まとめて一つと数える種類（入力から先頭に出す行と、手元の一覧の Chrome のページ） */
const isGroupedSource = (category: Kind): boolean =>
  category.startsWith("Action.") || category === "ChromePage";

/**
 * 件数を割り振るサービスの数を数える。入力から先頭に出す行（Action.*）と Chrome のページは合わせて一つと数える
 * （Action の種類や Chrome のページを足しても、タブ・履歴などの件数が変わらないように）
 * @param categories
 * @returns {number}
 */
export const countSources = (categories: Kind[]): number => {
  const others = categories.filter((c) => !isGroupedSource(c)).length;
  return others + (others === categories.length ? 0 : 1);
};

/**
 * URL のホストが、ドメインそのものかそのサブドメインか（`site:` の絞り込み）
 * @param url - 結果の URL
 * @param domain - 小文字のドメイン（`github.com`）
 * @returns 当てはまれば true。URL として読めなければ false
 */
export const matchesDomain = (url: string, domain: string): boolean => {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return host === domain || host.endsWith(`.${domain}`);
};

/**
 * 結果の新しさ（エポックミリ秒）。タブは最後に使った時刻、ブックマークは足した時刻、
 * 履歴は最後に訪れた時刻、最近閉じたタブは閉じた時刻。分からなければ 0
 */
export const recencyOf = (result: Result<Kind>): number => {
  const data = result.data as {
    lastAccessed?: number;
    dateAdded?: number;
    lastVisitTime?: number;
    lastModified?: number;
  };
  switch (result.type) {
    case "Tab":
      return data.lastAccessed ?? 0;
    case "Bookmark":
      return data.dateAdded ?? 0;
    case "History":
      return data.lastVisitTime ?? 0;
    case "Session":
      // chrome.sessions の lastModified は秒
      return (data.lastModified ?? 0) * 1000;
    default:
      return 0;
  }
};

/** 新しい順に並べる（同じ時刻は元の順） */
export const sortByRecency = (results: Result<Kind>[]): Result<Kind>[] =>
  [...results].sort((a, b) => recencyOf(b) - recencyOf(a));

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

/** 同じページを一つにまとめる種類と、残す優先順（小さいほど優先） */
const DEDUPE_PRIORITY: Partial<Record<Kind, number>> = {
  Tab: 0,
  Bookmark: 1,
  History: 2,
};

/**
 * タブ・ブックマーク・履歴で同じページ（normalizeUrl が同じ）を一件にまとめる
 *
 * - タブ > ブックマーク > 履歴 の順に、優先の高い種類だけを残す
 * - タブは別々のタブなので、同じ URL でも全部残す（切り替え・閉じる先が違う）
 * - ブックマーク同士・履歴同士は最初の一件だけを残す
 * - 残した行は、そのページで最初に出てくる行の位置とスコアに置く。結果がスコア順なら
 *   いちばん近い行の位置になる（タブの題名よりブックマークの題名の方が検索語に近いときも、
 *   そのページとしての近さで並ぶ）。位置ごと置き換えるので、スコア順は崩れない
 * - それ以外の種類（最近閉じたタブ・サジェスト・計算）はまとめずにそのまま残す
 *
 * 渡された結果（検索語で絞り込んだ後）の中でまとめる。検索語に一致しなかったタブは
 * そもそも届かないので、その場合はブックマークや履歴の行が残る。
 * @param results - 検索結果（スコア順、またはクエリが無いときは取得順）
 * @returns まとめた結果
 */
export const dedupeByUrl = (results: Result<Kind>[]): Result<Kind>[] => {
  const winners = new Map<string, { priority: number; rows: Result<Kind>[] }>();
  for (const r of results) {
    const priority = DEDUPE_PRIORITY[r.type];
    if (priority === undefined) continue;
    const key = normalizeUrl(r.url);
    const current = winners.get(key);
    if (!current || priority < current.priority) {
      winners.set(key, { priority, rows: [r] });
    } else if (priority === current.priority && r.type === "Tab") {
      current.rows.push(r);
    }
  }

  const emitted = new Set<string>();
  const deduped: Result<Kind>[] = [];
  for (const r of results) {
    if (DEDUPE_PRIORITY[r.type] === undefined) {
      deduped.push(r);
      continue;
    }
    const key = normalizeUrl(r.url);
    if (emitted.has(key)) continue;
    emitted.add(key);
    for (const w of winners.get(key)?.rows ?? [r]) {
      deduped.push(w.score === r.score ? w : { ...w, score: r.score });
    }
  }
  return deduped;
};

/** 選んだ記録の重みが半分になるまでの時間（ミリ秒）。14日 */
export const FRECENCY_HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * よく選ぶ結果に足す加点の上限（Fuse のスコアから引く）。
 * Fuse の閾値（0.4）より小さくして、一致度の差が大きいときは一致度を優先する
 */
export const FRECENCY_MAX_BONUS = 0.3;

/** 加点が上限の半分になる重みの合計（最近の選択でおよそ何回分か） */
export const FRECENCY_HALF_WEIGHT = 2;

/**
 * 選んだ記録から、URL ごとの加点を求める
 *
 * 一回の選択の重みは新しさで決まり（14日ごとに半分）、URL ごとに足し合わせる。
 * 加点は重みの合計に応じて増え、FRECENCY_MAX_BONUS を超えない。
 * @param entries - 選んだ記録（URL は正規化済み）
 * @param now - 今の時刻（エポックミリ秒）
 * @returns 正規化した URL から加点への対応
 */
export const calcFrecencyBonus = (
  entries: readonly UsageEntry[],
  now: number,
): Map<string, number> => {
  const weights = new Map<string, number>();
  for (const { url, at } of entries) {
    const age = Math.max(0, now - at);
    const weight = 0.5 ** (age / FRECENCY_HALF_LIFE_MS);
    weights.set(url, (weights.get(url) ?? 0) + weight);
  }
  const bonus = new Map<string, number>();
  for (const [url, weight] of weights) {
    bonus.set(
      url,
      (FRECENCY_MAX_BONUS * weight) / (weight + FRECENCY_HALF_WEIGHT),
    );
  }
  return bonus;
};

/**
 * スコアからよく選ぶ結果の加点を引き、スコア順に並べ直す
 *
 * 加点するのはタブ・ブックマーク・履歴だけ。スコアは負になることがある（小さいほど上）。
 * 並べ直しは安定なので、同点は元の順（Fuse の順、タブは最近使った順）のまま。
 * スコアの無い結果は後ろに置く。
 * @param results - スコア付きの検索結果
 * @param bonus - 正規化した URL から加点への対応（calcFrecencyBonus）
 * @returns 並べ直した結果
 */
export const rankByScore = (
  results: Result<Kind>[],
  bonus: ReadonlyMap<string, number> = new Map(),
): Result<Kind>[] => {
  const adjusted = results.map((r) => {
    if (r.score === undefined || DEDUPE_PRIORITY[r.type] === undefined)
      return r;
    const b = bonus.get(normalizeUrl(r.url));
    return b ? { ...r, score: r.score - b } : r;
  });
  const rank = (r: Result<Kind>) => r.score ?? Number.POSITIVE_INFINITY;
  return adjusted.sort((a, b) => {
    const x = rank(a);
    const y = rank(b);
    return x === y ? 0 : x < y ? -1 : 1;
  });
};

/** 何も打っていないときに先頭に出す、最近使ったタブの数 */
export const HOME_RECENT_TAB_COUNT = 5;

/** 何も打っていないときに出す、よく選ぶ結果の数 */
export const HOME_FREQUENT_COUNT = 5;

/** よく選ぶ結果とみなす、選んだ回数の下限 */
export const HOME_FREQUENT_MIN_PICKS = 2;

/**
 * 何も打っていない「すべて」の検索（ホーム）かどうか。
 * 種類で絞った検索（タブ・履歴・閉じたタブ・ウィンドウなど）は categories が一つなので、ホームにしない
 * @param filters - 検索の条件
 */
export const isHomeQuery = (filters: ResultFilters): boolean =>
  !filters.query &&
  filters.categories.includes("Tab") &&
  filters.categories.length > 1;

/**
 * 選んだ記録から、よく選ぶページの URL を、よく選ぶ順（最近の選択ほど重い）に返す
 * @param entries - 選んだ記録
 * @param now - 今の時刻（エポックミリ秒）
 * @param minPicks - これより少なく選んだページは出さない
 * @returns 正規化した URL（よく選ぶ順）
 */
export const rankFrequentUrls = (
  entries: readonly UsageEntry[],
  now: number,
  minPicks: number = HOME_FREQUENT_MIN_PICKS,
): string[] => {
  const picks = new Map<string, number>();
  for (const { url } of entries) picks.set(url, (picks.get(url) ?? 0) + 1);
  const bonus = calcFrecencyBonus(entries, now);
  return [...bonus.entries()]
    .filter(([url]) => (picks.get(url) ?? 0) >= minPicks)
    .sort((a, b) => b[1] - a[1])
    .map(([url]) => url);
};

/**
 * ウィンドウが2つ以上あるとき、タブの行にどのウィンドウかの番号を付ける
 * @param results - 検索結果
 * @param windows - 開いているウィンドウ
 * @returns 番号を付けた結果（ウィンドウが一つ以下ならそのまま）
 */
export const withWindowNumbers = (
  results: Result<Kind>[],
  windows: readonly Window[],
): Result<Kind>[] => {
  if (windows.length < 2) return results;
  const numbers = new Map(windows.map((w) => [w.data.id, w.data.number]));
  return results.map((r) => {
    if (!isTabResult(r)) return r;
    const windowNumber = numbers.get(r.data.windowId);
    return windowNumber === undefined
      ? r
      : { ...r, data: { ...r.data, windowNumber } };
  });
};

/**
 * 何も打っていないときの並び（ホーム）を作る
 *
 * 1. 最近使ったタブ（今のタブは除く）を HOME_RECENT_TAB_COUNT 件
 * 2. よく選ぶ結果（frequent。呼び出し側で解決した行）
 * 3. 残り（今までと同じ、タブ・ブックマーク・履歴の順）
 *
 * 同じ行は二度出さない。今のタブはどこにも出さない。
 * @param results - 重複をまとめた結果（タブは最近使った順）
 * @param frequent - よく選ぶ結果の行（よく選ぶ順）
 * @param currentTabId - 今のタブの ID
 */
export const buildHomeResults = (
  results: Result<Kind>[],
  frequent: Result<Kind>[],
  currentTabId: number | undefined,
): Result<Kind>[] => {
  const isCurrent = (r: Result<Kind>) =>
    isTabResult(r) && currentTabId !== undefined && r.data.id === currentTabId;
  const current = results.find(isCurrent);
  // よく選ぶページが今のページなら、履歴やブックマークの行としても出さない
  const currentUrl = current ? normalizeUrl(current.url) : undefined;
  const visible = results.filter((r) => !isCurrent(r));
  const recent = visible.filter(isTabResult).slice(0, HOME_RECENT_TAB_COUNT);
  const shown = new Set(recent.map((r) => r.id));
  const picked = frequent.filter((r) => {
    if (shown.size >= recent.length + HOME_FREQUENT_COUNT) return false;
    if (isCurrent(r) || shown.has(r.id)) return false;
    if (!isTabResult(r) && normalizeUrl(r.url) === currentUrl) return false;
    shown.add(r.id);
    return true;
  });
  return [...recent, ...picked, ...visible.filter((r) => !shown.has(r.id))];
};
