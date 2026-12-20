import { describe, expect, it } from "vitest";
import type { Window } from "@/services/window/types";
import {
  buildHomeResults,
  calcFrecencyBonus,
  countSources,
  dedupeByUrl,
  FRECENCY_HALF_LIFE_MS,
  FRECENCY_MAX_BONUS,
  HOME_FREQUENT_COUNT,
  HOME_RECENT_TAB_COUNT,
  isHomeQuery,
  matchesDomain,
  rankByScore,
  rankFrequentUrls,
  recencyOf,
  sortByRecency,
  withWindowNumbers,
} from "./helper";
import type { Kind, Result } from "./types";

const item = (
  type: Kind,
  url: string,
  score?: number,
  id = `${type}-${url}`,
): Result<Kind> =>
  ({ id, type, title: url, url, data: {}, score }) as unknown as Result<Kind>;

describe("dedupeByUrl", () => {
  it("keeps tab over bookmark over history for the same normalized URL", () => {
    const results = [
      item("History", "https://a.test/x#h", 0.1),
      item("Bookmark", "https://a.test/x/", 0.2),
      item("Tab", "https://a.test/x", 0.3),
    ];

    const deduped = dedupeByUrl(results);

    expect(deduped).toEqual([
      expect.objectContaining({ type: "Tab", score: 0.1 }),
    ]);
  });

  it("keeps every tab with the same URL", () => {
    const results = [
      item("Tab", "https://a.test/", 0.1, "tab-1"),
      item("Tab", "https://a.test/", 0.1, "tab-2"),
      item("History", "https://a.test/", 0.1),
    ];

    expect(dedupeByUrl(results).map((r) => r.id)).toEqual(["tab-1", "tab-2"]);
  });

  it("keeps only the first of duplicate bookmarks", () => {
    const results = [
      item("Bookmark", "https://a.test/", 0.1, "b-1"),
      item("Bookmark", "https://a.test", 0.2, "b-2"),
    ];

    expect(dedupeByUrl(results).map((r) => r.id)).toEqual(["b-1"]);
  });

  it("moves the winner to the best score of the merged rows", () => {
    const results = [
      item("Bookmark", "https://a.test/", 0.05, "bookmark"),
      item("History", "https://b.test/", 0.1, "other"),
      item("Tab", "https://a.test/", 0.3, "tab"),
    ];

    expect(rankByScore(dedupeByUrl(results)).map((r) => r.id)).toEqual([
      "tab",
      "other",
    ]);
  });

  it("keeps the first matching row of the winning kind", () => {
    const results = [
      item("History", "https://a.test/", 0.1, "h-1"),
      item("History", "https://a.test/#x", 0.2, "h-2"),
    ];

    expect(dedupeByUrl(results)).toEqual([results[0]]);
  });

  it("passes through sessions, suggestions and calculations unchanged", () => {
    const results = [
      item("Tab", "https://a.test/", 0.1),
      item("Session", "https://a.test/", 0.1),
      item("Suggestion", "https://a.test/", 0.1),
      item("Action.Calculation", "https://a.test/", 0.1),
    ];

    expect(dedupeByUrl(results).map((r) => r.type)).toEqual([
      "Tab",
      "Session",
      "Suggestion",
      "Action.Calculation",
    ]);
  });

  it("returns the same items when there are no duplicates", () => {
    const results = [
      item("Tab", "https://a.test/", 0.1),
      item("History", "https://b.test/", 0.2),
    ];

    const deduped = dedupeByUrl(results);

    expect(deduped).toHaveLength(2);
    expect(deduped[0]).toBe(results[0]);
    expect(deduped[1]).toBe(results[1]);
  });
});

