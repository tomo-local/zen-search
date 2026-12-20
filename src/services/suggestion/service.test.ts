import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { suggestionService } from "./service";

describe("suggestionService.directSearch", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    // ネットワークに出ていないことを確かめるため fetch を差し替える
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("makes no network request", () => {
    suggestionService.directSearch({
      query: "secret",
      searchEngines: ["google", "bing", "yahoo_japan"],
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns one row per engine that opens the engine's search page for the typed text", () => {
    const results = suggestionService.directSearch({
      query: "a b",
      searchEngines: ["google", "yahoo_japan"],
    });

    expect(results.map((r) => r.url)).toEqual([
      "https://www.google.com/search?q=a%20b",
      "https://search.yahoo.co.jp/search?p=a%20b",
    ]);
    expect(results.every((r) => r.type === "Suggestion")).toBe(true);
    expect(results.every((r) => r.title === "a b")).toBe(true);
  });

  it("returns nothing for a blank query", () => {
    expect(
      suggestionService.directSearch({
        query: "  ",
        searchEngines: ["google"],
      }),
    ).toEqual([]);
  });

  it("limits the rows to the requested count", () => {
    const results = suggestionService.directSearch({
      query: "test",
      searchEngines: ["google", "bing", "brave"],
      option: { count: 2 },
    });

    expect(results).toHaveLength(2);
  });
});

describe("suggestionService.multiEngineQuery", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("puts the direct search rows first, followed by the fetched suggestions", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify(["test", ["test one", "test two"]]),
    });

    const results = await suggestionService.multiEngineQuery({
      query: "test",
      searchEngines: ["google"],
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(results.map((r) => r.title)).toEqual([
      "test",
      "test one",
      "test two",
    ]);
  });

  it("gives the same ids to the same rows on every query", async () => {
    fetchMock.mockImplementation(async () => ({
      ok: true,
      text: async () => JSON.stringify(["test", ["test one", "test two"]]),
    }));
    const request = { query: "test", searchEngines: ["google" as const] };

    const first = await suggestionService.multiEngineQuery(request);
    const second = await suggestionService.multiEngineQuery(request);

    expect(second.map((r) => r.id)).toEqual(first.map((r) => r.id));
  });

  it("gives unique ids even when an engine suggests the typed text itself", async () => {
    fetchMock.mockImplementation(async () => ({
      ok: true,
      text: async () => JSON.stringify(["test", ["test", "test one"]]),
    }));

    const results = await suggestionService.multiEngineQuery({
      query: "test",
      searchEngines: ["google", "bing"],
    });

    const ids = results.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("suggestionService.query", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("gives unique ids when the engine returns the typed text and duplicates", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      text: async () =>
        JSON.stringify(["test", ["test", "test one", "test one"]]),
    });

    const results = await suggestionService.query({
      query: "test",
      searchEngine: "google",
    });

    const ids = results.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
