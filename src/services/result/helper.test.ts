import { describe, expect, it } from "vitest";
import {
  calcFrecencyBonus,
  dedupeByUrl,
  FRECENCY_HALF_LIFE_MS,
  FRECENCY_MAX_BONUS,
  rankByScore,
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