describe("calcFrecencyBonus", () => {
  const now = 1_000_000_000_000;

  it("gives more bonus to pages selected more often", () => {
    const bonus = calcFrecencyBonus(
      [
        { url: "https://a.test", at: now },
        { url: "https://b.test", at: now },
        { url: "https://b.test", at: now },
      ],
      now,
    );

    expect(bonus.get("https://b.test")).toBeGreaterThan(
      bonus.get("https://a.test") ?? 0,
    );
  });

  it("gives more bonus to pages selected more recently", () => {
    const bonus = calcFrecencyBonus(
      [
        { url: "https://old.test", at: now - FRECENCY_HALF_LIFE_MS * 4 },
        { url: "https://new.test", at: now },
      ],
      now,
    );

    expect(bonus.get("https://new.test")).toBeGreaterThan(
      bonus.get("https://old.test") ?? 0,
    );
  });

  it("never exceeds the maximum bonus", () => {
    const entries = Array.from({ length: 500 }, () => ({
      url: "https://a.test",
      at: now,
    }));

    const bonus = calcFrecencyBonus(entries, now).get("https://a.test") ?? 0;

    expect(bonus).toBeGreaterThan(0);
    expect(bonus).toBeLessThan(FRECENCY_MAX_BONUS);
  });

  it("treats records from the future as now", () => {
    const bonus = calcFrecencyBonus(
      [
        { url: "https://future.test", at: now + 10_000 },
        { url: "https://now.test", at: now },
      ],
      now,
    );

    expect(bonus.get("https://future.test")).toBe(
      bonus.get("https://now.test"),
    );
  });
});

describe("rankByScore", () => {
  it("subtracts the bonus and sorts by the adjusted score", () => {
    const results = [
      item("History", "https://a.test/", 0.1),
      item("History", "https://b.test/", 0.2),
    ];

    const ranked = rankByScore(results, new Map([["https://b.test", 0.15]]));

    expect(ranked.map((r) => r.url)).toEqual([
      "https://b.test/",
      "https://a.test/",
    ]);
    expect(ranked[0]?.score).toBeCloseTo(0.05);
  });

  it("does not add a bonus to suggestions, sessions or calculations", () => {
    const results = [
      item("Suggestion", "https://a.test/", 0.1),
      item("Session", "https://a.test/", 0.1),
    ];

    const ranked = rankByScore(results, new Map([["https://a.test", 0.2]]));

    expect(ranked.map((r) => r.score)).toEqual([0.1, 0.1]);
  });

  it("keeps the original order for equal scores and puts unscored results last", () => {
    const results = [
      item("History", "https://none.test/", undefined),
      item("Tab", "https://a.test/", 0.1, "tab-a"),
      item("Tab", "https://b.test/", 0.1, "tab-b"),
    ];

    expect(rankByScore(results).map((r) => r.id)).toEqual([
      "tab-a",
      "tab-b",
      "History-https://none.test/",
    ]);
  });
});

describe("isHomeQuery", () => {
  it("is true for an empty query over all categories", () => {
    expect(
      isHomeQuery({ categories: ["Tab", "History", "Bookmark", "Suggestion"] }),
    ).toBe(true);
  });

  it("is false once something is typed", () => {
    expect(isHomeQuery({ query: "a", categories: ["Tab", "History"] })).toBe(
      false,
    );
  });

  it("is false for a search narrowed to one type", () => {
    expect(isHomeQuery({ categories: ["Tab"] })).toBe(false);
    expect(isHomeQuery({ categories: ["Session"] })).toBe(false);
    expect(isHomeQuery({ categories: ["Window"] })).toBe(false);
  });
});

describe("rankFrequentUrls", () => {
  const NOW = 1_700_000_000_000;
  const DAY = 24 * 60 * 60 * 1000;

  it("orders pages by how often and how recently they were picked", () => {
    const entries = [
      { url: "a", at: NOW - 60 * DAY },
      { url: "a", at: NOW - 60 * DAY },
      { url: "a", at: NOW - 60 * DAY },
      { url: "b", at: NOW },
      { url: "b", at: NOW },
    ];
    expect(rankFrequentUrls(entries, NOW)).toEqual(["b", "a"]);
  });

  it("leaves out pages picked fewer times than the minimum", () => {
    const entries = [
      { url: "a", at: NOW },
      { url: "b", at: NOW },
      { url: "b", at: NOW },
    ];
    expect(rankFrequentUrls(entries, NOW, 2)).toEqual(["b"]);
  });
});

