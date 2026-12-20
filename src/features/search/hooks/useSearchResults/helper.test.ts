import { describe, expect, it, vi } from "vitest";
import en from "@/locales/en.json";
import ja from "@/locales/ja.json";
import type { Kind, Result } from "@/services/result";
import type { ResultServiceDependencies } from "@/services/result/service";
import { createResultService } from "@/services/result/service";
import { MessageType } from "@/services/runtime/types";
import type { UsageEntry } from "@/services/usage/types";
import { ERROR_CODES, ERROR_MESSAGE_KEYS } from "./constants";
import {
  excludeRemovedTabs,
  generateCacheKey,
  generateScopedCacheKey,
  getFailureHandling,
  invalidateLocalCache,
  isCacheable,
  isInvalidateCacheMessage,
  kindsAffectedBy,
  mergeResultParts,
  resolveResultParts,
  toResultError,
} from "./helper";
import type { CacheEntry, ResultPart } from "./types";

describe("generateCacheKey", () => {
  it("differs when the online suggestions setting is switched off", () => {
    const on = generateCacheKey("test", ["Suggestion"], ["google"], true);
    const off = generateCacheKey("test", ["Suggestion"], ["google"], false);

    expect(on).not.toBe(off);
  });

  it("treats an unknown setting the same as on (the default)", () => {
    expect(generateCacheKey("test", ["Tab"], ["google"])).toBe(
      generateCacheKey("test", ["Tab"], ["google"], true),
    );
  });
});

const tab = (tabId: number): Result<Kind> =>
  ({
    id: `tab-${tabId}`,
    type: "Tab",
    title: `tab ${tabId}`,
    url: "https://example.com",
    data: { id: tabId },
  }) as Result<Kind>;

const bookmark = (id: number): Result<Kind> =>
  ({
    id: `bookmark-${id}`,
    type: "Bookmark",
    title: "bookmark",
    url: "https://example.com",
    data: { id },
  }) as unknown as Result<Kind>;

describe("isCacheable", () => {
  const copyRow = (volatile?: boolean): Result<Kind> => ({
    id: "copy-UUID-x",
    type: "Action.Copy",
    title: "UUID: x",
    url: "",
    data: { value: "x", label: "UUID", ...(volatile ? { volatile } : {}) },
  });

  it("caches results without rows whose value changes each time", () => {
    expect(isCacheable([copyRow()])).toBe(true);
    expect(isCacheable([])).toBe(true);
  });

  it("does not cache results with a volatile row (uuid, unix, now in london)", () => {
    expect(isCacheable([copyRow(true)])).toBe(false);
  });
});

describe("excludeRemovedTabs", () => {
  it("drops tab results whose Chrome tab id has been closed", () => {
    const results = [tab(1), tab(2), bookmark(3)];
    expect(excludeRemovedTabs(results, new Set([2]))).toEqual([
      results[0],
      results[2],
    ]);
  });

  it("keeps a closed tab out of results fetched later", () => {
    const refetched = [tab(2), tab(4)];
    expect(excludeRemovedTabs(refetched, new Set([2]))).toEqual([refetched[1]]);
  });

  it("keeps other tabs with the same URL", () => {
    const results = [tab(1), tab(2)];
    expect(excludeRemovedTabs(results, new Set([1]))).toEqual([results[1]]);
  });

  it("does not drop non-tab results that happen to share the id number", () => {
    const results = [bookmark(2)];
    expect(excludeRemovedTabs(results, new Set([2]))).toBe(results);
  });

  it("returns the same array when nothing is removed so that React can skip a re-render", () => {
    const results = [tab(1), bookmark(3)];
    expect(excludeRemovedTabs(results, new Set())).toBe(results);
    expect(excludeRemovedTabs(results, new Set([9]))).toBe(results);
  });
});

