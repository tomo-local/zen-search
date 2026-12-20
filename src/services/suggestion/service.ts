/**
 * Suggestion Service - 検索候補管理サービス
 * 責任: 各検索エンジンの候補取得を担当
 */

import type { SearchEngineValue } from "@/services/storage/types";
import { convertSuggestions } from "./converter";
import {
  buildSearchUrl,
  buildSuggestUrl,
  extractSuggestions,
  extractYahooJapanSuggestions,
  limitResults,
} from "./helper";
import type { SuggestionService } from "./interface";
import { logger } from "./internal";
import type * as Type from "./types";

/**
 * 検索エンジン API からサジェストテキストのみを取得する。
 * 失敗した場合は空配列を返す（raw query のフォールバックは含まない）。
 */
const fetchApiSuggestions = async (
  query: string,
  engine: SearchEngineValue,
  signal?: AbortSignal,
): Promise<string[]> => {
  const endpoint = buildSuggestUrl(query, engine);
  if (!endpoint) return [];

  try {
    const fetchSignal = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(3000)])
      : AbortSignal.timeout(3000);

    const response = await fetch(endpoint, { signal: fetchSignal });

    if (!response.ok) return [];

    const data = JSON.parse(await response.text());

    if (engine === "yahoo_japan") {
      return extractYahooJapanSuggestions(data);
    }

    // Google (client=firefox) および Bing・DDG 等はすべて
    // ["query", ["s1", "s2", ...]] の plain JSON 形式
    return extractSuggestions(data);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError")
    ) {
      return [];
    }
    logger.error("Error fetching suggestions:", error, {
      query,
      engine,
      endpoint,
    });
    return [];
  }
};

/**
 * クエリをそのまま「直接検索」するサジェストアイテムを生成する。
 * URL はそのエンジンの検索 URL。
 */
const buildDirectSearch = (
  query: string,
  engine: SearchEngineValue,
): Type.Suggestion => {
  const url = buildSearchUrl(query, engine);

  return {
    // 候補と同じ文字列でも id が重ならないよう、直接検索は別の接頭辞にする
    id: `direct-${engine}-${query}`,
    type: "Suggestion",
    title: query,
    url,
    data: convertSuggestions(query, query, engine).data,
  };
};

/**
 * 単一エンジン向けクエリ: 直接検索 + API サジェスト
 */
const querySuggestions = async ({
  query,
  option,
  searchEngine = "google",
  signal,
}: Type.QuerySuggestionsRequest): Promise<Type.Suggestion[]> => {
  if (!query?.trim()) return [];

  const texts = await fetchApiSuggestions(query, searchEngine, signal);

  // 同じ候補が二度返っても、id（エンジン + 文字列）が重ならないように一つにする
  const uniqueTexts = [...new Set(texts)];
  const result = [
    buildDirectSearch(query, searchEngine),
    ...uniqueTexts.map((title) =>
      convertSuggestions(title, query, searchEngine),
    ),
  ];
  return limitResults(option?.count)(result) as Type.Suggestion[];
};

/**
 * 直接検索アイテムだけを各エンジン分生成する。ネットワークには一切アクセスしない。
 * サジェスト取得をオフにしたときも、Enter で検索エンジンに渡す行として使う。
 */
const directSearchSuggestions = ({
  query,
  option,
  searchEngines,
}: Type.DirectSearchRequest): Type.Suggestion[] => {
  if (!query?.trim()) return [];

  return limitResults(option?.count)(
    searchEngines.map((e) => buildDirectSearch(query, e)),
  );
};

/**
 * 複数エンジン向けクエリ:
 * - 直接検索アイテムを各エンジン分生成（URL が異なるため重複排除しない）
 * - API サジェストはエンジン横断でタイトル重複排除して結合
 */
const multiEngineQuerySuggestions = async ({
  query,
  option,
  searchEngines,
  signal,
}: Type.MultiEngineQuerySuggestionsRequest): Promise<Type.Suggestion[]> => {
  if (!query?.trim()) return [];

  const directSearchItems = directSearchSuggestions({ query, searchEngines });

  const apiResultsPerEngine = await Promise.all(
    searchEngines.map((e) => fetchApiSuggestions(query, e, signal)),
  );

  const seenTitles = new Set<string>([query]); // 直接検索と同タイトルは除外
  const apiSuggestions: Type.Suggestion[] = [];
  for (const [i, texts] of apiResultsPerEngine.entries()) {
    const engine = searchEngines[i];
    for (const title of texts) {
      if (!seenTitles.has(title)) {
        seenTitles.add(title);
        apiSuggestions.push(convertSuggestions(title, query, engine));
      }
    }
  }

  return limitResults(option?.count)([
    ...directSearchItems,
    ...apiSuggestions,
  ]) as Type.Suggestion[];
};

// サービスオブジェクトのエクスポート
const createSuggestionService = (): SuggestionService => ({
  query: querySuggestions,
  multiEngineQuery: multiEngineQuerySuggestions,
  directSearch: directSearchSuggestions,
});

export const suggestionService = createSuggestionService();

// デフォルトエクスポート
export default suggestionService;
