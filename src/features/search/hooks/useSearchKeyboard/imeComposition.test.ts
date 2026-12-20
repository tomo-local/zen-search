import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import useEscapeKey from "./useEscapeKey";
import useSubmitKey from "./useSubmitKey";

// jsdom を入れずに hook を呼ぶため、サーバー描画の中で hook の戻り値を取り出す
function renderHook<T>(useHook: () => T): T {
  let result: T | undefined;
  const Probe = () => {
    result = useHook();
    return null;
  };
  renderToString(createElement(Probe));
  return result as T;
}

function keyEvent(
  key: string,
  native: { isComposing?: boolean; keyCode?: number } = {},
) {
  const event = {
    key,
    nativeEvent: { isComposing: false, keyCode: 0, ...native },
    preventDefault: vi.fn(),
  };
  return event as unknown as React.KeyboardEvent & {
    preventDefault: ReturnType<typeof vi.fn>;
  };
}

describe("useEscapeKey", () => {
  it("closes on Escape when not composing", () => {
    const onEscape = vi.fn();
    const { handleEscapeKey } = renderHook(() => useEscapeKey({ onEscape }));
    const e = keyEvent("Escape", { keyCode: 27 });

    handleEscapeKey(e);

    expect(onEscape).toHaveBeenCalledOnce();
    expect(e.preventDefault).toHaveBeenCalledOnce();
  });

  it("leaves Escape to the IME while composing so the conversion can be cancelled", () => {
    const onEscape = vi.fn();
    const { handleEscapeKey } = renderHook(() => useEscapeKey({ onEscape }));
    const e = keyEvent("Escape", { isComposing: true, keyCode: 229 });

    handleEscapeKey(e);

    expect(onEscape).not.toHaveBeenCalled();
    expect(e.preventDefault).not.toHaveBeenCalled();
  });

  it("leaves Escape to the IME when only keyCode 229 marks the composition", () => {
    const onEscape = vi.fn();
    const { handleEscapeKey } = renderHook(() => useEscapeKey({ onEscape }));
    const e = keyEvent("Escape", { keyCode: 229 });

    handleEscapeKey(e);

    expect(onEscape).not.toHaveBeenCalled();
    expect(e.preventDefault).not.toHaveBeenCalled();
  });
});

describe("useSubmitKey Tab handling", () => {
  const setup = (isComposing: boolean) => {
    const onTab = vi.fn();
    const { handleTabKey } = renderHook(() =>
      useSubmitKey(
        {
          results: [],
          selectedIndex: 0,
          isComposing,
          onSelect: vi.fn(),
          onTab,
        },
        { disableOnComposing: true },
      ),
    );
    return { onTab, handleTabKey };
  };

  it("completes the suggestion on Tab when not composing", () => {
    const { onTab, handleTabKey } = setup(false);
    const e = keyEvent("Tab", { keyCode: 9 });

    handleTabKey(e);

    expect(onTab).toHaveBeenCalledOnce();
    expect(e.preventDefault).toHaveBeenCalledOnce();
  });

  it("does not prevent the default Tab while the IME is composing", () => {
    const { onTab, handleTabKey } = setup(false);
    const e = keyEvent("Tab", { isComposing: true, keyCode: 229 });

    handleTabKey(e);

    expect(onTab).not.toHaveBeenCalled();
    expect(e.preventDefault).not.toHaveBeenCalled();
  });

  it("does not prevent the default Tab while the composition state is set", () => {
    const { onTab, handleTabKey } = setup(true);
    const e = keyEvent("Tab", { keyCode: 9 });

    handleTabKey(e);

    expect(onTab).not.toHaveBeenCalled();
    expect(e.preventDefault).not.toHaveBeenCalled();
  });
});