describe("isInvalidateCacheMessage", () => {
  it("accepts a cache invalidation for changed search keywords", () => {
    expect(
      isInvalidateCacheMessage({
        type: MessageType.INVALIDATE_CACHE,
        kind: "Keyword",
      }),
    ).toBe(true);
  });

  it("accepts a cache invalidation for recently closed sessions", () => {
    expect(
      isInvalidateCacheMessage({
        type: MessageType.INVALIDATE_CACHE,
        kind: "Session",
      }),
    ).toBe(true);
  });

  it("accepts a cache invalidation for a cleared selection history", () => {
    expect(
      isInvalidateCacheMessage({
        type: MessageType.INVALIDATE_CACHE,
        kind: "Usage",
      }),
    ).toBe(true);
  });

  it("rejects an unknown kind", () => {
    expect(
      isInvalidateCacheMessage({
        type: MessageType.INVALIDATE_CACHE,
        kind: "Unknown",
      }),
    ).toBe(false);
  });
});

describe("generateScopedCacheKey", () => {
  it("ignores the engines and the suggestion setting for the local scope", () => {
    expect(
      generateScopedCacheKey("local", "test", ["Tab"], ["google"], true),
    ).toBe(generateScopedCacheKey("local", "test", ["Tab"], ["bing"], false));
  });

  it("differs for the suggestion scope when the suggestion setting is switched off", () => {
    expect(
      generateScopedCacheKey("suggestion", "test", ["Suggestion"], ["google"]),
    ).not.toBe(
      generateScopedCacheKey(
        "suggestion",
        "test",
        ["Suggestion"],
        ["google"],
        false,
      ),
    );
  });

  it("differs between scopes for the same search", () => {
    expect(generateScopedCacheKey("local", "test", ["Tab"])).not.toBe(
      generateScopedCacheKey("suggestion", "test", ["Tab"]),
    );
  });
});

describe("kindsAffectedBy", () => {
  it("maps a cleared selection history to tabs, bookmarks and history", () => {
    expect(kindsAffectedBy("Usage")).toEqual(["Tab", "Bookmark", "History"]);
  });

  it("maps a tab change to tabs and windows", () => {
    expect(kindsAffectedBy("Tab")).toEqual(["Tab", "Window"]);
  });

  it("maps changed search keywords to the open-URL rows", () => {
    expect(kindsAffectedBy("Keyword")).toEqual(["Action.OpenUrl"]);
  });

  it("maps other kinds to themselves", () => {
    expect(kindsAffectedBy("Session")).toEqual(["Session"]);
  });
});

describe("invalidateLocalCache", () => {
  const entry = (
    key: string,
    scope: "local" | "suggestion",
    categories: Kind[],
  ): [string, CacheEntry<Result<Kind>[]>] => [
    key,
    { key, data: [], timestamp: 0, scope, categories },
  ];

  it("drops only local entries that include the changed kind", () => {
    const cache = new Map([
      entry("a", "local", ["Tab", "History"]),
      entry("b", "local", ["Bookmark"]),
      entry("c", "suggestion", ["Tab", "Suggestion"]),
    ]);

    invalidateLocalCache(cache, "Tab");

    expect([...cache.keys()]).toEqual(["b", "c"]);
  });

  it("drops local entries for recently closed tabs when sessions change", () => {
    const cache = new Map([
      entry("closed", "local", ["Session"]),
      entry("tabs", "local", ["Tab"]),
    ]);

    invalidateLocalCache(cache, "Session");

    expect([...cache.keys()]).toEqual(["tabs"]);
  });

  it("drops local tab, bookmark and history entries when the selection history is cleared", () => {
    const cache = new Map([
      entry("tabs", "local", ["Tab"]),
      entry("history", "local", ["History", "Session"]),
      entry("closed", "local", ["Session"]),
      entry("s", "suggestion", ["Tab", "Suggestion"]),
    ]);

    invalidateLocalCache(cache, "Usage");

    expect([...cache.keys()]).toEqual(["closed", "s"]);
  });

  it("keeps suggestion entries so that a page load does not refetch suggestions", () => {
    const cache = new Map([
      entry("s", "suggestion", ["Tab", "History", "Suggestion"]),
    ]);

    invalidateLocalCache(cache, "History");

    expect(cache.has("s")).toBe(true);
  });
});

