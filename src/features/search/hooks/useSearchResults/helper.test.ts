import { describe, expect, it } from "vitest";
import type { Kind, Result } from "@/services/result";
import { MessageType } from "@/services/runtime/types";
import {
  excludeRemovedTabs,
  generateCacheKey,
  isInvalidateCacheMessage,
} from "./helper";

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

// Result の id は検索のたびに作り直される（randomUUID）ので、id は毎回変える
const tab = (tabId: number): Result<Kind> =>
  ({
    id: crypto.randomUUID(),
    type: "Tab",
    title: `tab ${tabId}`,
    url: "https://example.com",
    data: { id: tabId },
  }) as Result<Kind>;

const bookmark = (id: number): Result<Kind> =>
  ({
    id: crypto.randomUUID(),
    type: "Bookmark",
    title: "bookmark",
    url: "https://example.com",
    data: { id },
  }) as unknown as Result<Kind>;

describe("excludeRemovedTabs", () => {
  it("drops tab results whose Chrome tab id has been closed", () => {
    const results = [tab(1), tab(2), bookmark(3)];
    expect(excludeRemovedTabs(results, new Set([2]))).toEqual([
      results[0],
      results[2],
    ]);
  });

  it("keeps a closed tab out of results fetched later even though result ids are regenerated", () => {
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
  it("accepts a cache invalidation for recently closed sessions", () => {
    expect(
      isInvalidateCacheMessage({
        type: MessageType.INVALIDATE_CACHE,
        kind: "Session",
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
