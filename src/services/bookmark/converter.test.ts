import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertBookmark } from "./converter";

beforeEach(() => {
  vi.stubGlobal("chrome", {
    runtime: { getURL: (path: string) => `chrome-extension://abc${path}` },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("convertBookmark", () => {
  it("derives the result id from the bookmark id so that it is stable across searches", () => {
    const node = { id: "17", title: "a", url: "https://a.example/" };

    const first = convertBookmark(node as chrome.bookmarks.BookmarkTreeNode);
    const second = convertBookmark(node as chrome.bookmarks.BookmarkTreeNode);

    expect(first.id).toBe("bookmark-17");
    expect(second.id).toBe(first.id);
  });
});
