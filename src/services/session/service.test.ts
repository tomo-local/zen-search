import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionService } from "./service";

const getRecentlyClosed = vi.fn();
const restore = vi.fn();

const closedTab = (
  sessionId: string | undefined,
  lastModified: number,
  overrides: Partial<chrome.tabs.Tab> = {},
): chrome.sessions.Session => ({
  lastModified,
  tab: {
    sessionId,
    title: `Tab ${sessionId}`,
    url: `https://example.com/${sessionId}`,
    favIconUrl: `https://example.com/${sessionId}.ico`,
    ...overrides,
  } as chrome.tabs.Tab,
});

const closedWindow = (
  sessionId: string,
  lastModified: number,
  tabs: Partial<chrome.tabs.Tab>[],
): chrome.sessions.Session => ({
  lastModified,
  window: {
    sessionId,
    tabs: tabs as chrome.tabs.Tab[],
  } as chrome.windows.Window,
});

describe("sessionService", () => {
  beforeEach(() => {
    vi.stubGlobal("chrome", {
      sessions: { getRecentlyClosed, restore },
      runtime: { getURL: (path: string) => `chrome-extension://test${path}` },
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    getRecentlyClosed.mockReset();
    restore.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("query", () => {
    it("converts a closed tab into a Session result with an id derived from its sessionId", async () => {
      getRecentlyClosed.mockResolvedValue([closedTab("10", 100)]);

      const results = await sessionService.query({});

      expect(results).toEqual([
        {
          id: "session:10",
          type: "Session",
          title: "Tab 10",
          url: "https://example.com/10",
          data: {
            sessionId: "10",
            kind: "tab",
            title: "Tab 10",
            url: "https://example.com/10",
            favIconUrl:
              "chrome-extension://test/_favicon/?pageUrl=https%3A%2F%2Fexample.com%2F10&size=32",
            lastModified: 100,
            tabCount: 1,
          },
        },
      ]);
    });

    it("returns the same ids when queried twice", async () => {
      getRecentlyClosed.mockResolvedValue([
        closedTab("1", 100),
        closedWindow("2", 200, [{ title: "A", url: "https://a.example/" }]),
      ]);

      const first = await sessionService.query({});
      const second = await sessionService.query({});

      expect(first.map((r) => r.id)).toEqual(second.map((r) => r.id));
    });

    it("joins every tab title of a closed window so any of them can match", async () => {
      getRecentlyClosed.mockResolvedValue([
        closedWindow("5", 100, [
          { title: "First", url: "https://first.example/" },
          {
            title: "Second",
            url: "https://second.example/",
            active: true,
            favIconUrl: "https://second.example/icon.png",
          },
        ]),
      ]);

      const results = await sessionService.query({});

      // 開いていたタブの URL・アイコンを代表にする
      expect(results).toEqual([
        expect.objectContaining({
          id: "session:5",
          title: "First / Second",
          url: "https://second.example/",
          data: expect.objectContaining({
            kind: "window",
            tabCount: 2,
            favIconUrl:
              "chrome-extension://test/_favicon/?pageUrl=https%3A%2F%2Fsecond.example%2F&size=32",
          }),
        }),
      ]);
    });

    it("falls back to the url when a closed tab has no title", async () => {
      getRecentlyClosed.mockResolvedValue([closedTab("3", 100, { title: "" })]);

      const results = await sessionService.query({});

      expect(results.map((r) => r.title)).toEqual(["https://example.com/3"]);
    });

    it("skips entries without a sessionId because they cannot be restored", async () => {
      getRecentlyClosed.mockResolvedValue([
        closedTab(undefined, 100),
        closedTab("4", 50),
      ]);

      const results = await sessionService.query({});

      expect(results.map((r) => r.id)).toEqual(["session:4"]);
    });

    it("sorts by most recently closed first", async () => {
      getRecentlyClosed.mockResolvedValue([
        closedTab("old", 100),
        closedTab("new", 300),
        closedTab("mid", 200),
      ]);

      const results = await sessionService.query({});

      expect(results.map((r) => r.data.sessionId)).toEqual([
        "new",
        "mid",
        "old",
      ]);
    });

    it("limits the results to the requested count", async () => {
      getRecentlyClosed.mockResolvedValue([
        closedTab("1", 300),
        closedTab("2", 200),
        closedTab("3", 100),
      ]);

      const results = await sessionService.query({ option: { count: 2 } });

      expect(results.map((r) => r.data.sessionId)).toEqual(["1", "2"]);
    });

    it("throws a SessionServiceError when the API fails", async () => {
      getRecentlyClosed.mockRejectedValue(new Error("boom"));

      await expect(sessionService.query({})).rejects.toMatchObject({
        code: "SESSION_SERVICE_ERROR",
      });
    });
  });

  describe("restore", () => {
    it("restores the session with the given sessionId", async () => {
      restore.mockResolvedValue({});

      await sessionService.restore({ sessionId: "42" });

      expect(restore).toHaveBeenCalledWith("42");
    });

    it("throws a SessionServiceError when the API fails", async () => {
      restore.mockRejectedValue(new Error("No session"));

      await expect(
        sessionService.restore({ sessionId: "42" }),
      ).rejects.toMatchObject({ code: "SESSION_SERVICE_ERROR" });
    });
  });
});
