/**
 * Result Service - Result管理サービス
 */

import type { ActionService } from "@/services/action/interface";
import type { BookmarkService } from "@/services/bookmark/interface";
import type { HistoryService } from "@/services/history/interface";
import type { SessionService } from "@/services/session/interface";
import type { StorageService } from "@/services/storage/interface";
import type { SuggestionService } from "@/services/suggestion/interface";
import type { TabService } from "@/services/tab/interface";
import type { UsageService } from "@/services/usage/interface";
import resultServiceDependencies from "./container";
import * as Helper from "./helper";
import type { ResultService } from "./interface";
import { logger } from "./internal";
import type * as Type from "./types";

/**
 * 履歴を検索する期間の開始時刻(エポックミリ秒)。0 で全期間を対象にする。
 * chrome.history.search は startTime を省くと過去24時間だけを検索するため、必ず渡す。
 */
export const HISTORY_SEARCH_START_TIME = 0;

export type ResultServiceDependencies = {
  tabService: Pick<TabService, "query">;
  bookmarkService: Pick<BookmarkService, "query" | "getRecent">;
  historyService: Pick<HistoryService, "query">;
  sessionService: Pick<SessionService, "query">;
  suggestionService: Pick<
    SuggestionService,
    "multiEngineQuery" | "directSearch"
  >;
  actionService: Pick<ActionService, "parseIntent" | "calculate" | "openUrl">;
  storageService: Pick<
    StorageService,
    "getSearchEngines" | "getSuggestionsEnabled"
  >;
  usageService: Pick<UsageService, "getEntries">;
  /** 今の時刻（エポックミリ秒）。テストで差し替える */
  now?: () => number;
};

/**
 * 入力の解釈（actionService.parseIntent）から、先頭に出す操作の行を作る
 *
 * 新しい種類の行は、ここの switch に case を足す（判定の順番は action/intent.ts）。
 * まだ担当の PR が入っていない種類は何も出さず、ふつうの検索だけになる（今までと同じ）。
 */
const buildIntentRows = (
  deps: ResultServiceDependencies,
  filters: Type.ResultFilters,
): Type.Result<Type.Kind>[] => {
  const query = filters.query ?? "";
  const intent = deps.actionService.parseIntent(query);
  const rows: Type.Result<Type.Kind>[] = [];

  const pushOpenUrl = () => {
    if (!filters.categories.includes("Action.OpenUrl")) return;
    // スキームなしの URL なら、開く行を先頭に出す（検索の行はサジェスト側にそのまま残る）
    const action = deps.actionService.openUrl({ query });
    if (action) rows.push(action);
  };

  switch (intent.kind) {
    case "calculation":
      if (filters.categories.includes("Action.Calculation")) {
        // 計算に失敗しても検索全体は落とさず、計算結果だけを出さない
        try {
          rows.push(
            deps.actionService.calculate({ expression: intent.expression }),
          );
        } catch (error) {
          logger.warn("Calculation skipped", {
            query,
            error: String(error),
          });
        }
      }
      // 数式の形でも URL のことがある（"192.168.1.1/24"）。今まで通り URL も確かめる
      pushOpenUrl();
      break;
    case "url":
      pushOpenUrl();
      break;
    // 以下は担当の PR で行を足す。それまではふつうの検索だけ
    case "command": // #330
    case "keyword": // #333
    case "site": // #335
    case "utility": // #341
    case "color": // #341
    case "timeZone": // #340
    case "text":
      break;
    default: {
      const _exhaustive: never = intent;
      return _exhaustive;
    }
  }
  return rows;
};

