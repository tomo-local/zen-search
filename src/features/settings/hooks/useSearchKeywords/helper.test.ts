import { describe, expect, it } from "vitest";
import type { SearchKeywordValue } from "@/services/storage";
import { applyDraft, removeAt, validateDraft } from "./helper";

const GITHUB: SearchKeywordValue = {
  keyword: "gh",
  name: "GitHub",
  url: "https://github.com/search?q=%s",
};
const YOUTUBE: SearchKeywordValue = {
  keyword: "yt",
  name: "YouTube",
  url: "https://www.youtube.com/results?search_query=%s",
};
const draft = (over: Partial<SearchKeywordValue> = {}) => ({
  keyword: "so",
  name: "Stack Overflow",
  url: "https://stackoverflow.com/search?q=%s",
  ...over,
});

describe("validateDraft", () => {
  it("accepts a new keyword with an http(s) URL containing %s", () => {
    expect(validateDraft(draft(), [GITHUB], null)).toBeNull();
  });

  it.each([
    {
      name: "an empty keyword",
      over: { keyword: "  " },
      error: "keywordRequired",
    },
    {
      name: "a keyword starting with >",
      over: { keyword: ">x" },
      error: "keywordReserved",
    },
    {
      name: "a keyword containing site:",
      over: { keyword: "site:x" },
      error: "keywordReserved",
    },
    {
      name: "a keyword with a space",
      over: { keyword: "s o" },
      error: "keywordHasSpace",
    },
    {
      name: "a reserved utility word",
      over: { keyword: "UUID" },
      error: "keywordReserved",
    },
    {
      name: "a keyword already used (any case)",
      over: { keyword: "GH" },
      error: "keywordTaken",
    },
    { name: "an empty name", over: { name: " " }, error: "nameRequired" },
    {
      name: "a URL without %s",
      over: { url: "https://example.com/" },
      error: "urlInvalid",
    },
    {
      name: "a javascript: URL",
      over: { url: "javascript:alert('%s')" },
      error: "urlInvalid",
    },
    {
      name: "a URL that does not parse",
      over: { url: "not a url %s" },
      error: "urlInvalid",
    },
  ])("rejects $name", ({ over, error }) => {
    expect(validateDraft(draft(over), [GITHUB], null)).toBe(error);
  });

  it("lets the edited row keep its own keyword", () => {
    expect(
      validateDraft(draft({ keyword: "GH" }), [GITHUB, YOUTUBE], 0),
    ).toBeNull();
  });

  it("rejects a new keyword when the list is full", () => {
    const full = Array.from({ length: 50 }, (_, i) => ({
      ...GITHUB,
      keyword: `k${i}`,
    }));
    expect(validateDraft(draft(), full, null)).toBe("tooMany");
  });
});

describe("applyDraft", () => {
  it("appends a new keyword with surrounding spaces removed", () => {
    expect(
      applyDraft([GITHUB], draft({ keyword: " so ", name: " SO " }), null),
    ).toEqual([GITHUB, { ...draft(), name: "SO" }]);
  });

  it("replaces the edited row in place", () => {
    expect(applyDraft([GITHUB, YOUTUBE], draft(), 0)).toEqual([
      draft(),
      YOUTUBE,
    ]);
  });
});

describe("removeAt", () => {
  it("removes only the row at the index", () => {
    expect(removeAt([GITHUB, YOUTUBE], 0)).toEqual([YOUTUBE]);
  });
});
