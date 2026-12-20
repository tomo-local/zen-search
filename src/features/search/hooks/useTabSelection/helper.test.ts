import { describe, expect, it } from "vitest";
import type { Kind, Result } from "@/services/result/types";
import {
  EMPTY_TAB_SELECTION,
  extendTabSelection,
  indexAfterRemovingRows,
  releaseAnchor,
  selectedTabResults,
  selectionStepOf,
} from "./helper";

const tab = (id: number): Result<Kind> =>
  ({
    id: `tab-${id}`,
    type: "Tab",
    title: `Tab ${id}`,
    url: `https://${id}.test/`,
    data: { id },
  }) as unknown as Result<Kind>;

const bookmark = (id: number): Result<Kind> =>
  ({
    id: `bookmark-${id}`,
    type: "Bookmark",
    title: `Bookmark ${id}`,
    url: `https://b${id}.test/`,
    data: { id: String(id) },
  }) as unknown as Result<Kind>;

// 0: tab1, 1: tab2, 2: bookmark, 3: tab3, 4: tab4
const results = [tab(1), tab(2), bookmark(9), tab(3), tab(4)];

describe("selectionStepOf", () => {
  const key = (overrides: Partial<Parameters<typeof selectionStepOf>[0]>) => ({
    key: "ArrowDown",
    shiftKey: true,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...overrides,
  });

  it("extends down with Shift+ArrowDown and up with Shift+ArrowUp", () => {
    expect(selectionStepOf(key({}))).toBe(1);
    expect(selectionStepOf(key({ key: "ArrowUp" }))).toBe(-1);
  });

  it("does not extend without Shift or with other modifiers", () => {
    expect(selectionStepOf(key({ shiftKey: false }))).toBeNull();
    expect(selectionStepOf(key({ metaKey: true }))).toBeNull();
    expect(selectionStepOf(key({ ctrlKey: true }))).toBeNull();
    expect(selectionStepOf(key({ altKey: true }))).toBeNull();
  });

  it("ignores other keys", () => {
    expect(selectionStepOf(key({ key: "Enter" }))).toBeNull();
  });
});

describe("extendTabSelection", () => {
  it("selects the current tab and the next one on the first Shift+ArrowDown", () => {
    const next = extendTabSelection(EMPTY_TAB_SELECTION, results, 0, 1);

    expect(next.index).toBe(1);
    expect(next.state.ids).toEqual([1, 2]);
    expect(next.state.anchorId).toBe("tab-1");
  });

  it("skips rows that are not tabs", () => {
    let state = EMPTY_TAB_SELECTION;
    let index = 1;
    for (let i = 0; i < 2; i++) {
      ({ state, index } = extendTabSelection(state, results, index, 1));
    }

    expect(index).toBe(3);
    expect(state.ids).toEqual([2, 3]);
  });

  it("skips window, Chrome page and keyword rows", () => {
    const other = (type: string, id: string) =>
      ({ id, type, title: id, url: "", data: {} }) as unknown as Result<Kind>;
    const mixed = [
      other("Window", "window-1"),
      other("ChromePage", "chrome-page-settings"),
      other("Action.OpenUrl", "open-url-gh"),
      tab(5),
    ];

    let state = EMPTY_TAB_SELECTION;
    let index = 0;
    for (let i = 0; i < 3; i++) {
      ({ state, index } = extendTabSelection(state, mixed, index, 1));
    }

    expect(index).toBe(3);
    expect(state.ids).toEqual([5]);
  });

  it("shrinks the range when moving back toward the anchor", () => {
    const first = extendTabSelection(EMPTY_TAB_SELECTION, results, 0, 1);
    const back = extendTabSelection(first.state, results, first.index, -1);

    expect(back.index).toBe(0);
    expect(back.state.ids).toEqual([1]);
  });

  it("does not wrap around at the ends of the list", () => {
    expect(extendTabSelection(EMPTY_TAB_SELECTION, results, 4, 1).index).toBe(
      4,
    );
    expect(extendTabSelection(EMPTY_TAB_SELECTION, results, 0, -1).index).toBe(
      0,
    );
  });

  it("keeps earlier selections when a new range is started after plain moves", () => {
    const first = extendTabSelection(EMPTY_TAB_SELECTION, results, 0, 1);
    const released = releaseAnchor(first.state);
    const second = extendTabSelection(released, results, 3, 1);

    expect(second.state.ids).toEqual([1, 2, 3, 4]);
  });

  it("starts again from the cursor when the anchor row is gone", () => {
    const first = extendTabSelection(EMPTY_TAB_SELECTION, results, 0, 1);
    const withoutAnchor = results.filter((r) => r.id !== "tab-1");
    const next = extendTabSelection(first.state, withoutAnchor, 2, 1);

    expect(next.state.anchorId).toBe("tab-3");
    expect(next.state.ids).toEqual([1, 2, 3, 4]);
  });

  it("does nothing without results", () => {
    const next = extendTabSelection(EMPTY_TAB_SELECTION, [], 0, 1);

    expect(next).toEqual({ state: EMPTY_TAB_SELECTION, index: 0 });
  });
});

describe("releaseAnchor", () => {
  it("keeps the selected tabs and forgets where the range started", () => {
    expect(releaseAnchor({ ids: [1, 2], anchorId: "tab-1", base: [] })).toEqual(
      { ids: [1, 2], anchorId: null, base: [1, 2] },
    );
  });

  it("returns the same state when there is no anchor", () => {
    const state = { ids: [1], anchorId: null, base: [1] };
    expect(releaseAnchor(state)).toBe(state);
  });
});

describe("selectedTabResults", () => {
  it("returns the selected tabs that are still in the results, in selection order", () => {
    expect(selectedTabResults([3, 7, 1], results).map((r) => r.id)).toEqual([
      "tab-3",
      "tab-1",
    ]);
  });

  it("returns nothing when no tab is selected", () => {
    expect(selectedTabResults([], results)).toEqual([]);
  });
});

describe("indexAfterRemovingRows", () => {
  it("moves up by the number of rows removed above the cursor", () => {
    expect(indexAfterRemovingRows(4, [0, 1], 3)).toBe(2);
  });

  it("stays at the same position when the cursor row itself is removed", () => {
    expect(indexAfterRemovingRows(1, [1, 3], 3)).toBe(1);
  });

  it("moves to the last row when the rows at the end are removed", () => {
    expect(indexAfterRemovingRows(4, [3, 4], 3)).toBe(2);
  });

  it("returns 0 when no rows remain", () => {
    expect(indexAfterRemovingRows(1, [0, 1], 0)).toBe(0);
  });
});
