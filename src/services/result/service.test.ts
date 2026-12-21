import { afterEach, describe, expect, it, vi } from "vitest";
import type { Action, QueryIntent } from "@/services/action/types";
import type { Bookmark } from "@/services/bookmark/types";
import type { ChromePage } from "@/services/chromePage/types";
import type { History } from "@/services/history/types";
import type { Session } from "@/services/session/types";
import type { Suggestion } from "@/services/suggestion/types";
import type { Tab } from "@/services/tab/types";
import type { Window } from "@/services/window/types";
import type { ResultServiceDependencies } from "./service";
import {
  CHROME_PAGE_MAX_ROWS,
  createResultService,
  SITE_HISTORY_MAX_RESULTS,
} from "./service";

// 行の説明は background で翻訳する。テストではキーと差し込む値をそのまま見せる
vi.mock("@/shared/lib/i18n", () => ({
  i18n: {
    t: (key: string, subs?: string[]) =>
      subs ? `${key}(${subs.join(",")})` : key,
  },
}));

const NOW = 1_700_000_000_000;

const TEXT_INTENT: QueryIntent = { kind: "text", query: "" };
const calculationIntent = (expression: string): QueryIntent => ({
  kind: "calculation",
  expression,
});
const urlIntent = (input: string, url: string): QueryIntent => ({
  kind: "url",
  input,
  url,
});

const makeDeps = (
  overrides: Partial<ResultServiceDependencies> = {},
): ResultServiceDependencies => ({
  tabService: { query: vi.fn().mockResolvedValue([]) },
  bookmarkService: {
    query: vi.fn().mockResolvedValue([]),
    getRecent: vi.fn().mockResolvedValue([]),
  },
  chromePageService: { query: vi.fn().mockResolvedValue([]) },
  historyService: { query: vi.fn().mockResolvedValue([]) },
  sessionService: { query: vi.fn().mockResolvedValue([]) },
  suggestionService: {
    multiEngineQuery: vi.fn().mockResolvedValue([]),
    directSearch: vi.fn().mockReturnValue([]),
  },
  actionService: {
    parseIntent: vi.fn().mockReturnValue(TEXT_INTENT),
    openUrl: vi.fn().mockReturnValue(null),
    command: vi.fn(),
    openLink: vi.fn(),
    conversionRows: vi.fn().mockReturnValue([]),
    calculate: vi.fn(),
  },
  storageService: {
    getSearchEngines: vi.fn().mockResolvedValue(["google"]),
    getSuggestionsEnabled: vi.fn().mockResolvedValue(true),
    getSearchKeywords: vi.fn().mockResolvedValue([]),
  },
  usageService: { getEntries: vi.fn().mockResolvedValue([]) },
  commandService: { search: vi.fn().mockResolvedValue([]) },
  windowService: { query: vi.fn().mockResolvedValue([]) },
  now: () => NOW,
  ...overrides,
});

const makeTab = (title: string): Tab => ({
  id: crypto.randomUUID(),
  type: "Tab",
  title,
  url: "https://example.com/",
  data: { id: 1, lastAccessed: 0 } as Tab["data"],
});

const makeCalculationAction = (
  expression: string,
  result: number,
): Action<"Action.Calculation"> => ({
  id: crypto.randomUUID(),
  type: "Action.Calculation",
  title: `${expression} = ${result}`,
  url: "https://www.google.com/search?q=1%2B2",
  data: { expression, result, url: "https://www.google.com/search?q=1%2B2" },
});

