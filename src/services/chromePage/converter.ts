/**
 * ChromePage Service Converter - 一覧の一件を結果の行に変える
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

import { isJapanese } from "./helper";
import type { ChromePage, ChromePageEntry } from "./types";

/**
 * 一覧の一件を結果の行に変える
 * @param page - 一覧の一件
 * @param language - UI の言語(`ja` なら日本語の名前)
 * @param score - 検索語との近さ(検索語があるときだけ)
 */
export const convertChromePage = (
  page: ChromePageEntry,
  language: string,
  score?: number,
): ChromePage => {
  const title = isJapanese(language) ? page.name.ja : page.name.en;
  return {
    id: `chrome-page-${page.id}`,
    type: "ChromePage",
    title,
    url: page.url,
    data: { pageId: page.id, url: page.url, title },
    ...(score === undefined ? {} : { score }),
  };
};
