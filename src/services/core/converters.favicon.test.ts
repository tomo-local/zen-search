import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertBookmark } from "@/services/bookmark/converter";
import { convertItemToHistory } from "@/services/history/converter";
import { convertSuggestions } from "@/services/suggestion/converter";
import { convertTabToData } from "@/services/tab/converter";

const faviconOf = (pageUrl: string) =>
  `chrome-extension://abc/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=32`;

beforeEach(() => {
  vi.stubGlobal("chrome", {
    runtime: { getURL: (path: string) => `chrome-extension://abc${path}` },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("convertBookmark favicon", () => {
  it("uses the _favicon URL of the bookmarked page", () => {
    const result = convertBookmark({
      id: "1",
      title: "Example",
      url: "https://example.com/page",
    } as chrome.bookmarks.BookmarkTreeNode);
    expect(result.data.favIconUrl).toBe(faviconOf("https://example.com/page"));
  });

  it("has no favicon for a folder without URL", () => {
    const result = convertBookmark({
      id: "1",
      title: "Folder",
    } as chrome.bookmarks.BookmarkTreeNode);
    expect(result.data.favIconUrl).toBeUndefined();
  });
});

describe("convertItemToHistory favicon", () => {
  it("uses the _favicon URL of the visited page", () => {
    const result = convertItemToHistory({
      id: "1",
      url: "https://example.com/visited",
    });
    expect(result.data.favIconUrl).toBe(
      faviconOf("https://example.com/visited"),
    );
  });

  it("has no favicon for an internal page", () => {
    const result = convertItemToHistory({ id: "1", url: "chrome://history" });
    expect(result.data.favIconUrl).toBeUndefined();
  });
});

describe("convertTabToData favicon", () => {
  const baseTab = {
    id: 1,
    index: 0,
    windowId: 1,
    highlighted: false,
    active: false,
    pinned: false,
    incognito: false,
  } as chrome.tabs.Tab;

  it("replaces the site's own favicon URL with the _favicon URL", () => {
    const result = convertTabToData({
      ...baseTab,
      url: "https://example.com/tab",
      favIconUrl: "https://example.com/favicon.ico",
    });
    expect(result.data.favIconUrl).toBe(faviconOf("https://example.com/tab"));
  });

  it("has no favicon when the tab reports none", () => {
    const result = convertTabToData({
      ...baseTab,
      url: "https://example.com/tab",
    });
    expect(result.data.favIconUrl).toBeUndefined();
  });

  it("has no favicon for an internal page", () => {
    const result = convertTabToData({
      ...baseTab,
      url: "chrome://settings",
      favIconUrl: "chrome://theme/IDR_SETTINGS_FAVICON",
    });
    expect(result.data.favIconUrl).toBeUndefined();
  });
});

describe("convertSuggestions favicon", () => {
  it("has no favicon for a search query so the bundled engine icon is shown", () => {
    const result = convertSuggestions("hello", "hello", "bing");
    expect(result.data.favIconUrl).toBeUndefined();
  });

  it("uses the _favicon URL of the page when the query is a URL", () => {
    const result = convertSuggestions(
      "https://example.com/x",
      "https://example.com/x",
      "google",
    );
    expect(result.data.favIconUrl).toBe(faviconOf("https://example.com/x"));
  });
});
