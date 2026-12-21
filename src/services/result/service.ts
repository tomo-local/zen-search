/**
 * Result Service - Result管理サービス
 */

import { fillUrlTemplate } from "@/services/action/converter";
import type { ActionService } from "@/services/action/interface";
import type { QueryIntent, QueryIntentKind } from "@/services/action/types";
import type { BookmarkService } from "@/services/bookmark/interface";
import type { ChromePageService } from "@/services/chromePage/interface";
import type { CommandService } from "@/services/command/interface";
import { normalizeUrl } from "@/services/core/url";
import type { HistoryService } from "@/services/history/interface";
import type { SessionService } from "@/services/session/interface";
import type { StorageService } from "@/services/storage/interface";
import type { SearchKeywordValue } from "@/services/storage/types";
import type { SuggestionService } from "@/services/suggestion/interface";
import type { TabService } from "@/services/tab/interface";
import type { UsageService } from "@/services/usage/interface";
import type { WindowService } from "@/services/window/interface";
import type { Window } from "@/services/window/types";
import { i18n } from "@/shared/lib/i18n";
import resultServiceDependencies from "./container";
import * as Helper from "./helper";
import { withHighlights } from "./highlight";
import type { ResultService } from "./interface";
import { logger } from "./internal";
import type * as Type from "./types";
import { isChromePageResult } from "./types";

/**
 * 履歴を検索する期間の開始時刻(エポックミリ秒)。0 で全期間を対象にする。
 * chrome.history.search は startTime を省くと過去24時間だけを検索するため、必ず渡す。
 */
export const HISTORY_SEARCH_START_TIME = 0;

/**
 * `site:` で絞るときに履歴から読む件数の上限。ドメインで絞った後に件数をそろえるので、
 * 表示する件数より多めに読む
 */
export const SITE_HISTORY_MAX_RESULTS = 1000;

/**
 * ほかのソースと一緒に検索するときに出す Chrome のページの行の上限
 * （`settings` で設定の下のページばかりが並ばないように）。「Chrome」で絞ったときは上限なし
 */
export const CHROME_PAGE_MAX_ROWS = 5;

/** `site:` でドメインに絞る種類（サジェストは `site:` を含めた文字のまま検索する） */
const SITE_FILTERED_KINDS: readonly Type.Kind[] = [
  "Tab",
  "Bookmark",
  "History",
  "Session",
];

export type ResultServiceDependencies = {
  tabService: Pick<TabService, "query">;
  bookmarkService: Pick<BookmarkService, "query" | "getRecent">;
  chromePageService: Pick<ChromePageService, "query">;
  historyService: Pick<HistoryService, "query">;
  sessionService: Pick<SessionService, "query">;
  suggestionService: Pick<
    SuggestionService,
    "multiEngineQuery" | "directSearch"
  >;
  actionService: Pick<
    ActionService,
    | "parseIntent"
    | "calculate"
    | "openUrl"
    | "command"
    | "openLink"
    | "conversionRows"
  >;
  commandService: Pick<CommandService, "search">;
  storageService: Pick<
    StorageService,
    "getSearchEngines" | "getSuggestionsEnabled" | "getSearchKeywords"
  >;
  usageService: Pick<UsageService, "getEntries">;
  windowService: Pick<WindowService, "query">;
  /** 今の時刻（エポックミリ秒）。テストで差し替える */
  now?: () => number;
};

/** 入力の解釈の種類ごとに、先頭に出す操作の行を作る関数 */
type IntentRowBuilder<K extends QueryIntentKind> = (args: {
  deps: ResultServiceDependencies;
  filters: Type.ResultFilters;
  /** 検索欄の文字（UI で前後の空白を除いたもの） */
  query: string;
  intent: Extract<QueryIntent, { kind: K }>;
  /** 登録したキーワード検索（#333）。検索語が無いときは空 */
  keywords: readonly SearchKeywordValue[];
}) => Type.Result<Type.Kind>[];

const none = (): Type.Result<Type.Kind>[] => [];

/**
 * 変換（#340 時差・日付、#341 開発者向け）の結果をコピーの行にする。
 * 値を作れないとき（`unix philosophy` など）は何も足さない。どちらでもふつうの検索はそのまま出る
 */
const conversionRows = ({
  deps,
  filters,
  intent,
}: Parameters<
  IntentRowBuilder<"utility" | "color" | "timeZone" | "date">
>[0]): Type.Result<Type.Kind>[] =>
  filters.categories.includes("Action.Copy")
    ? deps.actionService.conversionRows(intent)
    : [];

/** スキームなしの URL なら、開く行を作る（検索の行はサジェスト側にそのまま残る） */
const openUrlRows = ({
  deps,
  filters,
  query,
}: Parameters<
  IntentRowBuilder<QueryIntentKind>
>[0]): Type.Result<Type.Kind>[] => {
  if (!filters.categories.includes("Action.OpenUrl")) return [];
  const action = deps.actionService.openUrl({ query });
  return action ? [action] : [];
};