const makeOpenUrlAction = (url: string): Action<"Action.OpenUrl"> => ({
  id: `open-url-${url}`,
  type: "Action.OpenUrl",
  title: url,
  url,
  data: { input: url.replace(/^https?:\/\//, ""), url },
});

describe("createResultService", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls tabService.query when Tab category is requested", async () => {
    const mockTabService = { query: vi.fn().mockResolvedValue([]) };
    const service = createResultService(
      makeDeps({ tabService: mockTabService }),
    );

    await service.query({
      filters: { query: "test", count: 10, categories: ["Tab"] },
    });

    expect(mockTabService.query).toHaveBeenCalledOnce();
  });

  it("calls bookmarkService.query when Bookmark category is requested with a query", async () => {
    const mockBookmarkService = {
      query: vi.fn().mockResolvedValue([]),
      getRecent: vi.fn().mockResolvedValue([]),
    };
    const service = createResultService(
      makeDeps({ bookmarkService: mockBookmarkService }),
    );

    await service.query({
      filters: { query: "test", count: 10, categories: ["Bookmark"] },
    });

    expect(mockBookmarkService.query).toHaveBeenCalledOnce();
    expect(mockBookmarkService.getRecent).not.toHaveBeenCalled();
  });

  it("calls bookmarkService.getRecent when Bookmark category is requested without a query", async () => {
    const mockBookmarkService = {
      query: vi.fn().mockResolvedValue([]),
      getRecent: vi.fn().mockResolvedValue([]),
    };
    const service = createResultService(
      makeDeps({ bookmarkService: mockBookmarkService }),
    );

    await service.query({ filters: { count: 10, categories: ["Bookmark"] } });

    expect(mockBookmarkService.getRecent).toHaveBeenCalledOnce();
    expect(mockBookmarkService.query).not.toHaveBeenCalled();
  });

  it("calls historyService.query when History category is requested", async () => {
    const mockHistoryService = { query: vi.fn().mockResolvedValue([]) };
    const service = createResultService(
      makeDeps({ historyService: mockHistoryService }),
    );

    await service.query({
      filters: { query: "test", count: 10, categories: ["History"] },
    });

    expect(mockHistoryService.query).toHaveBeenCalledOnce();
  });

  it("searches history over all time by passing startTime 0", async () => {
    // startTime を省くと chrome.history.search は過去24時間しか見ないので、明示されていることを確かめる
    const mockHistoryService = { query: vi.fn().mockResolvedValue([]) };
    const service = createResultService(
      makeDeps({ historyService: mockHistoryService }),
    );

    await service.query({
      filters: { query: "test", count: 10, categories: ["History"] },
    });

    expect(mockHistoryService.query).toHaveBeenCalledWith(
      expect.objectContaining({ query: "test", startTime: 0 }),
    );
  });

  it("searches history over all time when the query is empty", async () => {
    const mockHistoryService = { query: vi.fn().mockResolvedValue([]) };
    const service = createResultService(
      makeDeps({ historyService: mockHistoryService }),
    );

    await service.query({ filters: { count: 10, categories: ["History"] } });

    expect(mockHistoryService.query).toHaveBeenCalledWith(
      expect.objectContaining({ query: "", startTime: 0 }),
    );
  });

  it("calls sessionService.query when Session category is requested", async () => {
    const mockSessionService = { query: vi.fn().mockResolvedValue([]) };
    const service = createResultService(
      makeDeps({ sessionService: mockSessionService }),
    );

    await service.query({
      filters: { query: "test", count: 10, categories: ["Session"] },
    });

    expect(mockSessionService.query).toHaveBeenCalledWith({
      option: { count: 10 },
    });
  });

  it("filters closed sessions by the query like other sources", async () => {
    const session: Session = {
      id: "session:1",
      type: "Session",
      title: "Closed article",
      url: "https://closed.example/",
      data: {
        sessionId: "1",
        kind: "tab",
        title: "Closed article",
        url: "https://closed.example/",
        lastModified: 0,
        tabCount: 1,
      },
    };
    const other: Session = {
      ...session,
      id: "session:2",
      title: "Unrelated",
      url: "https://other.test/",
      data: { ...session.data, sessionId: "2" },
    };
    const service = createResultService(
      makeDeps({
        sessionService: {
          query: vi.fn().mockResolvedValue([session, other]),
        },
      }),
    );

    const results = await service.query({
      filters: { query: "closed", count: 10, categories: ["Session"] },
    });

    expect(results).toEqual([expect.objectContaining(session)]);
  });

  it("does not call sessionService when Session is not in categories", async () => {
    const mockSessionService = { query: vi.fn().mockResolvedValue([]) };
    const service = createResultService(
      makeDeps({ sessionService: mockSessionService }),
    );

    await service.query({
      filters: {
        query: "test",
        count: 10,
        categories: ["Tab", "History", "Bookmark"],
      },
    });

    expect(mockSessionService.query).not.toHaveBeenCalled();
  });

  it("does not call tabService when Tab is not in categories", async () => {
    const mockTabService = { query: vi.fn().mockResolvedValue([]) };
    const service = createResultService(
      makeDeps({ tabService: mockTabService }),
    );

    await service.query({
      filters: { query: "test", count: 10, categories: ["History"] },
    });

    expect(mockTabService.query).not.toHaveBeenCalled();
  });

  it("prepends Action.Calculation results at head when expression matches", async () => {
    const action = makeCalculationAction("1+2", 3);
    const tab = makeTab("1+2 tab");
    const deps = makeDeps({
      tabService: { query: vi.fn().mockResolvedValue([tab]) },
      actionService: {
        parseIntent: vi.fn().mockReturnValue(calculationIntent("1+2")),
        openLink: vi.fn(),
        openUrl: vi.fn().mockReturnValue(null),
        command: vi.fn(),
        conversionRows: vi.fn().mockReturnValue([]),
        calculate: vi.fn().mockReturnValue(action),
      },
    });
    const service = createResultService(deps);

    const results = await service.query({
      filters: {
        query: "1+2",
        count: 10,
        categories: ["Tab", "Action.Calculation"],
      },
    });

    expect(deps.actionService.calculate).toHaveBeenCalledWith({
      expression: "1+2",
    });
    expect(results[0]).toBe(action);
    expect(results.map((r) => r.id)).toContain(tab.id);
  });

  it("does not call calculate when the query is not an expression", async () => {
    const deps = makeDeps();
    const service = createResultService(deps);

    const results = await service.query({
      filters: {
        query: "iphone 15-16",
        count: 10,
        categories: ["Action.Calculation"],
      },
    });

    expect(deps.actionService.calculate).not.toHaveBeenCalled();
    expect(results).toEqual([]);
  });

  it("returns other results without the calculation when calculate throws", async () => {
    // "iphone 15-16" が計算と判定され、評価に失敗したケース
    const tab = makeTab("iphone 15-16 comparison");
    const deps = makeDeps({
      tabService: { query: vi.fn().mockResolvedValue([tab]) },
      actionService: {
        parseIntent: vi.fn().mockReturnValue(calculationIntent("iphone 15-16")),
        openLink: vi.fn(),
        openUrl: vi.fn().mockReturnValue(null),
        command: vi.fn(),
        conversionRows: vi.fn().mockReturnValue([]),
        calculate: vi.fn().mockImplementation(() => {
          throw new Error("Failed to evaluate expression");
        }),
      },
    });
    const service = createResultService(deps);
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const results = await service.query({
      filters: {
        query: "iphone 15-16",
        count: 10,
        categories: ["Tab", "Action.Calculation"],
      },
    });

    expect(results).toEqual([expect.objectContaining(tab)]);
  });

  describe("query intent", () => {
    it("classifies the query once with the action service", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: { query: "react", count: 10, categories: ["Tab"] },
      });

      expect(deps.actionService.parseIntent).toHaveBeenCalledOnce();
      expect(deps.actionService.parseIntent).toHaveBeenCalledWith("react", {
        keywords: [],
      });
    });

    it.each(["local", "suggestion", undefined] as const)(
      "classifies the query once for the %s scope",
      async (scope) => {
        const deps = makeDeps();
        const service = createResultService(deps);

        await service.query({
          filters: {
            query: "1+2",
            count: 10,
            categories: ["Suggestion", "Action.Calculation"],
            scope,
          },
        });

        expect(deps.actionService.parseIntent).toHaveBeenCalledOnce();
      },
    );

    it("does not classify an empty query", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({ filters: { count: 10, categories: ["Tab"] } });

      expect(deps.actionService.parseIntent).not.toHaveBeenCalled();
    });

    it("falls back to the open-url row when a calculation-shaped URL cannot be evaluated", async () => {
      // "192.168.1.1/24" は数式の形にも URL にも当てはまる。今まで通り URL を開く行を出す
      const action = makeOpenUrlAction("http://192.168.1.1/24");
      const deps = makeDeps({
        actionService: {
          parseIntent: vi
            .fn()
            .mockReturnValue(calculationIntent("192.168.1.1/24")),
          openLink: vi.fn(),
          openUrl: vi.fn().mockReturnValue(action),
          command: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn().mockImplementation(() => {
            throw new Error("Failed to evaluate expression");
          }),
        },
      });
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "192.168.1.1/24",
          count: 10,
          categories: ["Action.Calculation", "Action.OpenUrl"],
        },
      });

      expect(results).toEqual([action]);
    });

    it("does not evaluate a calculation when the category is not requested", async () => {
      const deps = makeDeps({
        actionService: {
          parseIntent: vi.fn().mockReturnValue(calculationIntent("1+2")),
          openLink: vi.fn(),
          openUrl: vi.fn().mockReturnValue(null),
          command: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn(),
        },
      });
      const service = createResultService(deps);

      await service.query({
        filters: { query: "1+2", count: 10, categories: ["Action.OpenUrl"] },
      });

      expect(deps.actionService.calculate).not.toHaveBeenCalled();
      expect(deps.actionService.openUrl).toHaveBeenCalledWith({
        query: "1+2",
      });
    });

    it.each<QueryIntent>([
      { kind: "keyword", keyword: "gh", query: "react" },
      { kind: "text", query: "react" },
    ])(
      "adds no action rows yet and keeps the normal search for a $kind intent",
      async (intent) => {
        const tab = makeTab("react");
        const deps = makeDeps({
          tabService: { query: vi.fn().mockResolvedValue([tab]) },
          actionService: {
            parseIntent: vi.fn().mockReturnValue(intent),
            openLink: vi.fn(),
            openUrl: vi.fn(),
            command: vi.fn(),
            conversionRows: vi.fn().mockReturnValue([]),
            calculate: vi.fn(),
          },
        });
        const service = createResultService(deps);

        const results = await service.query({
          filters: {
            query: "react",
            count: 10,
            categories: [
              "Tab",
              "Action.Calculation",
              "Action.OpenUrl",
              "Action.Command",
              "Action.Copy",
            ],
          },
        });

        expect(deps.actionService.calculate).not.toHaveBeenCalled();
        expect(deps.actionService.openUrl).not.toHaveBeenCalled();
        expect(deps.tabService.query).toHaveBeenCalledWith(
          expect.objectContaining({ query: "react" }),
        );
        expect(results.map((r) => r.id)).toEqual([tab.id]);
      },
    );
  });

  describe("keyword search", () => {
    const GITHUB = {
      keyword: "gh",
      name: "GitHub",
      url: "https://github.com/search?q=%s",
    };
    const keywordIntent = (keyword: string, query: string): QueryIntent => ({
      kind: "keyword",
      keyword,
      query,
    });
    const keywordDeps = (intent: QueryIntent) => {
      const base = makeDeps();
      return makeDeps({
        actionService: {
          ...base.actionService,
          parseIntent: vi.fn().mockReturnValue(intent),
          openLink: vi.fn(({ input, url, label }) => ({
            id: `open-url-${url}`,
            type: "Action.OpenUrl" as const,
            title: label ?? url,
            url,
            data: { input, url, label },
          })),
        },
        storageService: {
          ...base.storageService,
          getSearchKeywords: vi.fn().mockResolvedValue([GITHUB]),
        },
      });
    };

    it("passes the registered keywords to the classifier", async () => {
      const deps = keywordDeps(TEXT_INTENT);
      const service = createResultService(deps);

      await service.query({
        filters: { query: "gh react", count: 10, categories: ["Tab"] },
      });

      expect(deps.actionService.parseIntent).toHaveBeenCalledWith("gh react", {
        keywords: ["gh"],
      });
    });

    it("puts the keyword search row first and keeps the other results", async () => {
      const tab = makeTab("gh react docs");
      const deps = keywordDeps(keywordIntent("gh", "react hooks"));
      deps.tabService.query = vi.fn().mockResolvedValue([tab]);
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "gh react hooks",
          count: 10,
          categories: ["Tab", "Action.OpenUrl"],
        },
      });

      expect(deps.actionService.openLink).toHaveBeenCalledWith({
        input: "react hooks",
        url: "https://github.com/search?q=react%20hooks",
        label: "actions.searchKeyword(GitHub,react hooks)",
      });
      expect(results.map((r) => r.url)).toEqual([
        "https://github.com/search?q=react%20hooks",
        tab.url,
      ]);
      // ほかのソースはキーワードの後ろの語で検索する（#356）
      expect(deps.tabService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "react hooks" }),
      );
    });

    it("searches the local sources with the words after the keyword", async () => {
      const bookmark: Bookmark = {
        id: "bookmark-react",
        type: "Bookmark",
        title: "React docs",
        url: "https://react.dev/",
        data: {} as Bookmark["data"],
      };
      const deps = keywordDeps(keywordIntent("gh", "react"));
      deps.bookmarkService.query = vi.fn().mockResolvedValue([bookmark]);
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "gh react",
          count: 10,
          categories: [
            "Tab",
            "Bookmark",
            "History",
            "ChromePage",
            "Action.OpenUrl",
          ],
          scope: "local",
        },
      });

      expect(deps.tabService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "react" }),
      );
      expect(deps.bookmarkService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "react" }),
      );
      expect(deps.historyService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "react" }),
      );
      expect(deps.chromePageService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "react" }),
      );
      expect(results.map((r) => r.url)).toEqual([
        "https://github.com/search?q=react",
        bookmark.url,
      ]);
    });

    it("queries the suggestions with the words after the keyword", async () => {
      const deps = keywordDeps(keywordIntent("gh", "react hooks"));
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "gh react hooks",
          count: 10,
          categories: ["Suggestion"],
          scope: "suggestion",
        },
      });

      expect(deps.suggestionService.multiEngineQuery).toHaveBeenCalledWith(
        expect.objectContaining({ query: "react hooks" }),
      );
    });

    it("fetches no suggestions when no words follow the keyword", async () => {
      const deps = keywordDeps(keywordIntent("gh", ""));
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "gh",
          count: 10,
          categories: ["Suggestion"],
          scope: "suggestion",
        },
      });

      expect(deps.suggestionService.multiEngineQuery).not.toHaveBeenCalled();
      expect(deps.suggestionService.directSearch).not.toHaveBeenCalled();
    });

    it("keeps searching every source with the whole input for a text intent", async () => {
      const deps = keywordDeps({ kind: "text", query: "gh react" });
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "gh react",
          count: 10,
          categories: ["Tab", "Bookmark", "History", "Suggestion"],
        },
      });

      expect(deps.tabService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "gh react" }),
      );
      expect(deps.bookmarkService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "gh react" }),
      );
      expect(deps.historyService.query).toHaveBeenCalledWith(
        expect.objectContaining({ query: "gh react" }),
      );
      expect(deps.suggestionService.multiEngineQuery).toHaveBeenCalledWith(
        expect.objectContaining({ query: "gh react" }),
      );
    });

    it("matches the keyword without regard to case", async () => {
      const deps = keywordDeps(keywordIntent("GH", "react"));
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "GH react",
          count: 10,
          categories: ["Action.OpenUrl"],
        },
      });

      expect(results.map((r) => r.url)).toEqual([
        "https://github.com/search?q=react",
      ]);
    });

    it("does not add the row when Action.OpenUrl is not requested", async () => {
      const deps = keywordDeps(keywordIntent("gh", "react"));
      const service = createResultService(deps);

      const results = await service.query({
        filters: { query: "gh react", count: 10, categories: ["Tab"] },
      });

      expect(deps.actionService.openLink).not.toHaveBeenCalled();
      expect(results).toEqual([]);
    });

    it("does not add the row in the suggestion scope", async () => {
      const deps = keywordDeps(keywordIntent("gh", "react"));
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "gh react",
          count: 10,
          categories: ["Suggestion", "Action.OpenUrl"],
          scope: "suggestion",
        },
      });

      expect(deps.actionService.openLink).not.toHaveBeenCalled();
    });

    it("does not read the keywords for an empty query", async () => {
      const deps = keywordDeps(TEXT_INTENT);
      const service = createResultService(deps);

      await service.query({ filters: { count: 10, categories: ["Tab"] } });

      expect(deps.storageService.getSearchKeywords).not.toHaveBeenCalled();
    });
  });

  describe("conversion rows (#340, #341)", () => {
    const copyRow = (value: string): Action<"Action.Copy"> => ({
      id: `copy-UUID-${value}`,
      type: "Action.Copy",
      title: `UUID: ${value}`,
      url: "",
      data: { value, label: "UUID" },
    });

    it.each<QueryIntent>([
      { kind: "utility", name: "uuid", argument: "" },
      { kind: "color", value: "#fff" },
      { kind: "timeZone", time: "10:00", from: "JST", to: "PST" },
      { kind: "timeZone", time: "now", from: null, to: "london" },
      {
        kind: "date",
        date: "today",
        operation: { type: "add", amount: 30, unit: "day" },
      },
    ])(
      "prepends the conversion rows and keeps the normal search for a $kind intent",
      async (intent) => {
        const tab = makeTab("uuid");
        const row = copyRow("3f2b8c1e");
        const deps = makeDeps({
          tabService: { query: vi.fn().mockResolvedValue([tab]) },
          actionService: {
            parseIntent: vi.fn().mockReturnValue(intent),
            openUrl: vi.fn(),
            openLink: vi.fn(),
            command: vi.fn(),
            calculate: vi.fn(),
            conversionRows: vi.fn().mockReturnValue([row]),
          },
        });
        const service = createResultService(deps);

        const results = await service.query({
          filters: {
            query: "uuid",
            count: 10,
            categories: ["Tab", "Action.Copy"],
          },
        });

        expect(deps.actionService.conversionRows).toHaveBeenCalledWith(intent);
        expect(deps.tabService.query).toHaveBeenCalledWith(
          expect.objectContaining({ query: "uuid" }),
        );
        expect(results.map((r) => r.id)).toEqual([row.id, tab.id]);
      },
    );

    it("keeps only the normal results when no value can be produced", async () => {
      const tab = makeTab("unix philosophy");
      const deps = makeDeps({
        tabService: { query: vi.fn().mockResolvedValue([tab]) },
        actionService: {
          parseIntent: vi.fn().mockReturnValue({
            kind: "utility",
            name: "unix",
            argument: "philosophy",
          }),
          openUrl: vi.fn(),
          openLink: vi.fn(),
          command: vi.fn(),
          calculate: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "unix philosophy",
          count: 10,
          categories: ["Tab", "Action.Copy"],
        },
      });

      expect(results.map((r) => r.id)).toEqual([tab.id]);
    });

    it("adds no conversion rows when copy rows are not in the categories", async () => {
      const deps = makeDeps({
        actionService: {
          parseIntent: vi
            .fn()
            .mockReturnValue({ kind: "utility", name: "uuid", argument: "" }),
          openUrl: vi.fn(),
          openLink: vi.fn(),
          command: vi.fn(),
          calculate: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([copyRow("x")]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: { query: "uuid", count: 10, categories: ["Tab"] },
      });

      expect(deps.actionService.conversionRows).not.toHaveBeenCalled();
      expect(results).toEqual([]);
    });

    it("adds no conversion rows in the suggestion scope", async () => {
      const deps = makeDeps({
        actionService: {
          parseIntent: vi
            .fn()
            .mockReturnValue({ kind: "utility", name: "uuid", argument: "" }),
          openUrl: vi.fn(),
          openLink: vi.fn(),
          command: vi.fn(),
          calculate: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([copyRow("x")]),
        },
      });
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "uuid",
          count: 10,
          categories: ["Action.Copy"],
          scope: "suggestion",
        },
      });

      expect(deps.actionService.conversionRows).not.toHaveBeenCalled();
    });
  });

  describe("open url action", () => {
    it("prepends the open-url row and keeps the search row from suggestions", async () => {
      const action = makeOpenUrlAction("https://github.com");
      const search = {
        id: "direct-google-github.com",
        type: "Suggestion" as const,
        title: "github.com",
        url: "https://www.google.com/search?q=github.com",
        data: {} as never,
      };
      const deps = makeDeps({
        actionService: {
          parseIntent: vi
            .fn()
            .mockReturnValue(urlIntent("github.com", "https://github.com")),
          openLink: vi.fn(),
          openUrl: vi.fn().mockReturnValue(action),
          command: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn(),
        },
        suggestionService: {
          multiEngineQuery: vi.fn().mockResolvedValue([search]),
          directSearch: vi.fn().mockReturnValue([]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "github.com",
          count: 10,
          categories: ["Suggestion", "Action.Calculation", "Action.OpenUrl"],
        },
      });

      expect(deps.actionService.openUrl).toHaveBeenCalledWith({
        query: "github.com",
      });
      expect(results[0]).toBe(action);
      expect(results.map((r) => r.id)).toContain(search.id);
    });

    it("does not add a row when the query is not a URL", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "node.js",
          count: 10,
          categories: ["Action.OpenUrl"],
        },
      });

      expect(results).toEqual([]);
    });

    it("does not look for a URL when the category is not requested", async () => {
      const deps = makeDeps({
        actionService: {
          parseIntent: vi
            .fn()
            .mockReturnValue(urlIntent("github.com", "https://github.com")),
          openLink: vi.fn(),
          openUrl: vi.fn(),
          command: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn(),
        },
      });
      const service = createResultService(deps);

      await service.query({
        filters: { query: "github.com", count: 10, categories: ["Tab"] },
      });

      expect(deps.actionService.openUrl).not.toHaveBeenCalled();
    });

    it("does not look for a URL without a query", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: { count: 10, categories: ["Action.OpenUrl"] },
      });

      expect(deps.actionService.openUrl).not.toHaveBeenCalled();
    });

    it("only adds the row in the local scope", async () => {
      const deps = makeDeps({
        actionService: {
          parseIntent: vi
            .fn()
            .mockReturnValue(urlIntent("github.com", "https://github.com")),
          openLink: vi.fn(),
          openUrl: vi
            .fn()
            .mockReturnValue(makeOpenUrlAction("https://github.com")),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn(),
          command: vi.fn(),
        },
      });
      const service = createResultService(deps);
      const filters = {
        query: "github.com",
        count: 10,
        categories: ["Suggestion" as const, "Action.OpenUrl" as const],
      };

      const suggestionPart = await service.query({
        filters: { ...filters, scope: "suggestion" },
      });
      expect(suggestionPart.some((r) => r.type === "Action.OpenUrl")).toBe(
        false,
      );

      const localPart = await service.query({
        filters: { ...filters, scope: "local" },
      });
      expect(localPart[0]?.type).toBe("Action.OpenUrl");
    });

    it("counts action categories as one source when dividing the count", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "test",
          count: 20,
          categories: [
            "Tab",
            "Bookmark",
            "History",
            "Suggestion",
            "Action.Calculation",
            "Action.OpenUrl",
          ],
        },
      });

      // 20 件を 4 カテゴリ + Action（1 つと数える）で割って 4 件ずつ
      expect(deps.tabService.query).toHaveBeenCalledWith(
        expect.objectContaining({
          option: expect.objectContaining({ count: 4 }),
        }),
      );
    });
  });

  it("queries all categories in parallel when multiple categories provided", async () => {
    const deps = makeDeps();
    const service = createResultService(deps);

    await service.query({
      filters: {
        query: "test",
        count: 20,
        categories: ["Tab", "Bookmark", "History"],
      },
    });

    expect(deps.tabService.query).toHaveBeenCalledOnce();
    expect(deps.bookmarkService.query).toHaveBeenCalledOnce();
    expect(deps.historyService.query).toHaveBeenCalledOnce();
  });

  describe("online suggestions setting", () => {
    const directItem = {
      id: "direct",
      type: "Suggestion" as const,
      title: "secret",
      url: "https://www.google.com/search?q=secret",
      data: {
        type: "Google" as const,
        suggestion: "secret",
        title: "secret",
        url: "https://www.google.com/search?q=secret",
        query: "secret",
      },
    };

    it("fetches online suggestions when the setting is on (default)", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: { query: "test", count: 10, categories: ["Suggestion"] },
      });

      expect(deps.suggestionService.multiEngineQuery).toHaveBeenCalledOnce();
      expect(deps.suggestionService.directSearch).not.toHaveBeenCalled();
    });

    it("does not call the suggestion fetch when the setting is off", async () => {
      const deps = makeDeps({
        storageService: {
          getSearchEngines: vi.fn().mockResolvedValue(["google"]),
          getSuggestionsEnabled: vi.fn().mockResolvedValue(false),
          getSearchKeywords: vi.fn().mockResolvedValue([]),
        },
      });
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "secret",
          count: 10,
          categories: ["Tab", "History", "Bookmark", "Suggestion"],
        },
      });

      expect(deps.suggestionService.multiEngineQuery).not.toHaveBeenCalled();
    });

    it("still returns the direct search rows for the chosen engines when the setting is off", async () => {
      const directSearch = vi.fn().mockReturnValue([directItem]);
      const deps = makeDeps({
        suggestionService: {
          multiEngineQuery: vi.fn().mockResolvedValue([]),
          directSearch,
        },
        storageService: {
          getSearchEngines: vi.fn().mockResolvedValue(["google"]),
          getSuggestionsEnabled: vi.fn().mockResolvedValue(false),
          getSearchKeywords: vi.fn().mockResolvedValue([]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "secret",
          count: 10,
          categories: ["Suggestion"],
          searchEngines: ["google", "bing"],
        },
      });

      expect(directSearch).toHaveBeenCalledWith(
        expect.objectContaining({
          query: "secret",
          searchEngines: ["google", "bing"],
        }),
      );
      expect(results).toEqual([expect.objectContaining(directItem)]);
    });

    it("reads the setting from storage on every query that includes suggestions", async () => {
      const getSuggestionsEnabled = vi
        .fn()
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);
      const deps = makeDeps({
        storageService: {
          getSearchEngines: vi.fn().mockResolvedValue(["google"]),
          getSuggestionsEnabled,
          getSearchKeywords: vi.fn().mockResolvedValue([]),
        },
      });
      const service = createResultService(deps);
      const filters = {
        query: "test",
        count: 10,
        categories: ["Suggestion" as const],
      };

      await service.query({ filters });
      await service.query({ filters });

      expect(getSuggestionsEnabled).toHaveBeenCalledTimes(2);
      expect(deps.suggestionService.multiEngineQuery).toHaveBeenCalledOnce();
      expect(deps.suggestionService.directSearch).toHaveBeenCalledOnce();
    });

    it("does not read the setting when suggestions are not requested", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: { query: "test", count: 10, categories: ["Tab"] },
      });

      expect(deps.storageService.getSuggestionsEnabled).not.toHaveBeenCalled();
      expect(deps.suggestionService.multiEngineQuery).not.toHaveBeenCalled();
      expect(deps.suggestionService.directSearch).not.toHaveBeenCalled();
    });
  });
  describe("scope", () => {
    const allCategories = [
      "Tab",
      "Bookmark",
      "History",
      "Suggestion",
      "Action.Calculation",
    ] as const;

    it("queries recently closed tabs in the local scope only", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);
      const filters = {
        query: "test",
        count: 10,
        categories: ["Session" as const, "Suggestion" as const],
      };

      await service.query({ filters: { ...filters, scope: "suggestion" } });
      expect(deps.sessionService.query).not.toHaveBeenCalled();

      await service.query({ filters: { ...filters, scope: "local" } });
      expect(deps.sessionService.query).toHaveBeenCalledOnce();
    });

    it("does not touch suggestions or the suggestion setting for the local scope", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "test",
          count: 10,
          categories: [...allCategories],
          scope: "local",
        },
      });

      expect(deps.tabService.query).toHaveBeenCalledOnce();
      expect(deps.bookmarkService.query).toHaveBeenCalledOnce();
      expect(deps.historyService.query).toHaveBeenCalledOnce();
      expect(deps.storageService.getSuggestionsEnabled).not.toHaveBeenCalled();
      expect(deps.suggestionService.multiEngineQuery).not.toHaveBeenCalled();
      expect(deps.suggestionService.directSearch).not.toHaveBeenCalled();
    });

    it("keeps the calculation at the head for the local scope", async () => {
      const action = makeCalculationAction("1+2", 3);
      const deps = makeDeps({
        actionService: {
          parseIntent: vi.fn().mockReturnValue(calculationIntent("1+2")),
          openLink: vi.fn(),
          openUrl: vi.fn().mockReturnValue(null),
          command: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn().mockReturnValue(action),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "1+2",
          count: 10,
          categories: [...allCategories],
          scope: "local",
        },
      });

      expect(results[0]).toBe(action);
    });

    it("only fetches suggestions for the suggestion scope", async () => {
      const deps = makeDeps({
        actionService: {
          parseIntent: vi.fn().mockReturnValue(calculationIntent("1+2")),
          openLink: vi.fn(),
          openUrl: vi.fn().mockReturnValue(null),
          command: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn(),
        },
      });
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "1+2",
          count: 10,
          categories: [...allCategories],
          scope: "suggestion",
        },
      });

      expect(deps.suggestionService.multiEngineQuery).toHaveBeenCalledOnce();
      expect(deps.tabService.query).not.toHaveBeenCalled();
      expect(deps.bookmarkService.query).not.toHaveBeenCalled();
      expect(deps.historyService.query).not.toHaveBeenCalled();
      expect(deps.actionService.calculate).not.toHaveBeenCalled();
    });

    it("keeps the per-source count the same as an unscoped query", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);
      const filters = {
        query: "test",
        count: 20,
        categories: [...allCategories],
      };

      await service.query({ filters: { ...filters, scope: "local" } });
      await service.query({ filters: { ...filters, scope: "suggestion" } });

      // 20 件を 5 カテゴリで割って 4 件ずつ
      expect(deps.tabService.query).toHaveBeenCalledWith(
        expect.objectContaining({
          option: expect.objectContaining({ count: 4 }),
        }),
      );
      expect(deps.historyService.query).toHaveBeenCalledWith(
        expect.objectContaining({ count: 4 }),
      );
      expect(deps.suggestionService.multiEngineQuery).toHaveBeenCalledWith(
        expect.objectContaining({ option: { count: 4 } }),
      );
    });

    it("attaches the fuzzy match score to each result when a query is given", async () => {
      const deps = makeDeps({
        tabService: {
          query: vi.fn().mockResolvedValue([makeTab("test page")]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: { query: "test", count: 10, categories: ["Tab"] },
      });

      expect(results[0]?.score).toEqual(expect.any(Number));
    });
  });

  describe("merging duplicate pages", () => {
    const tabAt = (url: string, title = "Docs page"): Tab => ({
      id: `tab-${url}`,
      type: "Tab",
      title,
      url,
      data: { id: 1, windowId: 1, lastAccessed: 0 } as Tab["data"],
    });
    const bookmarkAt = (url: string, title = "Docs page"): Bookmark => ({
      id: `bookmark-${url}`,
      type: "Bookmark",
      title,
      url,
      data: { id: url, title, url } as Bookmark["data"],
    });
    const historyAt = (url: string, title = "Docs page"): History => ({
      id: `history-${url}`,
      type: "History",
      title,
      url,
      data: { id: url, title, url } as History["data"],
    });
    const local = (deps: {
      tabs?: Tab[];
      bookmarks?: Bookmark[];
      history?: History[];
    }) =>
      makeDeps({
        tabService: { query: vi.fn().mockResolvedValue(deps.tabs ?? []) },
        bookmarkService: {
          query: vi.fn().mockResolvedValue(deps.bookmarks ?? []),
          getRecent: vi.fn().mockResolvedValue(deps.bookmarks ?? []),
        },
        historyService: {
          query: vi.fn().mockResolvedValue(deps.history ?? []),
        },
      });
    const categories = ["Tab", "Bookmark", "History"] as const;

    it("keeps only the tab when a tab, a bookmark and a history entry share a URL", async () => {
      const service = createResultService(
        local({
          tabs: [tabAt("https://docs.test/guide")],
          bookmarks: [bookmarkAt("https://docs.test/guide/")],
          history: [historyAt("https://docs.test/guide#intro")],
        }),
      );

      const results = await service.query({
        filters: { query: "docs", count: 30, categories: [...categories] },
      });

      expect(results.map((r) => r.type)).toEqual(["Tab"]);
    });

    it("keeps the bookmark over the history entry when no tab is open", async () => {
      const service = createResultService(
        local({
          bookmarks: [bookmarkAt("https://docs.test/guide")],
          history: [historyAt("https://docs.test/guide")],
        }),
      );

      const results = await service.query({
        filters: { query: "docs", count: 30, categories: [...categories] },
      });

      expect(results.map((r) => r.type)).toEqual(["Bookmark"]);
    });

    it("treats URLs with different query strings as different pages", async () => {
      const service = createResultService(
        local({
          tabs: [tabAt("https://docs.test/item?id=1")],
          history: [historyAt("https://docs.test/item?id=2")],
        }),
      );

      const results = await service.query({
        filters: { query: "docs", count: 30, categories: [...categories] },
      });

      expect(results.map((r) => r.type)).toEqual(["Tab", "History"]);
    });

    it("shows the tab at the position of a closer matching bookmark", async () => {
      const service = createResultService(
        local({
          tabs: [tabAt("https://docs.test/guide", "Guide for handbooks")],
          bookmarks: [bookmarkAt("https://docs.test/guide", "handbook")],
          history: [historyAt("https://other.test/", "Handbook archive")],
        }),
      );

      const results = await service.query({
        filters: { query: "handbook", count: 30, categories: [...categories] },
      });

      expect(results.map((r) => r.type)).toEqual(["Tab", "History"]);
      expect(results[0]?.title).toBe("Guide for handbooks");
    });

    it("also merges duplicates when the query is empty", async () => {
      const service = createResultService(
        local({
          tabs: [tabAt("https://docs.test/")],
          bookmarks: [bookmarkAt("https://docs.test")],
          history: [historyAt("https://other.test/")],
        }),
      );

      const results = await service.query({
        filters: { count: 30, categories: [...categories] },
      });

      expect(results.map((r) => r.type)).toEqual(["Tab", "History"]);
    });

    it("does not merge suggestions or recently closed tabs with local pages", async () => {
      const url = "https://docs.test/guide";
      const session: Session = {
        id: "session:1",
        type: "Session",
        title: "Docs page",
        url,
        data: {
          sessionId: "1",
          kind: "tab",
          title: "Docs page",
          url,
          lastModified: 0,
          tabCount: 1,
        },
      };
      const suggestion = {
        id: "suggestion-google-docs",
        type: "Suggestion",
        title: "Docs page",
        url,
        data: {},
      } as unknown as Suggestion;
      const deps = makeDeps({
        tabService: { query: vi.fn().mockResolvedValue([tabAt(url)]) },
        sessionService: { query: vi.fn().mockResolvedValue([session]) },
        suggestionService: {
          multiEngineQuery: vi.fn().mockResolvedValue([suggestion]),
          directSearch: vi.fn().mockReturnValue([]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "docs",
          count: 30,
          categories: ["Tab", "Session", "Suggestion"],
        },
      });

      expect(results.map((r) => r.type).sort()).toEqual([
        "Session",
        "Suggestion",
        "Tab",
      ]);
    });
  });

  describe("ranking by usage", () => {
    const historyAt = (url: string, title: string): History => ({
      id: `history-${url}`,
      type: "History",
      title,
      url,
      data: { id: url, title, url } as History["data"],
    });
    const pages = [
      historyAt("https://a.test/", "Project notes"),
      historyAt("https://b.test/", "Project notes"),
    ];

    it("moves a page the user selects often above an equally matching page", async () => {
      const deps = makeDeps({
        historyService: { query: vi.fn().mockResolvedValue(pages) },
        usageService: {
          getEntries: vi.fn().mockResolvedValue([
            { url: "https://b.test", at: NOW - 1000 },
            { url: "https://b.test", at: NOW - 2000 },
          ]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: { query: "project", count: 30, categories: ["History"] },
      });

      expect(results.map((r) => r.url)).toEqual([
        "https://b.test/",
        "https://a.test/",
      ]);
    });

    it("keeps the Fuse order when nothing has been selected", async () => {
      const deps = makeDeps({
        historyService: { query: vi.fn().mockResolvedValue(pages) },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: { query: "project", count: 30, categories: ["History"] },
      });

      expect(results.map((r) => r.url)).toEqual([
        "https://a.test/",
        "https://b.test/",
      ]);
    });

    it("lowers the score by the usage bonus so the UI merge keeps the same order", async () => {
      const deps = makeDeps({
        historyService: { query: vi.fn().mockResolvedValue(pages) },
        usageService: {
          getEntries: vi
            .fn()
            .mockResolvedValue([{ url: "https://b.test", at: NOW }]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "project",
          count: 30,
          categories: ["History"],
          scope: "local",
        },
      });

      const [first, second] = results;
      expect(first?.url).toBe("https://b.test/");
      expect(first?.score).toBeLessThan(second?.score ?? 0);
    });

    it("does not read the usage records for the suggestion scope or an empty query", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "project",
          count: 30,
          categories: ["History", "Suggestion"],
          scope: "suggestion",
        },
      });
      await service.query({ filters: { count: 30, categories: ["History"] } });

      expect(deps.usageService.getEntries).not.toHaveBeenCalled();
    });
  });

  describe("command mode", () => {
    const commandIntent = (query: string): QueryIntent => ({
      kind: "command",
      query,
    });
    const filters = {
      query: "> dup",
      count: 10,
      categories: [
        "Tab",
        "Bookmark",
        "History",
        "Session",
        "Suggestion",
        "Action.Command",
      ] as const,
    };
    const makeCommandDeps = () => {
      const deps = makeDeps({
        commandService: {
          search: vi
            .fn()
            .mockResolvedValue([
              { id: "close-duplicate-tabs", label: "Close duplicate tabs (2)" },
            ]),
        },
      });
      vi.mocked(deps.actionService.parseIntent).mockReturnValue(
        commandIntent("dup"),
      );
      vi.mocked(deps.actionService.command).mockImplementation(
        ({ commandId, label }) => ({
          id: `command-${commandId}`,
          type: "Action.Command",
          title: label,
          url: "",
          data: { commandId, label },
        }),
      );
      return deps;
    };

    it("returns only the command rows matching the text after >", async () => {
      const deps = makeCommandDeps();
      const service = createResultService(deps);

      const results = await service.query({
        filters: { ...filters, categories: [...filters.categories] },
      });

      expect(deps.commandService.search).toHaveBeenCalledWith({
        query: "dup",
      });
      expect(results.map((r) => r.title)).toEqual(["Close duplicate tabs (2)"]);
    });

    it("does not read the windows or the selection history", async () => {
      const deps = makeCommandDeps();
      const service = createResultService(deps);

      await service.query({
        filters: { ...filters, categories: [...filters.categories, "Window"] },
      });

      expect(deps.windowService.query).not.toHaveBeenCalled();
      expect(deps.usageService.getEntries).not.toHaveBeenCalled();
    });

    it("does not query tabs, bookmarks, history, sessions or suggestions", async () => {
      const deps = makeCommandDeps();
      const service = createResultService(deps);

      await service.query({
        filters: { ...filters, categories: [...filters.categories] },
      });
      await service.query({
        filters: {
          ...filters,
          categories: [...filters.categories],
          scope: "suggestion",
        },
      });

      expect(deps.tabService.query).not.toHaveBeenCalled();
      expect(deps.bookmarkService.query).not.toHaveBeenCalled();
      expect(deps.historyService.query).not.toHaveBeenCalled();
      expect(deps.sessionService.query).not.toHaveBeenCalled();
      expect(deps.suggestionService.multiEngineQuery).not.toHaveBeenCalled();
      expect(deps.suggestionService.directSearch).not.toHaveBeenCalled();
      expect(deps.usageService.getEntries).not.toHaveBeenCalled();
    });

    it("returns nothing in the suggestion scope", async () => {
      const deps = makeCommandDeps();
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          ...filters,
          categories: [...filters.categories],
          scope: "suggestion",
        },
      });

      expect(results).toEqual([]);
      expect(deps.commandService.search).not.toHaveBeenCalled();
    });

    it("returns nothing when command rows are not requested", async () => {
      const deps = makeCommandDeps();
      const service = createResultService(deps);

      const results = await service.query({
        filters: { ...filters, categories: ["Tab"] },
      });

      expect(results).toEqual([]);
      expect(deps.tabService.query).not.toHaveBeenCalled();
    });
  });

  describe("site filter", () => {
    const siteIntent = (domain: string, query: string): QueryIntent => ({
      kind: "site",
      domain,
      query,
    });
    const tab = (title: string, url: string, lastAccessed: number): Tab => ({
      id: `tab-${url}`,
      type: "Tab",
      title,
      url,
      data: { id: lastAccessed, lastAccessed } as Tab["data"],
    });
    const bookmark = (
      title: string,
      url: string,
      dateAdded: number,
    ): Bookmark => ({
      id: `bookmark-${url}`,
      type: "Bookmark",
      title,
      url,
      data: { id: url, title, url, dateAdded } as Bookmark["data"],
    });
    const history = (
      title: string,
      url: string,
      lastVisitTime: number,
    ): History => ({
      id: `history-${url}`,
      type: "History",
      title,
      url,
      data: { id: url, title, url, lastVisitTime } as History["data"],
    });
    const suggestion: Suggestion = {
      id: "suggestion-google-site:github.com react",
      type: "Suggestion",
      title: "site:github.com react",
      url: "https://www.google.com/search?q=site%3Agithub.com%20react",
      data: {} as Suggestion["data"],
    };

    const makeSiteDeps = (domain: string, rest: string) =>
      makeDeps({
        actionService: {
          parseIntent: vi.fn().mockReturnValue(siteIntent(domain, rest)),
          openUrl: vi.fn().mockReturnValue(null),
          command: vi.fn(),
          openLink: vi.fn(),
          conversionRows: vi.fn().mockReturnValue([]),
          calculate: vi.fn(),
        },
        tabService: {
          query: vi
            .fn()
            .mockResolvedValue([
              tab("React repo", "https://github.com/facebook/react", 300),
              tab("React docs", "https://react.dev/", 400),
              tab("GitHub Docs", "https://docs.github.com/", 100),
            ]),
        },
        bookmarkService: {
          query: vi
            .fn()
            .mockResolvedValue([
              bookmark("react router", "https://github.com/remix/router", 50),
              bookmark("not github", "https://notgithub.com/react", 999),
            ]),
          getRecent: vi.fn().mockResolvedValue([]),
        },
        historyService: {
          query: vi
            .fn()
            .mockResolvedValue([
              history("Issues", "https://github.com/issues", 200),
              history("react hooks", "https://example.com/?q=github.com", 500),
            ]),
        },
        suggestionService: {
          multiEngineQuery: vi.fn().mockResolvedValue([suggestion]),
          directSearch: vi.fn().mockReturnValue([]),
        },
      });

    it("lists only results from the domain and its subdomains, newest first, for site: alone", async () => {
      const deps = makeSiteDeps("github.com", "");
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "site:github.com",
          count: 30,
          categories: ["Tab", "Bookmark", "History"],
        },
      });

      expect(results.map((r) => r.url)).toEqual([
        "https://github.com/facebook/react",
        "https://github.com/issues",
        "https://docs.github.com/",
        "https://github.com/remix/router",
      ]);
    });

    it("searches the remaining words within the domain", async () => {
      const deps = makeSiteDeps("github.com", "react");
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "site:github.com react",
          count: 30,
          categories: ["Tab", "Bookmark", "History"],
        },
      });

      expect(results.map((r) => r.url).sort()).toEqual([
        "https://github.com/facebook/react",
        "https://github.com/remix/router",
      ]);
    });

    it("highlights the remaining words, not the domain of site:", async () => {
      const deps = makeSiteDeps("github.com", "react");
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "site:github.com react",
          count: 30,
          categories: ["Tab", "Bookmark", "History"],
        },
      });

      // ブックマーク「react router」（github.com）: 題名の react だけを太字にし、ドメインは太字にしない
      const react = results.find(
        (r) => r.url === "https://github.com/remix/router",
      );
      const words = (text: string, ranges = react?.highlights?.title ?? []) =>
        ranges.map((r) => text.slice(r.start, r.end));
      expect(words(react?.title ?? "")).toEqual(["react"]);
      expect(react?.highlights?.subtitle).toBeUndefined();
    });

    it("reads more than the shown count from each source and passes the domain to bookmark and history search", async () => {
      const deps = makeSiteDeps("github.com", "react");
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "site:github.com react",
          count: 30,
          categories: ["Tab", "Bookmark", "History"],
        },
      });

      expect(deps.tabService.query).toHaveBeenCalledWith({
        query: "react",
        option: { count: undefined, currentWindow: false },
      });
      expect(deps.bookmarkService.query).toHaveBeenCalledWith({
        query: "github.com react",
        option: {},
      });
      expect(deps.historyService.query).toHaveBeenCalledWith({
        query: "github.com react",
        startTime: 0,
        count: SITE_HISTORY_MAX_RESULTS,
      });
      expect(deps.bookmarkService.getRecent).not.toHaveBeenCalled();
    });

    it("keeps at most the per-source count after narrowing to the domain", async () => {
      const deps = makeSiteDeps("github.com", "");
      const service = createResultService(deps);

      const results = await service.query({
        filters: { query: "site:github.com", count: 1, categories: ["Tab"] },
      });

      expect(results.map((r) => r.url)).toEqual([
        "https://github.com/facebook/react",
      ]);
    });

    it("sends the original text including site: to suggestions", async () => {
      const deps = makeSiteDeps("github.com", "react");
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "site:github.com react",
          count: 30,
          categories: ["Suggestion"],
          scope: "suggestion",
        },
      });

      expect(deps.suggestionService.multiEngineQuery).toHaveBeenCalledWith(
        expect.objectContaining({ query: "site:github.com react" }),
      );
      expect(results).toEqual([expect.objectContaining({ id: suggestion.id })]);
    });

    it("does not show Chrome pages while filtering by a domain", async () => {
      const deps = makeSiteDeps("github.com", "settings");
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "site:github.com settings",
          count: 30,
          categories: ["ChromePage"],
        },
      });

      expect(deps.chromePageService.query).not.toHaveBeenCalled();
    });
  });

  describe("chrome pages", () => {
    const page = (title: string, url: string, score?: number): ChromePage => ({
      id: `chrome-page-${title}`,
      type: "ChromePage",
      title,
      url,
      data: { pageId: title, url, title },
      ...(score === undefined ? {} : { score }),
    });

    it("mixes matched Chrome pages into the results by their own score", async () => {
      const settings = page("Settings", "chrome://settings", 0);
      const deps = makeDeps({
        chromePageService: { query: vi.fn().mockResolvedValue([settings]) },
        historyService: {
          query: vi.fn().mockResolvedValue([
            {
              id: "h1",
              type: "History",
              title: "my settings blog",
              url: "https://blog.example/settings-post",
              data: {} as History["data"],
            },
          ]),
        },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: {
          query: "settings",
          count: 30,
          categories: ["History", "ChromePage"],
        },
      });

      expect(deps.chromePageService.query).toHaveBeenCalledWith({
        query: "settings",
        option: { count: CHROME_PAGE_MAX_ROWS },
      });
      // 一致した範囲（#336）を除けば、Chrome のページの行はそのまま
      const { highlights, ...first } = results[0] ?? {};
      expect(first).toEqual(settings);
      expect(highlights?.title).toEqual([{ start: 0, end: 8 }]);
      expect(results).toHaveLength(2);
    });

    it("keeps a Chrome page that Fuse would not match on title or URL", async () => {
      // 日本語の別名で当たったページは、題名・URL に検索語が無くても残す
      const extensions = page("Extensions", "chrome://extensions", 0);
      const service = createResultService(
        makeDeps({
          chromePageService: {
            query: vi.fn().mockResolvedValue([extensions]),
          },
        }),
      );

      const results = await service.query({
        filters: { query: "拡張機能", count: 30, categories: ["ChromePage"] },
      });

      expect(results).toEqual([extensions]);
    });

    it("does not list Chrome pages in the default search without a query", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: { count: 30, categories: ["Tab", "ChromePage"] },
      });

      expect(deps.chromePageService.query).not.toHaveBeenCalled();
    });

    it("lists every Chrome page when only Chrome pages are requested without a query", async () => {
      const all = [
        page("Settings", "chrome://settings"),
        page("Downloads", "chrome://downloads"),
      ];
      const deps = makeDeps({
        chromePageService: { query: vi.fn().mockResolvedValue(all) },
      });
      const service = createResultService(deps);

      const results = await service.query({
        filters: { count: 30, categories: ["ChromePage"] },
      });

      expect(deps.chromePageService.query).toHaveBeenCalledWith({
        query: "",
        option: { count: 30 },
      });
      expect(results).toEqual(all);
    });

    it("does not query Chrome pages in command mode", async () => {
      const deps = makeDeps();
      vi.mocked(deps.actionService.parseIntent).mockReturnValue({
        kind: "command",
        query: "settings",
      });
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "> settings",
          count: 30,
          categories: ["Tab", "ChromePage", "Action.Command"],
        },
      });

      expect(deps.chromePageService.query).not.toHaveBeenCalled();
    });

    it("does not show Chrome pages on the empty home screen", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: {
          count: 30,
          categories: [
            "Tab",
            "History",
            "Bookmark",
            "Suggestion",
            "ChromePage",
          ],
        },
      });

      expect(deps.chromePageService.query).not.toHaveBeenCalled();
    });

    it("does not query Chrome pages in the suggestion scope", async () => {
      const deps = makeDeps();
      const service = createResultService(deps);

      await service.query({
        filters: {
          query: "settings",
          count: 30,
          categories: ["ChromePage", "Suggestion"],
          scope: "suggestion",
        },
      });

      expect(deps.chromePageService.query).not.toHaveBeenCalled();
    });
  });
});

