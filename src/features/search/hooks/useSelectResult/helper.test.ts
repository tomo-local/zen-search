import { describe, expect, it } from "vitest";
import type { Kind, Result } from "@/services/result/types";
import { planSelect, planUsageRecord, shouldCloseView } from "./helper";

describe("planSelect", () => {
  it("switches to the tab and closes the view for a tab result", () => {
    expect(planSelect("Tab", "foreground")).toEqual({
      action: "switchTab",
      closeView: true,
    });
  });

  it("ignores modifier keys on a tab result and still switches to the tab", () => {
    for (const disposition of [
      "background",
      "newWindow",
      "currentTab",
    ] as const) {
      expect(planSelect("Tab", disposition)).toEqual({
        action: "switchTab",
        closeView: true,
      });
    }
  });

  it("restores a recently closed tab or window regardless of modifier keys", () => {
    for (const disposition of [
      "foreground",
      "background",
      "newWindow",
      "currentTab",
    ] as const) {
      expect(planSelect("Session", disposition)).toEqual({
        action: "restoreSession",
        closeView: true,
      });
    }
  });

  it("opens a new foreground tab and closes the view without modifiers", () => {
    expect(planSelect("Bookmark", "foreground")).toEqual({
      action: "open",
      disposition: "foreground",
      closeView: true,
    });
  });

  it("opens a background tab and keeps the view open", () => {
    expect(planSelect("History", "background")).toEqual({
      action: "open",
      disposition: "background",
      closeView: false,
    });
  });

  it("opens in a new window or the current tab and closes the view", () => {
    expect(planSelect("Suggestion", "newWindow")).toEqual({
      action: "open",
      disposition: "newWindow",
      closeView: true,
    });
    expect(planSelect("Bookmark", "currentTab")).toEqual({
      action: "open",
      disposition: "currentTab",
      closeView: true,
    });
  });
});

describe("planSelect for a calculation result", () => {
  it("copies the value without modifiers", () => {
    expect(planSelect("Action.Calculation", "foreground")).toEqual({
      action: "copy",
    });
  });

  it("searches the expression with the modifier's disposition", () => {
    expect(planSelect("Action.Calculation", "background")).toEqual({
      action: "open",
      disposition: "background",
      closeView: false,
    });
    expect(planSelect("Action.Calculation", "newWindow")).toEqual({
      action: "open",
      disposition: "newWindow",
      closeView: true,
    });
    expect(planSelect("Action.Calculation", "currentTab")).toEqual({
      action: "open",
      disposition: "currentTab",
      closeView: true,
    });
  });
});

describe("planSelect for an open-url result", () => {
  it("opens the URL in a new foreground tab and closes the view without modifiers", () => {
    expect(planSelect("Action.OpenUrl", "foreground")).toEqual({
      action: "open",
      disposition: "foreground",
      closeView: true,
    });
  });

  it("follows the modifier's disposition", () => {
    expect(planSelect("Action.OpenUrl", "background")).toEqual({
      action: "open",
      disposition: "background",
      closeView: false,
    });
    expect(planSelect("Action.OpenUrl", "newWindow")).toEqual({
      action: "open",
      disposition: "newWindow",
      closeView: true,
    });
    expect(planSelect("Action.OpenUrl", "currentTab")).toEqual({
      action: "open",
      disposition: "currentTab",
      closeView: true,
    });
  });
});

describe("planUsageRecord", () => {
  const result = (type: Kind, data: object = {}): Result<Kind> =>
    ({
      id: `${type}-1`,
      type,
      title: "Page",
      url: "https://example.com/page",
      data,
    }) as unknown as Result<Kind>;

  it("records tabs, bookmarks and history entries by URL", () => {
    expect(planUsageRecord(result("Tab", { incognito: false }))).toEqual({
      url: "https://example.com/page",
      incognito: false,
    });
    expect(planUsageRecord(result("Bookmark"))).toEqual({
      url: "https://example.com/page",
    });
    expect(planUsageRecord(result("History"))).toEqual({
      url: "https://example.com/page",
    });
  });

  it("marks an incognito tab so that it is not recorded", () => {
    expect(planUsageRecord(result("Tab", { incognito: true }))).toEqual({
      url: "https://example.com/page",
      incognito: true,
    });
  });

  it("does not record suggestions, actions or recently closed tabs", () => {
    expect(planUsageRecord(result("Suggestion"))).toBeNull();
    expect(planUsageRecord(result("Action.Calculation"))).toBeNull();
    expect(planUsageRecord(result("Session"))).toBeNull();
    expect(planUsageRecord(result("Action.OpenUrl"))).toBeNull();
  });
});

describe("shouldCloseView", () => {
  it("closes the popup when the selection asks to close", () => {
    expect(shouldCloseView(false, true)).toBe(true);
  });

  it("keeps the popup open when the selection does not ask to close, such as a background tab", () => {
    expect(shouldCloseView(false, false)).toBe(false);
  });

  it("keeps the side panel open after any selection", () => {
    expect(shouldCloseView(true, true)).toBe(false);
    expect(shouldCloseView(true, false)).toBe(false);
  });
});
