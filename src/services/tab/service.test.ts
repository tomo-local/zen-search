import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tabService } from "./service";
import { isOpenDisposition } from "./types";

describe("tabService.create", () => {
  const tabsCreate = vi.fn();
  const tabsUpdate = vi.fn();
  const tabsQuery = vi.fn();
  const windowsCreate = vi.fn();

  beforeEach(() => {
    // chrome API は mock に差し替え、呼ばれ方だけを確かめる
    vi.stubGlobal("chrome", {
      tabs: { create: tabsCreate, update: tabsUpdate, query: tabsQuery },
      windows: { create: windowsCreate },
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
  });

  it("opens a new foreground tab when no disposition is given", async () => {
    await tabService.create({ url: "https://example.com" });

    expect(tabsCreate).toHaveBeenCalledWith({ url: "https://example.com" });
    expect(windowsCreate).not.toHaveBeenCalled();
    expect(tabsUpdate).not.toHaveBeenCalled();
  });

  it("opens a new inactive tab for background", async () => {
    await tabService.create({
      url: "https://example.com",
      disposition: "background",
    });

    expect(tabsCreate).toHaveBeenCalledWith({
      url: "https://example.com",
      active: false,
    });
  });

  it("opens a new focused window for newWindow", async () => {
    await tabService.create({
      url: "https://example.com",
      disposition: "newWindow",
    });

    expect(windowsCreate).toHaveBeenCalledWith({
      url: "https://example.com",
      focused: true,
    });
    expect(tabsCreate).not.toHaveBeenCalled();
  });

  it("navigates the active tab of the last focused window for currentTab", async () => {
    tabsQuery.mockResolvedValue([{ id: 42 }]);

    await tabService.create({
      url: "https://example.com",
      disposition: "currentTab",
    });

    expect(tabsQuery).toHaveBeenCalledWith({
      active: true,
      lastFocusedWindow: true,
    });
    expect(tabsUpdate).toHaveBeenCalledWith(42, { url: "https://example.com" });
    expect(tabsCreate).not.toHaveBeenCalled();
  });

  it("falls back to a new tab for currentTab when no active tab is found", async () => {
    tabsQuery.mockResolvedValue([]);

    await tabService.create({
      url: "https://example.com",
      disposition: "currentTab",
    });

    expect(tabsUpdate).not.toHaveBeenCalled();
    expect(tabsCreate).toHaveBeenCalledWith({ url: "https://example.com" });
  });

  it("throws a TabServiceError when the Chrome API fails", async () => {
    windowsCreate.mockRejectedValue(new Error("boom"));

    await expect(
      tabService.create({
        url: "https://example.com",
        disposition: "newWindow",
      }),
    ).rejects.toMatchObject({ code: "TAB_SERVICE_ERROR" });
  });
});

describe("isOpenDisposition", () => {
  it("accepts the known dispositions", () => {
    for (const value of [
      "foreground",
      "background",
      "newWindow",
      "currentTab",
    ]) {
      expect(isOpenDisposition(value)).toBe(true);
    }
  });

  it("rejects unknown values", () => {
    expect(isOpenDisposition("popup")).toBe(false);
    expect(isOpenDisposition(undefined)).toBe(false);
    expect(isOpenDisposition(1)).toBe(false);
  });
});

describe("tabService windows and bulk actions", () => {
  const getAll = vi.fn();
  const getLastFocused = vi.fn();
  const remove = vi.fn();
  const move = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("chrome", {
      tabs: { remove, move },
      windows: { getAll, getLastFocused },
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns the normal windows with tabs in tab order and the last focused normal window", async () => {
    getAll.mockResolvedValue([
      {
        id: 1,
        incognito: false,
        tabs: [
          { id: 11, index: 1 },
          { id: 10, index: 0 },
        ],
      },
      { id: undefined, incognito: false, tabs: [] },
    ]);
    getLastFocused.mockResolvedValue({ id: 1 });

    const result = await tabService.getWindows();

    expect(getAll).toHaveBeenCalledWith({
      populate: true,
      windowTypes: ["normal"],
    });
    expect(getLastFocused).toHaveBeenCalledWith({ windowTypes: ["normal"] });
    expect(result).toEqual({
      windows: [
        {
          id: 1,
          incognito: false,
          tabs: [
            { id: 10, index: 0 },
            { id: 11, index: 1 },
          ],
        },
      ],
      currentWindowId: 1,
    });
  });

  it("has no current window when no normal window was focused", async () => {
    getAll.mockResolvedValue([]);
    getLastFocused.mockRejectedValue(new Error("No last-focused window"));

    expect(await tabService.getWindows()).toEqual({
      windows: [],
      currentWindowId: undefined,
    });
  });

  it("closes several tabs at once and does nothing for an empty list", async () => {
    await tabService.removeMany({ tabIds: [] });
    expect(remove).not.toHaveBeenCalled();

    await tabService.removeMany({ tabIds: [1, 2] });
    expect(remove).toHaveBeenCalledWith([1, 2]);
  });

  it("moves several tabs at once and does nothing for an empty list", async () => {
    await tabService.move({ tabIds: [], windowId: 1, index: -1 });
    expect(move).not.toHaveBeenCalled();

    await tabService.move({ tabIds: [3, 4], windowId: 1, index: 2 });
    expect(move).toHaveBeenCalledWith([3, 4], { windowId: 1, index: 2 });
  });

  it("wraps a failure to close tabs", async () => {
    remove.mockRejectedValue(new Error("boom"));

    await expect(tabService.removeMany({ tabIds: [1] })).rejects.toThrow(
      "Failed to remove tabs",
    );
  });
});

describe("tabService actions on selected tabs", () => {
  const tabs = {
    update: vi.fn(),
    duplicate: vi.fn(),
    reload: vi.fn(),
  };
  const windows = { create: vi.fn() };

  beforeEach(() => {
    vi.stubGlobal("chrome", { tabs, windows });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("pins every given tab", async () => {
    await tabService.setPinned({ tabIds: [1, 2], pinned: true });

    expect(tabs.update).toHaveBeenCalledWith(1, { pinned: true });
    expect(tabs.update).toHaveBeenCalledWith(2, { pinned: true });
  });

  it("unmutes every given tab", async () => {
    await tabService.setMuted({ tabIds: [3], muted: false });

    expect(tabs.update).toHaveBeenCalledWith(3, { muted: false });
  });

  it("duplicates the tabs one after another in the given order", async () => {
    await tabService.duplicate({ tabIds: [5, 4] });

    expect(tabs.duplicate.mock.calls).toEqual([[5], [4]]);
  });

  it("reloads every given tab", async () => {
    await tabService.reload({ tabIds: [1, 2] });

    expect(tabs.reload).toHaveBeenCalledWith(1);
    expect(tabs.reload).toHaveBeenCalledWith(2);
  });

  it("rejects when no tabs are given", async () => {
    await expect(tabService.reload({ tabIds: [] })).rejects.toMatchObject({
      code: "TAB_SERVICE_ERROR",
    });
    expect(tabs.reload).not.toHaveBeenCalled();
  });

  it("moves a tab into a new focused window and returns its id", async () => {
    windows.create.mockResolvedValue({ id: 77 });

    await expect(tabService.createWindowWithTab({ tabId: 1 })).resolves.toBe(
      77,
    );
    expect(windows.create).toHaveBeenCalledWith({ tabId: 1, focused: true });
  });

  it("throws a TabServiceError when the window cannot be created", async () => {
    windows.create.mockRejectedValue(new Error("boom"));

    await expect(
      tabService.createWindowWithTab({ tabId: 1 }),
    ).rejects.toMatchObject({ code: "TAB_SERVICE_ERROR" });
  });
});
