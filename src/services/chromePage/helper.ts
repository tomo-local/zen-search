/**
 * ChromePage Service Helper - 検索語と Chrome のページの照らし合わせ
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

import type { ChromePageEntry } from "./types";

/** 照らし合わせる検索語の最小の長さ(1 文字では多くのページに当たりすぎる) */
export const MIN_QUERY_LENGTH = 2;

/** 一致の度合いごとのスコア(小さいほど近い。結果のサービスの Fuse の閾値 0.4 より小さくする) */
export const SCORE = {
  /** 名前・別名・URL と同じ */
  exact: 0,
  /** 名前・別名・URL の頭と一致(短いほど 0.1 に近い) */
  prefix: 0.1,
  /** 名前・別名の途中の語の頭と一致(`shortcuts` → `Extension keyboard shortcuts`) */
  wordPrefix: 0.25,
  /** 検索語のどの語も、どこかの語の頭と一致する。日本語は途中に含まれる */
  partial: 0.3,
} as const;

/** 小文字にし、全角英数を半角に、カタカナをひらがなにし、空白を一つにまとめる */
export const normalizeText = (text: string): string =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/\s+/g, " ")
    .trim();

/**
 * 検索語から、Chrome のページを指すための前置き(`chrome://`・最初の語の `chrome`)を除く
 * (`chrome settings`・`chrome://settings` でも当たるように)
 */
export const stripChromePrefix = (query: string): string => {
  const withoutScheme = query.replace(/^chrome:\/\//, "");
  if (withoutScheme !== query) return withoutScheme;
  const match = /^chrome\s+(.+)$/.exec(query);
  return match?.[1] ?? query;
};

/** ページの照らし合わせる語(名前・別名・URL の chrome:// より後ろ)。正規化済み */
export const termsOf = (page: ChromePageEntry): string[] =>
  [
    page.name.en,
    page.name.ja,
    ...page.aliases,
    page.url.replace(/^chrome:\/\//, ""),
  ].map(normalizeText);

const wordsOf = (term: string): string[] => term.split(/[\s/\-()]+/);

const isAscii = (text: string): boolean => /^[\x20-\x7e]*$/.test(text);

/** 一つの語と検索語のスコア。当たらなければ null */
const scoreTerm = (term: string, query: string): number | null => {
  if (term === query) return SCORE.exact;
  if (term.startsWith(query)) {
    return SCORE.prefix + 0.1 * (1 - query.length / term.length);
  }
  if (wordsOf(term).some((w) => w.startsWith(query))) return SCORE.wordPrefix;
  return null;
};

/** 検索語の語ごとに、ページのどこかの語の頭と一致するか(日本語は途中に含まれるか) */
const matchesEveryWord = (terms: string[], query: string): boolean => {
  const pageWords = terms.flatMap(wordsOf);
  return query
    .split(" ")
    .every((q) =>
      isAscii(q)
        ? pageWords.some((w) => w.startsWith(q))
        : terms.some((t) => t.includes(q)),
    );
};

/**
 * 検索語と Chrome のページのスコアを求める
 * @param page - ページ
 * @param rawQuery - 検索欄の文字
 * @returns スコア(0 が完全一致、小さいほど近い)。当たらなければ null
 */
export const scorePage = (
  page: ChromePageEntry,
  rawQuery: string,
): number | null => {
  const query = stripChromePrefix(normalizeText(rawQuery));
  if ([...query].length < MIN_QUERY_LENGTH) return null;
  const terms = termsOf(page);
  const scores = terms
    .map((t) => scoreTerm(t, query))
    .filter((s): s is number => s !== null);
  if (scores.length > 0) return Math.min(...scores);
  return matchesEveryWord(terms, query) ? SCORE.partial : null;
};

/** UI の言語が日本語なら日本語の名前を使う */
export const isJapanese = (language: string): boolean =>
  language.toLowerCase().startsWith("ja");
