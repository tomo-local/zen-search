/**
 * Suggestion Converter - APIレスポンスをSuggestion型に変換
 */

import { getFaviconUrl } from "@/services/core/favicon";
import type { SearchEngineValue } from "@/services/storage/types";
import { buildSearchUrl, isUrl } from "./helper";
import type { Suggestion } from "./types";

type SearchKind = Suggestion["data"]["type"];

const ENGINE_TO_KIND: Record<SearchEngineValue, SearchKind> = {
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  brave: "Brave",
  ecosia: "Ecosia",
  yahoo_japan: "Yahoo Japan",
  perplexity: "Perplexity",
};

export function convertSuggestions(
  suggestion: string,
  originalQuery: string,
  engine: SearchEngineValue = "google",
): Suggestion {
  const url = buildSearchUrl(suggestion, engine);
  return {
    // エンジンと候補の文字列から決める（検索し直しても同じ行は同じ id）
    id: `suggestion-${engine}-${suggestion}`,
    type: "Suggestion",
    title: suggestion,
    url,
    data: {
      type: ENGINE_TO_KIND[engine],
      suggestion,
      title: suggestion,
      url,
      query: originalQuery,
      // URL をそのまま開く行は、エンジンではなくそのページのアイコンにする
      favIconUrl: isUrl(suggestion) ? getFaviconUrl(url) : undefined,
    },
  };
}
