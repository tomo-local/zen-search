import { describe, expect, it } from "vitest";
import {
  clampIndex,
  getEnterAction,
  getOpenDisposition,
  indexAfterRemoval,
  isCloseTabKey,
  isListNavigationKey,
} from "./helper";

const key = (overrides: Partial<Parameters<typeof isCloseTabKey>[0]> = {}) => ({
  key: "Delete",
  shiftKey: true,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
  ...overrides,
});

describe("isCloseTabKey", () => {
  it("matches Shift+Delete", () => {
    expect(isCloseTabKey(key())).toBe(true);
  });

  it("does not match Delete without Shift", () => {
    expect(isCloseTabKey(key({ shiftKey: false }))).toBe(false);
  });

  it("does not match Backspace so that text editing keys keep working", () => {
    expect(isCloseTabKey(key({ key: "Backspace" }))).toBe(false);
    expect(
      isCloseTabKey(key({ key: "Backspace", metaKey: true, shiftKey: false })),
    ).toBe(false);
    expect(
      isCloseTabKey(key({ key: "Backspace", ctrlKey: true, shiftKey: false })),
    ).toBe(false);
  });

  it("does not match when other modifiers are held", () => {
    expect(isCloseTabKey(key({ ctrlKey: true }))).toBe(false);
    expect(isCloseTabKey(key({ altKey: true }))).toBe(false);
    expect(isCloseTabKey(key({ metaKey: true }))).toBe(false);
  });

  it("ignores key repeat so that holding the key does not close tabs one after another", () => {
    expect(isCloseTabKey(key({ repeat: true }))).toBe(false);
  });
});

describe("indexAfterRemoval", () => {
  it("keeps the same index when the selected row is removed", () => {
    expect(indexAfterRemoval(2, 2, 4)).toBe(2);
  });

  it("moves to the previous row when the last row is removed", () => {
    expect(indexAfterRemoval(4, 4, 4)).toBe(3);
  });

  it("follows the selected row when a row above it is removed", () => {
    expect(indexAfterRemoval(3, 1, 4)).toBe(2);
  });

  it("keeps the index when a row below the selection is removed", () => {
    expect(indexAfterRemoval(1, 3, 4)).toBe(1);
  });

  it("returns 0 when no rows remain", () => {
    expect(indexAfterRemoval(0, 0, 0)).toBe(0);
  });
});

describe("getOpenDisposition", () => {
  const mods = (
    overrides: Partial<Parameters<typeof getOpenDisposition>[0]> = {},
  ) => ({
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...overrides,
  });

  it("opens in a new foreground tab without modifiers", () => {
    expect(getOpenDisposition(mods(), true)).toBe("foreground");
    expect(getOpenDisposition(mods(), false)).toBe("foreground");
  });

  it("opens in a background tab with Cmd on Mac", () => {
    expect(getOpenDisposition(mods({ metaKey: true }), true)).toBe(
      "background",
    );
  });

  it("opens in a background tab with Ctrl on other platforms", () => {
    expect(getOpenDisposition(mods({ ctrlKey: true }), false)).toBe(
      "background",
    );
  });

  it("ignores Ctrl on Mac and the Meta key on other platforms", () => {
    expect(getOpenDisposition(mods({ ctrlKey: true }), true)).toBe(
      "foreground",
    );
    expect(getOpenDisposition(mods({ metaKey: true }), false)).toBe(
      "foreground",
    );
  });

  it("opens in a new window with Shift", () => {
    expect(getOpenDisposition(mods({ shiftKey: true }), true)).toBe(
      "newWindow",
    );
  });

  it("opens in the current tab with Alt", () => {
    expect(getOpenDisposition(mods({ altKey: true }), false)).toBe(
      "currentTab",
    );
  });

  it("opens in a background tab on middle click", () => {
    expect(getOpenDisposition(mods({ button: 1 }), true)).toBe("background");
  });

  it("treats a plain left click like Enter without modifiers", () => {
    expect(getOpenDisposition(mods({ button: 0 }), true)).toBe("foreground");
    expect(getOpenDisposition(mods({ button: 0, metaKey: true }), true)).toBe(
      "background",
    );
  });

  it("prefers background over new window over current tab when modifiers are combined", () => {
    expect(
      getOpenDisposition(
        mods({ metaKey: true, shiftKey: true, altKey: true }),
        true,
      ),
    ).toBe("background");
    expect(
      getOpenDisposition(mods({ shiftKey: true, altKey: true }), true),
    ).toBe("newWindow");
  });
});

describe("clampIndex", () => {
  it("keeps the index when it is within the results", () => {
    expect(clampIndex(2, 5)).toBe(2);
  });

  it("moves to the last row when the results shrink below the selection", () => {
    expect(clampIndex(7, 3)).toBe(2);
  });

  it("returns 0 when there are no results", () => {
    expect(clampIndex(4, 0)).toBe(0);
  });

  it("does not go below 0", () => {
    expect(clampIndex(-1, 3)).toBe(0);
  });
});

describe("getEnterAction", () => {
  it("retries the search when it has failed", () => {
    expect(getEnterAction(true, false)).toBe("retry");
  });

  it("retries instead of opening a result when the search has failed", () => {
    expect(getEnterAction(true, true)).toBe("retry");
  });

  it("opens the selected result when the search has not failed", () => {
    expect(getEnterAction(false, true)).toBe("select");
  });

  it("does nothing when there is no result and no error", () => {
    expect(getEnterAction(false, false)).toBe("none");
  });
});

describe("isListNavigationKey", () => {
  const nav = (
    overrides: Partial<Parameters<typeof isListNavigationKey>[0]> = {},
  ) => ({
    key: "n",
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    ...overrides,
  });

  it.each(["n", "p"])("routes Ctrl+%s to the list", (key) => {
    expect(isListNavigationKey(nav({ key, ctrlKey: true }))).toBe(true);
  });

  it.each(["n", "p"])("leaves %s without Ctrl to the input", (key) => {
    expect(isListNavigationKey(nav({ key }))).toBe(false);
  });

  it("does not route Ctrl+N with other modifiers", () => {
    expect(
      isListNavigationKey(nav({ ctrlKey: true, shiftKey: true, key: "N" })),
    ).toBe(false);
    expect(isListNavigationKey(nav({ ctrlKey: true, metaKey: true }))).toBe(
      false,
    );
    expect(isListNavigationKey(nav({ ctrlKey: true, altKey: true }))).toBe(
      false,
    );
  });

  it.each(["PageUp", "PageDown"])("routes %s to the list", (key) => {
    expect(isListNavigationKey(nav({ key }))).toBe(true);
  });

  it.each(["Home", "End"])(
    "leaves %s to the input so the caret can move",
    (key) => {
      expect(isListNavigationKey(nav({ key }))).toBe(false);
    },
  );
});