describe("empty search box (home)", () => {
  const ALL = [
    "Tab",
    "History",
    "Bookmark",
    "Suggestion",
    "Action.Calculation",
    "Action.OpenUrl",
  ] as const;

  const tab = (id: number, url: string, windowId = 1): Tab => ({
    id: `tab-${id}`,
    type: "Tab",
    title: `Tab ${id}`,
    url,
    data: { id, windowId, lastAccessed: 100 - id } as Tab["data"],
  });
  const historyAt = (url: string, title = "Page"): History => ({
    id: `history-${url}`,
    type: "History",
    title,
    url,
    data: { id: url, title, url } as History["data"],
  });
  const bookmarkAt = (url: string): Bookmark => ({
    id: `bookmark-${url}`,
    type: "Bookmark",
    title: "Bookmark",
    url,
    data: { id: url, title: "Bookmark", url } as Bookmark["data"],
  });
  const win = (id: number, activeTabId: number, current: boolean): Window => ({
    id: `window-${id}`,
    type: "Window",
    title: `Window ${id}`,
    url: "https://example.com/",
    data: {
      id,
      activeTabId,
      activeTabTitle: `Tab ${activeTabId}`,
      tabCount: 1,
      number: id,
      current,
      lastAccessed: 0,
    },
  });
  const picks = (url: string, times: number) =>
    Array.from({ length: times }, (_, i) => ({ url, at: NOW - i * 1000 }));

  const homeDeps = (opts: {
    tabs?: Tab[];
    history?: History[];
    bookmarks?: Bookmark[];
    windows?: Window[];
    usage?: { url: string; at: number }[];
    historyLookup?: (query: string) => History[];
  }) =>
    makeDeps({
      tabService: { query: vi.fn().mockResolvedValue(opts.tabs ?? []) },
      bookmarkService: {
        query: vi.fn().mockResolvedValue([]),
        getRecent: vi.fn().mockResolvedValue(opts.bookmarks ?? []),
      },
      historyService: {
        query: vi.fn(async ({ query }: { query: string }) =>
          query ? (opts.historyLookup?.(query) ?? []) : (opts.history ?? []),
        ),
      },
      windowService: {
        query: vi.fn().mockResolvedValue(opts.windows ?? []),
      },
      usageService: {
        getEntries: vi.fn().mockResolvedValue(opts.usage ?? []),
      },
    });

  it("leaves out the tab of the current page", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/"), tab(2, "https://b.test/")],
      windows: [win(1, 1, true)],
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results.map((r) => r.id)).toEqual(["tab-2"]);
  });

  it("shows the most recent tabs first, then pages picked often, then the rest", async () => {
    const tabs = Array.from({ length: 7 }, (_, i) =>
      tab(i + 1, `https://t${i + 1}.test/`),
    );
    const deps = homeDeps({
      tabs,
      history: [historyAt("https://h.test/")],
      windows: [win(1, 1, true)],
      // 7番目のタブ（最近使ったタブの範囲の外）と履歴にあるページをよく選ぶ
      usage: [...picks("https://t7.test", 3), ...picks("https://h.test", 2)],
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results.map((r) => r.id)).toEqual([
      "tab-2",
      "tab-3",
      "tab-4",
      "tab-5",
      "tab-6",
      "tab-7",
      "history-https://h.test/",
    ]);
  });

  it("finds a page picked often in the history when it is not among the recent results", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/")],
      windows: [win(1, 1, true)],
      usage: picks("https://old.test/docs", 2),
      historyLookup: (query) =>
        query === "https://old.test/docs"
          ? [historyAt("https://old.test/docs/", "Old docs")]
          : [],
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results.map((r) => r.title)).toEqual(["Old docs"]);
  });

  it("does not bring back a page picked often whose history was deleted", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/")],
      windows: [win(1, 1, true)],
      usage: picks("https://gone.test", 3),
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results).toEqual([]);
  });

  it("does not show a page picked only once as picked often", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/")],
      windows: [win(1, 1, true)],
      usage: picks("https://once.test", 1),
      historyLookup: () => [historyAt("https://once.test/")],
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results).toEqual([]);
  });

  it("does not show the current page as a page picked often", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/")],
      windows: [win(1, 1, true)],
      usage: picks("https://a.test", 5),
      historyLookup: () => [historyAt("https://a.test/")],
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results).toEqual([]);
  });

  it("shows an open tab rather than its history entry for a page picked often", async () => {
    const tabs = Array.from({ length: 7 }, (_, i) =>
      tab(i + 1, `https://t${i + 1}.test/`),
    );
    const deps = homeDeps({
      tabs,
      history: [historyAt("https://t7.test/")],
      windows: [win(1, 1, true)],
      usage: picks("https://t7.test", 2),
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results.map((r) => r.id).slice(5, 6)).toEqual(["tab-7"]);
    expect(results.some((r) => r.type === "History")).toBe(false);
  });

  it("keeps recent bookmarks and history after the tabs", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/"), tab(2, "https://b.test/")],
      bookmarks: [bookmarkAt("https://bm.test/")],
      history: [historyAt("https://h.test/")],
      windows: [win(1, 1, true)],
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(results.map((r) => r.type)).toEqual(["Tab", "Bookmark", "History"]);
  });

  it("does not query suggestions", async () => {
    const deps = homeDeps({ tabs: [tab(1, "https://a.test/")] });
    await createResultService(deps).query({
      filters: { count: 30, categories: [...ALL] },
    });

    expect(deps.suggestionService.multiEngineQuery).not.toHaveBeenCalled();
    expect(deps.suggestionService.directSearch).not.toHaveBeenCalled();
    expect(deps.storageService.getSuggestionsEnabled).not.toHaveBeenCalled();
  });

  it("keeps the current tab and reads no selection history in the Tab type", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/"), tab(2, "https://b.test/")],
      windows: [win(1, 1, true)],
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: ["Tab"] },
    });

    expect(results.map((r) => r.id)).toEqual(["tab-1", "tab-2"]);
    expect(deps.usageService.getEntries).not.toHaveBeenCalled();
  });

  it("is not used once something is typed", async () => {
    const deps = homeDeps({
      tabs: [tab(1, "https://a.test/"), tab(2, "https://b.test/")],
      windows: [win(1, 1, true)],
    });
    const results = await createResultService(deps).query({
      filters: { query: "tab", count: 30, categories: [...ALL] },
    });

    expect(results.map((r) => r.id)).toContain("tab-1");
  });
});

