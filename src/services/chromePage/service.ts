/**
 * ChromePage Service - Chrome の組み込みページ(chrome://…)を手元の一覧から探す
 */

import { CHROME_PAGES } from "./constants";
import { convertChromePage } from "./converter";
import { scorePage } from "./helper";
import type { ChromePageService } from "./interface";
import { logger } from "./internal";
import type * as Type from "./types";

export type ChromePageServiceDependencies = {
  /** 探す一覧 */
  pages?: readonly Type.ChromePageEntry[];
  /** UI の言語(表示する名前を選ぶ) */
  getLanguage?: () => string;
};

const defaultLanguage = (): string => {
  try {
    return chrome.i18n.getUILanguage();
  } catch {
    return "en";
  }
};

export const createChromePageService = ({
  pages = CHROME_PAGES,
  getLanguage = defaultLanguage,
}: ChromePageServiceDependencies = {}): ChromePageService => ({
  query: async ({ query, option }) => {
    const language = getLanguage();
    const limit = (items: Type.ChromePage[]) =>
      option?.count ? items.slice(0, option.count) : items;

    if (!query.trim()) {
      return limit(pages.map((page) => convertChromePage(page, language)));
    }

    const matched = pages
      .map((page) => ({ page, score: scorePage(page, query) }))
      .filter(
        (m): m is { page: Type.ChromePageEntry; score: number } =>
          m.score !== null,
      )
      // 同点は一覧の順(sort は安定)
      .sort((a, b) => a.score - b.score)
      .map(({ page, score }) => convertChromePage(page, language, score));

    logger.info(`Queried chrome pages: ${matched.length} found`, {
      count: matched.length,
    });
    return limit(matched);
  },
});

/** ChromePageサービスのシングルトンインスタンス。 */
export const chromePageService = createChromePageService();
