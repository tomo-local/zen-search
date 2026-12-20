/**
 * ChromePage Service Types - Chrome の組み込みページ(chrome://…)の型定義
 */

/** 手元に持つ Chrome のページの一覧の一件 */
export interface ChromePageEntry {
  /** ページの id(結果の id に使う) */
  id: string;
  /** 開く URL(chrome://…) */
  url: string;
  /** 表示する名前(UI の言語で選ぶ) */
  name: { en: string; ja: string };
  /** 名前のほかに検索で当てる語(英語・日本語) */
  aliases: readonly string[];
}

/** Chrome のページの結果の行 */
export interface ChromePage {
  id: string;
  type: "ChromePage";
  title: string;
  url: string;
  data: {
    pageId: string;
    url: string;
    title: string;
  };
  /** 検索語との近さ(0 が完全一致)。検索語があるときだけ付く */
  score?: number;
}

export interface QueryChromePagesRequest {
  /** 検索語。空なら一覧の全部を一覧の順に返す */
  query: string;
  option?: QueryOption;
}

export interface QueryOption {
  count?: number;
}