/**
 * 入力の解釈（actionService.parseIntent）の種類ごとに、先頭に出す操作の行を作る
 *
 * 種類ごとに一つの項目にしてあるので、機能を足す PR は自分の項目だけを書き換える
 * （判定の順番は action/intent.ts）。まだ担当の PR が入っていない種類は何も出さず、
 * ふつうの検索だけになる（今までと同じ）。
 */
const INTENT_ROWS: { [K in QueryIntentKind]: IntentRowBuilder<K> } = {
  // コマンドモードはほかのソースを出さないので、query の最初で commandRows に分ける（#330）
  command: none,
  // #333 キーワード検索の行を先頭に出す（ほかの結果は後ろの語で探して続ける #356）
  keyword: ({ deps, filters, intent, keywords }) => {
    if (!filters.categories.includes("Action.OpenUrl")) return [];
    const entry = keywords.find(
      (k) => k.keyword.toLowerCase() === intent.keyword.toLowerCase(),
    );
    if (!entry) return [];
    return [
      deps.actionService.openLink({
        input: intent.query,
        url: fillUrlTemplate(entry.url, intent.query),
        label: i18n.t("actions.searchKeyword", [entry.name, intent.query]),
      }),
    ];
  },
  // site: は先頭の行を足さず、query の中でタブ・ブックマーク・履歴をドメインに絞る
  site: none,
  utility: conversionRows, // #341
  color: conversionRows, // #341
  timeZone: conversionRows, // #340
  date: conversionRows, // #340
  calculation: (args) => {
    const { deps, filters, query } = args;
    const rows: Type.Result<Type.Kind>[] = [];
    if (filters.categories.includes("Action.Calculation")) {
      // 計算に失敗しても検索全体は落とさず、計算結果だけを出さない
      try {
        // 今までと同じ id・題名にするため、入力をそのまま式として渡す
        rows.push(deps.actionService.calculate({ expression: query }));
      } catch (error) {
        logger.warn("Calculation skipped", { query, error: String(error) });
      }
    }
    // 数式の形でも URL のことがある（"192.168.1.1/24"）。今まで通り URL も確かめる
    return [...rows, ...openUrlRows(args)];
  },
  url: openUrlRows,
  text: none,
};

const buildIntentRows = <K extends QueryIntentKind>(
  deps: ResultServiceDependencies,
  filters: Type.ResultFilters,
  intent: Extract<QueryIntent, { kind: K }>,
  keywords: readonly SearchKeywordValue[],
): Type.Result<Type.Kind>[] =>
  (INTENT_ROWS[intent.kind] as IntentRowBuilder<K>)({
    deps,
    filters,
    query: filters.query ?? "",
    intent,
    keywords,
  });

/**
 * コマンドモード（`>`）の行。`>` の後ろの文字で絞ったコマンドだけを出す（#330）
 */
const commandRows = async (
  deps: ResultServiceDependencies,
  filters: Type.ResultFilters,
  intent: Extract<QueryIntent, { kind: "command" }>,
): Promise<Type.Result<Type.Kind>[]> => {
  if (!filters.categories.includes("Action.Command")) return [];
  const rows = await deps.commandService.search({ query: intent.query });
  return rows.map(({ id, label }) =>
    deps.actionService.command({ commandId: id, label }),
  );
};

/** よく選ぶページを行にするときに調べる URL の数（最近使ったタブと重なる分を見込んで多めに） */
const HOME_FREQUENT_LOOKUP_COUNT = Helper.HOME_FREQUENT_COUNT * 2;

/**
 * よく選ぶページ（正規化した URL）を、表示する行にする
 *
 * 選んだ記録には URL しかないので、取得済みの結果（タブ > ブックマーク > 履歴）から同じページの行を探す。
 * 無ければ履歴から探し、履歴からも消えていたら出さない（消した履歴を戻さない）。
 * @param deps - 依存
 * @param urls - よく選ぶ順の URL
 * @param results - 重複をまとめた結果
 */
