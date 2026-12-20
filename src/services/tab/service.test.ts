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
