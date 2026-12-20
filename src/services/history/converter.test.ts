import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertItemToHistory } from "./converter";

beforeEach(() => {
  vi.stubGlobal("chrome", {
    runtime: { getURL: (path: string) => `chrome-extension://abc${path}` },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("convertItemToHistory", () => {
  it("derives the result id from the history item id so that it is stable across searches", () => {
    const item = { id: "5", title: "a", url: "https://a.example/" };

    const first = convertItemToHistory(item as chrome.history.HistoryItem);
    const second = convertItemToHistory(item as chrome.history.HistoryItem);

    expect(first.id).toBe("history-5");
    expect(second.id).toBe(first.id);
  });

  it("does not collide with a bookmark or tab that has the same numeric id", () => {
    const item = { id: "5", url: "https://a.example/" };

    expect(
      convertItemToHistory(item as chrome.history.HistoryItem).id,
    ).not.toBe("bookmark-5");
    expect(
      convertItemToHistory(item as chrome.history.HistoryItem).id,
    ).not.toBe("tab-5");
  });
});