describe("windows", () => {
  const tabIn = (id: number, windowId: number): Tab => ({
    id: `tab-${id}`,
    type: "Tab",
    title: `Tab ${id}`,
    url: `https://t${id}.test/`,
    data: { id, windowId, lastAccessed: 0 } as Tab["data"],
  });
  const win = (id: number, number: number, title: string): Window => ({
    id: `window-${id}`,
    type: "Window",
    title,
    url: "https://example.com/",
    data: {
      id,
      activeTabId: id * 10,
      activeTabTitle: title,
      tabCount: 2,
      number,
      current: false,
      lastAccessed: 0,
    },
  });

  it("adds the window number to tab rows when two or more windows are open", async () => {
    const deps = makeDeps({
      tabService: {
        query: vi.fn().mockResolvedValue([tabIn(1, 7), tabIn(2, 9)]),
      },
      windowService: {
        query: vi
          .fn()
          .mockResolvedValue([win(7, 1, "First"), win(9, 2, "Second")]),
      },
    });
    const results = (await createResultService(deps).query({
      filters: { count: 30, categories: ["Tab"] },
    })) as Tab[];

    expect(results.map((r) => r.data.windowNumber)).toEqual([1, 2]);
  });

  it("does not add the window number when only one window is open", async () => {
    const deps = makeDeps({
      tabService: { query: vi.fn().mockResolvedValue([tabIn(1, 7)]) },
      windowService: {
        query: vi.fn().mockResolvedValue([win(7, 1, "First")]),
      },
    });
    const results = (await createResultService(deps).query({
      filters: { count: 30, categories: ["Tab"] },
    })) as Tab[];

    expect(results[0]?.data.windowNumber).toBeUndefined();
  });

  it("still returns tabs when the window list cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = makeDeps({
      tabService: { query: vi.fn().mockResolvedValue([tabIn(1, 7)]) },
      windowService: { query: vi.fn().mockRejectedValue(new Error("x")) },
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: ["Tab"] },
    });

    expect(results.map((r) => r.id)).toEqual(["tab-1"]);
    vi.restoreAllMocks();
  });

  it("lists the windows in the Window type", async () => {
    const deps = makeDeps({
      windowService: {
        query: vi
          .fn()
          .mockResolvedValue([win(9, 2, "GitHub"), win(7, 1, "Docs")]),
      },
    });
    const results = await createResultService(deps).query({
      filters: { count: 30, categories: ["Window"] },
    });

    expect(results.map((r) => r.id)).toEqual(["window-9", "window-7"]);
    expect(deps.tabService.query).not.toHaveBeenCalled();
  });

  it("filters the windows by their name", async () => {
    const deps = makeDeps({
      windowService: {
        query: vi
          .fn()
          .mockResolvedValue([win(9, 2, "GitHub"), win(7, 1, "Docs")]),
      },
    });
    const results = await createResultService(deps).query({
      filters: { query: "github", count: 30, categories: ["Window"] },
    });

    expect(results.map((r) => r.id)).toEqual(["window-9"]);
  });

  it("does not read the windows when neither tabs nor windows are requested", async () => {
    const deps = makeDeps();
    await createResultService(deps).query({
      filters: { count: 30, categories: ["History"] },
    });

    expect(deps.windowService.query).not.toHaveBeenCalled();
  });
});