describe("mergeResultParts", () => {
  const scored = (id: string, type: Kind, score?: number): Result<Kind> =>
    ({ id, type, title: id, url: "", data: {}, score }) as Result<Kind>;

  it("returns the local results as is when there are no suggestions", () => {
    const local = [scored("tab-1", "Tab", 0.1)];
    expect(mergeResultParts(local, [])).toBe(local);
  });

  it("keeps the calculation at the head even when a suggestion scores better", () => {
    const merged = mergeResultParts(
      [scored("calc", "Action.Calculation"), scored("tab-1", "Tab", 0.3)],
      [scored("s1", "Suggestion", 0)],
    );

    expect(merged.map((r) => r.id)).toEqual(["calc", "s1", "tab-1"]);
  });

  it("keeps the open-url row at the head even when a suggestion scores better", () => {
    const merged = mergeResultParts(
      [scored("open-url", "Action.OpenUrl"), scored("tab-1", "Tab", 0.3)],
      [scored("s1", "Suggestion", 0)],
    );

    expect(merged.map((r) => r.id)).toEqual(["open-url", "s1", "tab-1"]);
  });

  it("interleaves the two parts by score and puts local first on ties", () => {
    const merged = mergeResultParts(
      [scored("tab-1", "Tab", 0.1), scored("history-1", "History", 0.3)],
      [scored("s1", "Suggestion", 0.1), scored("s2", "Suggestion", 0.2)],
    );

    expect(merged.map((r) => r.id)).toEqual(["tab-1", "s1", "s2", "history-1"]);
  });

  it("puts suggestions after local results when there are no scores", () => {
    const merged = mergeResultParts(
      [scored("tab-1", "Tab"), scored("tab-2", "Tab")],
      [scored("s1", "Suggestion")],
    );

    expect(merged.map((r) => r.id)).toEqual(["tab-1", "tab-2", "s1"]);
  });
});

