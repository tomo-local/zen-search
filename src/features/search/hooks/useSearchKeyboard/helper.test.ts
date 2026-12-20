import { describe, expect, it } from "vitest";
import { indexAfterRemoval, isCloseTabKey } from "./helper";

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
