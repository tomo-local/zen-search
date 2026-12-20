import { describe, expect, it } from "vitest";
import { isImeComposing } from "./keyboard";

describe("isImeComposing", () => {
  it("treats a key pressed while composing as part of IME input", () => {
    expect(isImeComposing({ isComposing: true, keyCode: 27 })).toBe(true);
  });

  it("treats keyCode 229 as IME input even when isComposing is false", () => {
    // compositionend のあとに確定キーの keydown が届く環境への対策
    expect(isImeComposing({ isComposing: false, keyCode: 229 })).toBe(true);
  });

  it("does not treat a plain Escape as IME input", () => {
    expect(isImeComposing({ isComposing: false, keyCode: 27 })).toBe(false);
  });

  it("does not treat a plain Tab as IME input", () => {
    expect(isImeComposing({ isComposing: false, keyCode: 9 })).toBe(false);
  });
});