describe("mergeResultParts with the result service", () => {
  const item = (
    type: "Tab" | "Bookmark" | "History",
    id: number,
    title: string,
    url: string,
  ): Result<Kind> =>
    ({
      id: `${type.toLowerCase()}-${id}`,
      type,
      title,
      url,
      data: { id, lastAccessed: 0 },
    }) as unknown as Result<Kind>;

  const suggestion = (title: string, direct = false): Result<Kind> =>
    ({
      id: `${direct ? "direct" : "suggestion"}-google-${title}`,
      type: "Suggestion",
      title,
      url: `https://www.google.com/search?q=${encodeURIComponent(title)}`,
      data: {},
    }) as unknown as Result<Kind>;

  const makeService = (query: string, usage: UsageEntry[] = []) => {
    const deps: ResultServiceDependencies = {
      windowService: { query: vi.fn().mockResolvedValue([]) },
      tabService: {
        query: vi
          .fn()
          .mockResolvedValue([
            item("Tab", 1, "React docs", "https://react.dev/"),
            item("Tab", 2, "リアクト入門", "https://example.com/react"),
            item("Tab", 3, "Unrelated", "https://unrelated.example/"),
          ]),
      },
      bookmarkService: {
        query: vi
          .fn()
          .mockResolvedValue([
            item("Bookmark", 4, "react", "https://react.example/"),
          ]),
        getRecent: vi.fn().mockResolvedValue([]),
      },
      chromePageService: { query: vi.fn().mockResolvedValue([]) },
      historyService: {
        query: vi.fn().mockResolvedValue([
          item("History", 5, "React hooks", "https://react.dev/hooks"),
          item("History", 6, "りあくと", "https://example.com/kana"),
          // タブ 1 と同じページ。まとめられて出ない
          item("History", 7, "React", "https://react.dev/#top"),
        ]),
      },
      suggestionService: {
        multiEngineQuery: vi
          .fn()
          .mockResolvedValue([
            suggestion(query, true),
            suggestion(`${query} hooks`),
            suggestion(`${query} native`),
            suggestion("react"),
          ]),
        directSearch: vi.fn().mockReturnValue([]),
      },
      sessionService: { query: vi.fn().mockResolvedValue([]) },
      actionService: {
        parseIntent: vi.fn().mockReturnValue({ kind: "text", query }),
        openLink: vi.fn(),
        openUrl: vi.fn().mockReturnValue(null),
        command: vi.fn(),
        conversionRows: vi.fn().mockReturnValue([]),
        calculate: vi.fn(),
      },
      storageService: {
        getSearchEngines: vi.fn().mockResolvedValue(["google"]),
        getSuggestionsEnabled: vi.fn().mockResolvedValue(true),
        getSearchKeywords: vi.fn().mockResolvedValue([]),
      },
      usageService: { getEntries: vi.fn().mockResolvedValue(usage) },
      commandService: { search: vi.fn().mockResolvedValue([]) },
      now: () => 1_000_000,
    };
    return createResultService(deps);
  };

  it.each(["react", "リアクト", "hooks"])(
    "orders the merged parts the same as a single query over everything: %s",
    async (query) => {
      const service = makeService(query);
      const filters = {
        query,
        count: 100,
        categories: ["Tab", "Bookmark", "History", "Suggestion"] as Kind[],
      };

      const all = await service.query({ filters });
      const local = await service.query({
        filters: { ...filters, scope: "local" },
      });
      const suggestions = await service.query({
        filters: { ...filters, scope: "suggestion" },
      });

      expect(mergeResultParts(local, suggestions).map((r) => r.id)).toEqual(
        all.map((r) => r.id),
      );
    },
  );

  it.each(["react", "リアクト", "hooks"])(
    "keeps the same order with usage bonuses applied: %s",
    async (query) => {
      const service = makeService(query, [
        { url: "https://example.com/kana", at: 1_000_000 },
        { url: "https://react.example", at: 1_000_000 },
        { url: "https://react.example", at: 900_000 },
      ]);
      const filters = {
        query,
        count: 100,
        categories: ["Tab", "Bookmark", "History", "Suggestion"] as Kind[],
      };

      const all = await service.query({ filters });
      const local = await service.query({
        filters: { ...filters, scope: "local" },
      });
      const suggestions = await service.query({
        filters: { ...filters, scope: "suggestion" },
      });

      expect(mergeResultParts(local, suggestions).map((r) => r.id)).toEqual(
        all.map((r) => r.id),
      );
    },
  );

  it("puts a page the user selects often above web suggestions", async () => {
    const service = makeService("react", [
      { url: "https://react.example", at: 1_000_000 },
    ]);
    const filters = {
      query: "react",
      count: 100,
      categories: ["Tab", "Bookmark", "History", "Suggestion"] as Kind[],
    };

    const local = await service.query({
      filters: { ...filters, scope: "local" },
    });
    const suggestions = await service.query({
      filters: { ...filters, scope: "suggestion" },
    });

    const merged = mergeResultParts(local, suggestions).map((r) => r.id);
    expect(merged[0]).toBe("bookmark-4");
    expect(merged).not.toContain("history-7");
  });
});

