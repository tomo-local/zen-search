import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/lib/i18n", () => ({
  i18n: {
    t: (key: string, count: number) => `${key}:${count}`,
  },
}));

const { windowService } = await import("./service");

const getAll = vi.fn();
const getLastFocused = vi.fn();

const tab = (
  id: number,
  overrides: Partial<chrome.tabs.Tab> = {},
): chrome.tabs.Tab =>
  ({
    id,
    title: `Tab ${id}`,
    url: `https://t${id}.test/`,
    active: false,
    lastAccessed: id,
    ...overrides,
  }) as chrome.tabs.Tab;

const window = (id: number, tabs: chrome.tabs.Tab[]): chrome.windows.Window =>
  ({ id, tabs }) as chrome.windows.Window;

describe("windowService", () => {
  beforeEach(() => {
    vi.stubGlobal("chrome", {
      windows: { getAll, getLastFocused },
      runtime: { getURL: (path: string) => `chrome-extension://test${path}` },
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    getLastFocused.mockResolvedValue({ id: 1 });
  });

  afterEach(() => {
    getAll.mockReset();
    getLastFocused.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads only normal windows with their tabs", async () => {
    getAll.mockResolvedValue([]);

    await windowService.query({});

    expect(getAll).toHaveBeenCalledWith({
      populate: true,
      windowTypes: ["normal"],
    });
  });

  it("names a window by its active tab and the number of other tabs", async () => {
    getAll.mockResolvedValue([
      window(2, [tab(1), tab(2, { active: true, title: "GitHub" }), tab(3)]),
    ]);

    const [result] = await windowService.query({});

    expect(result).toMatchObject({
      id: "window-2",
      type: "Window",
      title: "GitHub windows.others:2",
      url: "https://t2.test/",
      data: { id: 2, activeTabId: 2, activeTabTitle: "GitHub", tabCount: 3 },
    });
  });

  it("keeps a title containing the plural separator out of the translation", async () => {
    getAll.mockResolvedValue([
      window(2, [tab(1, { active: true, title: "Array | MDN" }), tab(2)]),
    ]);

    const [result] = await windowService.query({});

    expect(result?.title).toBe("Array | MDN windows.others:1");
  });

  it("uses only the active tab title for a window with one tab", async () => {
    getAll.mockResolvedValue([window(2, [tab(5, { active: true })])]);

    const [result] = await windowService.query({});

    expect(result?.title).toBe("Tab 5");
  });

  it("numbers windows by creation order and lists the most recently used first with the current window last", async () => {
    getLastFocused.mockResolvedValue({ id: 3 });
    getAll.mockResolvedValue([
      window(5, [tab(1, { active: true, lastAccessed: 10 })]),
      window(3, [tab(2, { active: true, lastAccessed: 30 })]),
      window(8, [tab(3, { active: true, lastAccessed: 20 })]),
    ]);

    const results = await windowService.query({});

    expect(
      results.map((r) => [r.data.id, r.data.number, r.data.current]),
    ).toEqual([
      [8, 3, false],
      [5, 2, false],
      [3, 1, true],
    ]);
  });

  it("skips a window without tabs", async () => {
    getAll.mockResolvedValue([window(1, [])]);

    expect(await windowService.query({})).toEqual([]);
  });

  it("still lists windows when the last focused window cannot be read", async () => {
    getLastFocused.mockRejectedValue(new Error("no window"));
    getAll.mockResolvedValue([window(1, [tab(1, { active: true })])]);

    const results = await windowService.query({});

    expect(results.map((r) => r.data.current)).toEqual([false]);
  });

  it("throws a service error when the windows cannot be read", async () => {
    getAll.mockRejectedValue(new Error("boom"));

    await expect(windowService.query({})).rejects.toThrow(
      "Failed to query windows",
    );
  });
});
