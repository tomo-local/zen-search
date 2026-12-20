/**
 * Suggestion Service Types - 検索候補関連の型定義
 */

import type { SearchEngineValue } from "@/services/storage/types";

type SearchKind =
  | "Google"
  | "Bing"
  | "DuckDuckGo"
  | "Brave"
  | "Ecosia"
  | "Yahoo Japan"
  | "Perplexity";

export interface Suggestion {
  id: string;
  type: "Suggestion";
  title: string;
  url: string;
  data: {
    type: SearchKind;
    suggestion: string;
    title: string;
    url: string;
    query: string;
    /** 入力が URL のときだけ、そのページのアイコン。無ければエンジンのアイコンを出す */
    favIconUrl?: string;
  };
}

export interface QuerySuggestionsRequest {
  query: string;
  option?: QueryOption;
  searchEngine?: SearchEngineValue;
  signal?: AbortSignal;
}

export interface MultiEngineQuerySuggestionsRequest {
  query: string;
  option?: QueryOption;
  searchEngines: SearchEngineValue[];
  signal?: AbortSignal;
}

export interface DirectSearchRequest {
  query: string;
  option?: QueryOption;
  searchEngines: SearchEngineValue[];
}

export interface QueryOption {
  count?: number;
}

export interface CreateSuggestionOptions {
  match?: boolean;
}