describe("resolveResultParts", () => {
  const row = (id: string, type: Kind = "Tab"): Result<Kind> =>
    ({ id, type, title: id, url: "", data: {} }) as Result<Kind>;
  const done = (key: string, ids: string[], type?: Kind): ResultPart => ({
    key,
    status: "done",
    data: ids.map((id) => row(id, type)),
  });
  const failed = (key: string): ResultPart => ({
    key,
    status: "failed",
    data: [],
  });
  const ids = (view: ReturnType<typeof resolveResultParts>) =>
    view.status === "show" ? view.results.map((r) => r.id) : view.status;

  it("shows local results before suggestions arrive", () => {
    const view = resolveResultParts(
      "now",
      true,
      true,
      done("now", ["tab-1"]),
      null,
    );

    expect(ids(view)).toEqual(["tab-1"]);
    expect(view).toMatchObject({ done: false });
  });

  it("ignores suggestions that belong to another search", () => {
    const view = resolveResultParts(
      "now",
      true,
      true,
      done("now", ["tab-1"]),
      done("old", ["suggestion-google-old"], "Suggestion"),
    );

    expect(ids(view)).toEqual(["tab-1"]);
    expect(view).toMatchObject({ done: false });
  });

  it("does not show suggestions before the local results when both are requested", () => {
    const view = resolveResultParts(
      "now",
      true,
      true,
      done("old", ["tab-1"]),
      done("now", ["suggestion-google-now"], "Suggestion"),
    );

    expect(view.status).toBe("pending");
  });

  it("adds suggestions to the local results and finishes when both arrive", () => {
    const view = resolveResultParts(
      "now",
      true,
      true,
      done("now", ["tab-1"]),
      done("now", ["suggestion-google-now"], "Suggestion"),
    );

    expect(ids(view)).toEqual(["tab-1", "suggestion-google-now"]);
    expect(view).toMatchObject({ done: true });
  });

  it("keeps the local results and finishes when only the suggestions fail", () => {
    const view = resolveResultParts(
      "now",
      true,
      true,
      done("now", ["tab-1"]),
      failed("now"),
    );

    expect(ids(view)).toEqual(["tab-1"]);
    expect(view).toMatchObject({ done: true });
  });

  it("fails when only suggestions are requested and they fail", () => {
    expect(
      resolveResultParts("now", false, true, null, failed("now")).status,
    ).toBe("failed");
  });

  it("fails when the local results fail", () => {
    expect(
      resolveResultParts(
        "now",
        true,
        true,
        failed("now"),
        done("now", ["suggestion-google-now"], "Suggestion"),
      ).status,
    ).toBe("failed");
  });

  it("finishes with no results when nothing is requested", () => {
    const view = resolveResultParts("now", false, false, null, null);

    expect(ids(view)).toEqual([]);
    expect(view).toMatchObject({ done: true });
  });
});

describe("toResultError", () => {
  it("classifies a timeout", () => {
    const err = new Error("TIMEOUT");
    expect(toResultError(err)).toEqual({
      code: ERROR_CODES.TIMEOUT,
      messageKey: "errors.searchTimeout",
      originalError: err,
    });
  });

  it("classifies a network error", () => {
    expect(toResultError(new Error("network down")).code).toBe(
      ERROR_CODES.NETWORK,
    );
  });

  it("classifies a max retries error", () => {
    expect(toResultError(new Error("MAX_RETRIES reached")).code).toBe(
      ERROR_CODES.MAX_RETRIES,
    );
  });

  it("falls back to an unknown error for anything else, including non-Error values", () => {
    expect(toResultError(new Error("boom")).code).toBe(ERROR_CODES.UNKNOWN);
    expect(toResultError("boom")).toMatchObject({
      code: ERROR_CODES.UNKNOWN,
      messageKey: "errors.searchUnknown",
    });
  });

  it("returns a locale key instead of a hard-coded message", () => {
    expect(toResultError(new Error("TIMEOUT"))).not.toHaveProperty("message");
  });
});

describe("error message keys", () => {
  // "errors.searchTimeout" のようなキーを locale の JSON からたどる
  const lookup = (messages: unknown, key: string): unknown =>
    key
      .split(".")
      .reduce<unknown>(
        (node, part) =>
          typeof node === "object" && node !== null
            ? (node as Record<string, unknown>)[part]
            : undefined,
        messages,
      );

  it.each(Object.values(ERROR_CODES))(
    "has a message for %s in both English and Japanese",
    (code) => {
      const key = ERROR_MESSAGE_KEYS[code];
      for (const messages of [en, ja]) {
        const message = lookup(messages, key);
        expect(typeof message).toBe("string");
        expect(message).not.toBe("");
      }
    },
  );

  it("has a retry hint in both English and Japanese", () => {
    for (const messages of [en, ja]) {
      expect(typeof lookup(messages, "ui.retryHint")).toBe("string");
    }
  });
});

describe("getFailureHandling", () => {
  it("clears the results and shows the error when a search the user typed fails", () => {
    expect(getFailureHandling(false, false)).toBe("show");
    expect(getFailureHandling(false, true)).toBe("show");
  });

  it("keeps the results on screen without an error when a background refetch fails", () => {
    expect(getFailureHandling(true, true)).toBe("ignore");
  });

  it("shows the error when a background refetch fails before any result of the search was shown", () => {
    expect(getFailureHandling(true, false)).toBe("show");
  });
});
