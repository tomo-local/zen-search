import { describe, expect, it } from "vitest";
import { excludeRemoved, generateCacheKey } from "./helper";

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

describe("excludeRemoved", () => {
  const results = [{ id: "tab-1" }, { id: "tab-2" }, { id: "bookmark-3" }];

  it("drops results whose id has been removed", () => {
    expect(excludeRemoved(results, new Set(["tab-2"]))).toEqual([
      { id: "tab-1" },
      { id: "bookmark-3" },
    ]);
  });

  it("keeps a removed row out of results fetched later, such as a refetch after cache invalidation", () => {
    const refetched = [{ id: "tab-2" }, { id: "tab-4" }];
    expect(excludeRemoved(refetched, new Set(["tab-2"]))).toEqual([
      { id: "tab-4" },
    ]);
  });

  it("returns the same array when nothing is removed so that React can skip a re-render", () => {
    expect(excludeRemoved(results, new Set())).toBe(results);
    expect(excludeRemoved(results, new Set(["tab-9"]))).toBe(results);
  });
});