const resolveFrequentRows = async (
  deps: ResultServiceDependencies,
  urls: string[],
  results: Type.Result<Type.Kind>[],
): Promise<Type.Result<Type.Kind>[]> => {
  const byUrl = new Map<string, Type.Result<Type.Kind>>();
  for (const r of results) {
    const key = normalizeUrl(r.url);
    if (!byUrl.has(key)) byUrl.set(key, r);
  }
  const rows = await Promise.all(
    urls.slice(0, HOME_FREQUENT_LOOKUP_COUNT).map(async (url) => {
      const found = byUrl.get(url);
      if (found) return found;
      try {
        const history = await deps.historyService.query({
          query: url,
          startTime: HISTORY_SEARCH_START_TIME,
          count: 10,
        });
        return history.find((h) => normalizeUrl(h.url) === url) ?? null;
      } catch (error) {
        logger.warn("Frequent page lookup failed", { error: String(error) });
        return null;
      }
    }),
  );
  return rows.filter((r): r is Type.Result<Type.Kind> => r !== null);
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

    // 入力の解釈は、どの範囲でも最初に一度だけ決める。
    // ソースの問い合わせを変える機能（#330 のコマンドモードはほかのソースを出さない、
    // #335 の site: は検索語を書き換えて絞る）は、ここで intent を見て分ける。
    // 登録したキーワード検索（#333）は検索語があるときだけ読む
    const keywords = filters.query
      ? await deps.storageService.getSearchKeywords()
      : [];
    const intent: QueryIntent = filters.query
      ? deps.actionService.parseIntent(filters.query, {
          keywords: keywords.map((k) => k.keyword),
        })
      : { kind: "text", query: "" };

    // コマンドモードはコマンドの行だけを出す。タブ・ブックマーク・履歴・サジェストは問い合わせない
    // （サジェストの範囲は空を返すので、入力が外へ出ることもない）
    if (intent.kind === "command") {
      return includeLocal ? commandRows(deps, filters, intent) : [];
    }

    // 何も打っていない「すべて」（ホーム）では、最近使ったタブとよく選ぶ結果を先に出す。
    // サジェストは問い合わせない
    const home = Helper.isHomeQuery(filters);

    const headResults: Type.Result<Type.Kind>[] = [];
    const queryPromises = [];

    // 範囲を絞っても categories は全部渡ってくるので、カテゴリごとの件数は変わらない
    const count = Helper.calSingleCount(
      filters.count,
      Helper.countSources(filters.categories),
    );

    // site:<ドメイン> のときは、タブ・ブックマーク・履歴・最近閉じたタブを多めに読んでドメインで絞り、
    // 残りの語（無ければ空）で検索する。サジェストには site: を含めた文字のまま渡す
    const site = intent.kind === "site" ? intent : null;
    // キーワード検索（`gh react`）のときは、ほかのソース（ローカルもサジェストも）を
    // キーワードの後ろの語で探す（#356）。キーワードそのものでは当てない
    const textQuery =
      intent.kind === "keyword" ? intent.query : (filters.query ?? "");
    const searchQuery = site ? site.query : textQuery;
    // ドメインで絞ってから、ソースごとの件数にそろえる
    const narrow = <T extends Type.Result<Type.Kind>>(rows: T[]): T[] =>
      site
        ? rows
            .filter((r) => Helper.matchesDomain(r.url, site.domain))
            .slice(0, count)
        : rows;
    // ブックマーク・履歴の検索語。site: のときはドメインと残りの語（URL と題名に当たる）
    const siteText = site
      ? [site.domain, site.query].filter(Boolean).join(" ")
      : "";

    if (includeLocal && filters.categories.includes("Tab")) {
      queryPromises.push(
        deps.tabService
          .query({
            query: site ? site.query || undefined : textQuery || undefined,
            option: { count: site ? undefined : count, currentWindow: false },
          })
          .then(
            (result) => ({ service: "Tab", data: narrow(result) }) as const,
          ),
      );
    }

    // ウィンドウの一覧は、タブの行の番号・ホームの今のタブ・ウィンドウの検索に使う
    const windowsPromise: Promise<Window[]> =
      includeLocal &&
      (filters.categories.includes("Tab") ||
        filters.categories.includes("Window"))
        ? deps.windowService.query({}).catch((error) => {
            logger.error("Error querying windows:", error);
            return [];
          })
        : Promise.resolve([]);

    if (includeLocal && filters.categories.includes("Window")) {
      queryPromises.push(
        windowsPromise.then(
          (windows) =>
            ({ service: "Window", data: windows.slice(0, count) }) as const,
        ),
      );
    }

    if (includeLocal && filters.categories.includes("Bookmark")) {
      queryPromises.push(
        site
          ? deps.bookmarkService
              .query({ query: siteText, option: {} })
              .then(
                (result) =>
                  ({ service: "Bookmark", data: narrow(result) }) as const,
              )
          : textQuery
            ? deps.bookmarkService
                .query({
                  query: textQuery,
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
            query: site ? siteText : textQuery,
            startTime: HISTORY_SEARCH_START_TIME,
            count: site ? SITE_HISTORY_MAX_RESULTS : count,
          })
          .then(
            (result) => ({ service: "History", data: narrow(result) }) as const,
          ),
      );
    }

    if (includeLocal && filters.categories.includes("Session")) {
      queryPromises.push(
        deps.sessionService
          .query({ option: { count: site ? undefined : count } })
          .then(
            (result) => ({ service: "Session", data: narrow(result) }) as const,
          ),
      );
    }

    // Chrome のページは検索語があるときに出す。検索語が無いときは「Chrome」で絞ったときだけ全部を出す。
    // site: のときは出さない（ドメインが無い）。コマンドモードは上で先に返している
    const onlyChromePages = filters.categories.every((c) => c === "ChromePage");
    if (
      includeLocal &&
      filters.categories.includes("ChromePage") &&
      (textQuery || onlyChromePages) &&
      intent.kind !== "site"
    ) {
      queryPromises.push(
        deps.chromePageService
          .query({
            query: textQuery,
            option: {
              count: onlyChromePages
                ? count
                : Math.min(count, CHROME_PAGE_MAX_ROWS),
            },
          })
          .then((result) => ({ service: "ChromePage", data: result }) as const),
      );
    }

    // site: はサジェストに入力のまま渡す（site: 演算子として検索に効く）。
    // キーワード検索は後ろの語で問い合わせ、後ろの語が無ければ問い合わせない
    const suggestionQuery = site ? (filters.query ?? "") : textQuery;
    if (
      includeSuggestion &&
      !home &&
      filters.categories.includes("Suggestion") &&
      (intent.kind !== "keyword" || suggestionQuery)
    ) {
      const [engines, suggestionsEnabled] = await Promise.all([
        filters.searchEngines?.length
          ? filters.searchEngines
          : deps.storageService.getSearchEngines(),
        // UI から渡された値は信用せず、保存された設定を毎回読む
        // （UI の初期値が既定のオンのまま問い合わせて、入力が外部へ漏れるのを防ぐ）
        deps.storageService.getSuggestionsEnabled(),
      ]);
      const suggestionRequest = {
        query: suggestionQuery,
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
      headResults.push(...buildIntentRows(deps, filters, intent, keywords));
    }

    // よく選ぶ結果の加点は、検索語があってタブ・ブックマーク・履歴を探すときだけ使う
    // ホームでは、よく選ぶ結果を出すのに使う
    const usagePromise =
      includeLocal &&
      (searchQuery || home) &&
      filters.categories.some(
        (c) => c === "Tab" || c === "Bookmark" || c === "History",
      )
        ? deps.usageService.getEntries()
        : Promise.resolve([]);

    const [resultArrays, usageEntries, windows] = await Promise.all([
      Promise.allSettled(queryPromises),
      usagePromise,
      windowsPromise,
    ]);

    const results = resultArrays.reduce((acc, curr) => {
      if (curr.status === "rejected") {
        logger.error("Error querying results:", curr.reason);
        return acc;
      }

      acc.push(...curr.value.data);

      return acc;
    }, [] as Type.Result<Type.Kind>[]);

    // Chrome のページは別名（日本語も）で当てたスコアを持っているので、Fuse に通さずに混ぜる
    const chromePages = results.filter(isChromePageResult);
    // ウィンドウが2つ以上あるときは、タブの行にどのウィンドウかを付ける
    const numbered = Helper.withWindowNumbers(
      results.filter((r) => !isChromePageResult(r)),
      windows,
    );
    const now = (deps.now ?? Date.now)();

    // 同じページはタブ > ブックマーク > 履歴 の順で一件にまとめる。
    // site: だけで残りの語が無いときは、そのドメインの結果を新しい順に出す
    const rankedResults = searchQuery
      ? Helper.rankByScore(
          Helper.dedupeByUrl([
            ...Helper.fuseSearch(searchQuery, numbered),
            ...chromePages,
          ]),
          Helper.calcFrecencyBonus(usageEntries, now),
        )
      : Helper.dedupeByUrl(
          site
            ? [
                ...Helper.sortByRecency(
                  numbered.filter((r) => SITE_FILTERED_KINDS.includes(r.type)),
                ),
                ...numbered.filter(
                  (r) => !SITE_FILTERED_KINDS.includes(r.type),
                ),
              ]
            : [...numbered, ...chromePages],
        );

    if (home && includeLocal) {
      const frequent = await resolveFrequentRows(
        deps,
        Helper.rankFrequentUrls(usageEntries, now),
        rankedResults,
      );
      return [
        ...headResults,
        ...Helper.buildHomeResults(
          rankedResults,
          frequent,
          windows.find((w) => w.data.current)?.data.activeTabId,
        ),
      ];
    }

    // headResultsを先頭に配置。一致した部分を太字にする範囲は最後に付ける（#336）。
    // site: は残りの語、キーワード検索はキーワードの後ろの語で探す（site: やキーワードそのものは太字にしない）
    const highlightQuery =
      intent.kind === "site" || intent.kind === "keyword"
        ? intent.query
        : (filters.query ?? "");
    return withHighlights([...headResults, ...rankedResults], highlightQuery);
  },
});

export const resultService = createResultService(resultServiceDependencies);
