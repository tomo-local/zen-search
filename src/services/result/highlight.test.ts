import { describe, expect, it } from "vitest";
import {
  displaySubtitleOf,
  displayTitleOf,
  findMatchRanges,
  highlightWords,
  withHighlights,
} from "./highlight";
import type { Kind, Result } from "./types";

const row = (
  type: Kind,
  data: object,
  extra: Partial<Result<Kind>> = {},
): Result<Kind> =>
  ({
    id: `${type}-1`,
    type,
    title: "",
    url: "",
    data,
    ...extra,
  }) as unknown as Result<Kind>;

describe("highlightWords", () => {
  it("splits on half-width and full-width spaces and drops empty words", () => {
    expect(highlightWords("  react　hooks  ")).toEqual(["react", "hooks"]);
    expect(highlightWords("")).toEqual([]);
  });
});

describe("findMatchRanges", () => {
  it("finds every match case-insensitively", () => {
    expect(findMatchRanges("React and react", ["REACT"])).toEqual([
      { start: 0, end: 5 },
      { start: 10, end: 15 },
    ]);
  });

  it("merges overlapping and adjacent ranges of several words", () => {
    expect(findMatchRanges("useEffect", ["use", "effect", "seE"])).toEqual([
      { start: 0, end: 9 },
    ]);
  });

  it("returns ranges in order", () => {
    expect(findMatchRanges("Docs for React", ["react", "docs"])).toEqual([
      { start: 0, end: 4 },
      { start: 9, end: 14 },
    ]);
  });

  it("finds Japanese words", () => {
    expect(findMatchRanges("拡張機能の設定", ["設定"])).toEqual([
      { start: 5, end: 7 },
    ]);
  });

  it("returns nothing without a match, text or words", () => {
    expect(findMatchRanges("React", ["vue"])).toEqual([]);
    expect(findMatchRanges("", ["react"])).toEqual([]);
    expect(findMatchRanges("React", [])).toEqual([]);
  });

  it("gives up when lower-casing changes the length so positions would shift", () => {
    expect(findMatchRanges("İstanbul", ["stan"])).toEqual([]);
  });
});

describe("displayTitleOf / displaySubtitleOf", () => {
  it("uses the URL as the title of a bookmark without a title and shows no domain", () => {
    const r = row("Bookmark", { title: "", url: "https://react.dev/learn" });
    expect(displayTitleOf(r)).toBe("https://react.dev/learn");
    expect(displaySubtitleOf(r)).toBe("");
  });

  it("uses the domain without www as the subtitle of a history entry", () => {
    const r = row("History", { title: "Docs", url: "https://www.react.dev/" });
    expect(displaySubtitleOf(r)).toBe("react.dev");
  });

  it("uses the result title of a window and the URL of a Chrome page", () => {
    expect(
      displayTitleOf(row("Window", {}, { title: "React and 2 more tabs" })),
    ).toBe("React and 2 more tabs");
    expect(
      displaySubtitleOf(
        row("ChromePage", { title: "Settings", url: "chrome://settings" }),
      ),
    ).toBe("chrome://settings");
  });
});

describe("withHighlights", () => {
  it("marks the title and domain of rows that are shown as pages", () => {
    const [r] = withHighlights(
      [row("History", { title: "React docs", url: "https://react.dev/" })],
      "react",
    );
    expect(r?.highlights).toEqual({
      title: [{ start: 0, end: 5 }],
      subtitle: [{ start: 0, end: 5 }],
    });
  });

  it.each(["Tab", "Bookmark", "Session", "ChromePage"] as const)(
    "marks %s rows",
    (type) => {
      const [r] = withHighlights([row(type, { title: "React" })], "react");
      expect(r?.highlights?.title).toEqual([{ start: 0, end: 5 }]);
    },
  );

  it.each([
    "Action.Command",
    "Action.Copy",
    "Action.Calculation",
    "Action.OpenUrl",
    "Suggestion",
  ] as const)("leaves %s rows alone", (type) => {
    const input = row(type, { title: "react", label: "react" });
    const [r] = withHighlights([input], "react");
    expect(r).toBe(input);
  });

  it("leaves rows without a match and returns the same rows without a query", () => {
    const input = [row("Tab", { title: "Vue" })];
    expect(withHighlights(input, "react")[0]).toBe(input[0]);
    expect(withHighlights(input, "  ")).toBe(input);
  });
});