describe("buildHomeResults", () => {
  const tab = (id: number, url = `https://t${id}.test/`) =>
    ({
      id: `tab-${id}`,
      type: "Tab",
      title: `Tab ${id}`,
      url,
      data: { id },
    }) as unknown as Result<Kind>;
  const history = (url: string) =>
    ({
      id: `history-${url}`,
      type: "History",
      title: url,
      url,
      data: {},
    }) as unknown as Result<Kind>;

  it("limits the frequent rows and does not repeat rows", () => {
    const tabs = Array.from({ length: 12 }, (_, i) => tab(i + 1));
    const frequent = [tab(2), ...tabs.slice(6, 12)];
    const ids = buildHomeResults(tabs, frequent, undefined).map((r) => r.id);

    expect(ids.slice(0, HOME_RECENT_TAB_COUNT + HOME_FREQUENT_COUNT)).toEqual([
      "tab-1",
      "tab-2",
      "tab-3",
      "tab-4",
      "tab-5",
      "tab-7",
      "tab-8",
      "tab-9",
      "tab-10",
      "tab-11",
    ]);
    expect(new Set(ids).size).toBe(12);
  });

  it("drops the current tab and the current page everywhere", () => {
    const results = [tab(1, "https://now.test/"), tab(2)];
    const ids = buildHomeResults(
      results,
      [history("https://now.test/")],
      1,
    ).map((r) => r.id);

    expect(ids).toEqual(["tab-2"]);
  });
});

describe("withWindowNumbers", () => {
  const tabIn = (windowId: number) =>
    ({
      id: `tab-${windowId}`,
      type: "Tab",
      title: "",
      url: "",
      data: { id: windowId, windowId },
    }) as unknown as Result<Kind>;
  const win = (id: number, number: number) =>
    ({ data: { id, number } }) as unknown as Window;

  it("returns the same rows when one window is open", () => {
    const rows = [tabIn(1)];
    expect(withWindowNumbers(rows, [win(1, 1)])).toBe(rows);
  });

  it("adds the window number to tab rows when two windows are open", () => {
    const rows = withWindowNumbers(
      [tabIn(4), tabIn(9)],
      [win(4, 1), win(9, 2)],
    );
    expect(
      rows.map((r) => (r.data as { windowNumber?: number }).windowNumber),
    ).toEqual([1, 2]);
  });
});

describe("countSources", () => {
  it("counts Chrome pages with the action rows as one source", () => {
    expect(countSources(["Tab", "History", "ChromePage", "Action.Copy"])).toBe(
      3,
    );
  });

  it("counts Chrome pages alone as one source", () => {
    expect(countSources(["ChromePage"])).toBe(1);
  });
});

describe("matchesDomain", () => {
  it("matches the domain itself", () => {
    expect(matchesDomain("https://github.com/foo", "github.com")).toBe(true);
  });

  it("matches subdomains", () => {
    expect(matchesDomain("https://docs.github.com/", "github.com")).toBe(true);
  });

  it("ignores the case of the host", () => {
    expect(matchesDomain("https://GitHub.com/", "github.com")).toBe(true);
  });

  it("does not match a host that only ends with the same letters", () => {
    expect(matchesDomain("https://notgithub.com/", "github.com")).toBe(false);
  });

  it("does not match the domain in the path or query", () => {
    expect(
      matchesDomain("https://example.com/?u=github.com", "github.com"),
    ).toBe(false);
  });

  it("does not match URLs that cannot be parsed", () => {
    expect(matchesDomain("not a url", "github.com")).toBe(false);
  });
});

describe("recencyOf / sortByRecency", () => {
  const withData = (type: Kind, data: object): Result<Kind> =>
    ({
      id: `${type}-${JSON.stringify(data)}`,
      type,
      title: "",
      url: "https://a.test/",
      data,
    }) as unknown as Result<Kind>;

  it("reads the time from each kind of result", () => {
    expect(recencyOf(withData("Tab", { lastAccessed: 5 }))).toBe(5);
    expect(recencyOf(withData("Bookmark", { dateAdded: 6 }))).toBe(6);
    expect(recencyOf(withData("History", { lastVisitTime: 7 }))).toBe(7);
    expect(recencyOf(withData("Session", { lastModified: 8 }))).toBe(8000);
    expect(recencyOf(withData("Suggestion", {}))).toBe(0);
  });

  it("sorts results newest first across kinds", () => {
    const tab = withData("Tab", { lastAccessed: 100 });
    const bookmark = withData("Bookmark", { dateAdded: 300 });
    const history = withData("History", { lastVisitTime: 200 });

    expect(sortByRecency([tab, bookmark, history])).toEqual([
      bookmark,
      history,
      tab,
    ]);
  });
});