/** サービスのエクスポート */
export const createResultService = (
  deps: ResultServiceDependencies,
): ResultService => ({
  query: async (
    request: Type.QueryResultsInternalRequest,
  ): Promise<Type.Result<Type.Kind>[]> => {
    const { filters, signal } = request;
    // 範囲を省いたときは両方を問い合わせる
    const includeLocal = filters.scope !== "suggestion";
    const includeSuggestion = filters.scope !== "local";

    const headResults: Type.Result<Type.Kind>[] = [];
    const queryPromises = [];

    // 範囲を絞っても categories は全部渡ってくるので、カテゴリごとの件数は変わらない
    const count = Helper.calSingleCount(
      filters.count,
      Helper.countSources(filters.categories),
    );

    if (includeLocal && filters.categories.includes("Tab")) {
      queryPromises.push(
        deps.tabService
          .query({
            query: filters?.query,
            option: { count, currentWindow: false },
          })
          .then((result) => ({ service: "Tab", data: result }) as const),
      );
    }

    if (includeLocal && filters.categories.includes("Bookmark")) {
      queryPromises.push(
        filters.query
          ? deps.bookmarkService
              .query({
                query: filters?.query ?? "",
                option: { count },
              })
              .then(
                (result) => ({ service: "Bookmark", data: result }) as const,
              )
          : deps.bookmarkService
              .getRecent({
                option: { count },
              })
              .then(
                (result) => ({ service: "Bookmark", data: result }) as const,
              ),
      );
    }

    if (includeLocal && filters.categories.includes("History")) {
      queryPromises.push(
        deps.historyService
          .query({
            query: filters?.query ?? "",
            startTime: HISTORY_SEARCH_START_TIME,
            count,
          })
          .then((result) => ({ service: "History", data: result }) as const),
      );
    }

    if (includeLocal && filters.categories.includes("Session")) {
      queryPromises.push(
        deps.sessionService
          .query({ option: { count } })
          .then((result) => ({ service: "Session", data: result }) as const),
      );
    }

    if (includeSuggestion && filters.categories.includes("Suggestion")) {
      const [engines, suggestionsEnabled] = await Promise.all([
        filters.searchEngines?.length
          ? filters.searchEngines
          : deps.storageService.getSearchEngines(),
        // UI から渡された値は信用せず、保存された設定を毎回読む
        // （UI の初期値が既定のオンのまま問い合わせて、入力が外部へ漏れるのを防ぐ）
        deps.storageService.getSuggestionsEnabled(),
      ]);
      const suggestionRequest = {
        query: filters?.query ?? "",
        searchEngines: engines,
        option: { count },
      };
      queryPromises.push(
        (suggestionsEnabled
          ? deps.suggestionService.multiEngineQuery({
              ...suggestionRequest,
              signal,
            })
          : // オフのときはネットワークに出ず、直接検索の行だけを作る
            Promise.resolve(
              deps.suggestionService.directSearch(suggestionRequest),
            )
        ).then((result) => ({ service: "Suggestion", data: result }) as const),
      );
    }

    if (includeLocal && filters?.query) {
      headResults.push(...buildIntentRows(deps, filters));
    }

    // よく選ぶ結果の加点は、検索語があってタブ・ブックマーク・履歴を探すときだけ使う
    const usagePromise =
      includeLocal &&
      filters?.query &&
      filters.categories.some(
        (c) => c === "Tab" || c === "Bookmark" || c === "History",
      )
        ? deps.usageService.getEntries()
        : Promise.resolve([]);

    const [resultArrays, usageEntries] = await Promise.all([
      Promise.allSettled(queryPromises),
      usagePromise,
    ]);

    const results = resultArrays.reduce((acc, curr) => {
      if (curr.status === "rejected") {
        logger.error("Error querying results:", curr.reason);
        return acc;
      }

      acc.push(...curr.value.data);

      return acc;
    }, [] as Type.Result<Type.Kind>[]);

    // 同じページはタブ > ブックマーク > 履歴 の順で一件にまとめる。
    const rankedResults = filters?.query
      ? Helper.rankByScore(
          Helper.dedupeByUrl(Helper.fuseSearch(filters.query, results)),
          Helper.calcFrecencyBonus(usageEntries, (deps.now ?? Date.now)()),
        )
      : Helper.dedupeByUrl(results);

    // headResultsを先頭に配置
    return [...headResults, ...rankedResults];
  },
});

export const resultService = createResultService(resultServiceDependencies);
