import { describe, expect, it } from "vitest";
import { isEditableTarget, shouldHandleHelpKey } from "./helper";

// テスト環境は node なので、DOM 要素は判定に使うプロパティだけを持つ物で代用する
const asTarget = (props: Partial<HTMLElement>) =>
  props as unknown as EventTarget;

const keyEvent = (
  overrides: Partial<Parameters<typeof shouldHandleHelpKey>[0]> = {},
) => ({
  key: "?",
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  isComposing: false,
  target: asTarget({ tagName: "BODY", isContentEditable: false }),
  ...overrides,
});

describe("isEditableTarget", () => {
  it.each(["INPUT", "TEXTAREA", "SELECT"])("treats %s as editable", (tag) => {
    expect(
      isEditableTarget(asTarget({ tagName: tag, isContentEditable: false })),
    ).toBe(true);
  });

  it("treats a contenteditable element as editable", () => {
    expect(
      isEditableTarget(asTarget({ tagName: "DIV", isContentEditable: true })),
    ).toBe(true);
  });

  it("does not treat other elements as editable", () => {
    expect(
      isEditableTarget(
        asTarget({ tagName: "BUTTON", isContentEditable: false }),
      ),
    ).toBe(false);
  });

  it("does not treat a missing target as editable", () => {
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe("shouldHandleHelpKey", () => {
  it("handles the help key pressed outside an input", () => {
    expect(shouldHandleHelpKey(keyEvent(), "?")).toBe(true);
  });

  it("ignores the help key typed in the search input so that it can be entered", () => {
    const event = keyEvent({
      target: asTarget({ tagName: "INPUT", isContentEditable: false }),
    });
    expect(shouldHandleHelpKey(event, "?")).toBe(false);
  });

  it("ignores the help key typed in a contenteditable element", () => {
    const event = keyEvent({
      target: asTarget({ tagName: "DIV", isContentEditable: true }),
    });
    expect(shouldHandleHelpKey(event, "?")).toBe(false);
  });

  it("ignores the help key during IME composition", () => {
    expect(shouldHandleHelpKey(keyEvent({ isComposing: true }), "?")).toBe(
      false,
    );
  });

  it.each(["ctrlKey", "metaKey", "altKey"] as const)(
    "ignores the help key pressed with %s",
    (modifier) => {
      expect(shouldHandleHelpKey(keyEvent({ [modifier]: true }), "?")).toBe(
        false,
      );
    },
  );

  it("ignores keys other than the help key", () => {
    expect(shouldHandleHelpKey(keyEvent({ key: "a" }), "?")).toBe(false);
  });
});
