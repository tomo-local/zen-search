import { describe, expect, it } from "vitest";
import { UTILITY_NAMES } from "@/services/action/intent";
import {
  getDefaultSearchKeywords,
  isReservedSearchKeyword,
  isSavableSearchKeywords,
  isValidSearchKeywords,
  isValidSearchKeywordUrl,
} from "./helper";

describe("getDefaultSearchKeywords", () => {
  it("ships gh, yt, w, npm and mdn", () => {
    expect(getDefaultSearchKeywords().map((k) => k.keyword)).toEqual([
      "gh",
      "yt",
      "w",
      "npm",
      "mdn",
    ]);
  });

  it("is a valid list", () => {
    expect(isValidSearchKeywords(getDefaultSearchKeywords())).toBe(true);
  });
});

describe("isValidSearchKeywordUrl", () => {
  it.each([
    ["https://github.com/search?q=%s", true],
    ["http://localhost:8080/?q=%s", true],
    ["https://example.com/", false],
    ["javascript:alert('%s')", false],
    ["chrome://settings/?search=%s", false],
    ["%s", false],
  ])("%s -> %s", (url, expected) => {
    expect(isValidSearchKeywordUrl(url)).toBe(expected);
  });
});

describe("isReservedSearchKeyword", () => {
  it("rejects every utility name, in any case", () => {
    for (const name of UTILITY_NAMES) {
      expect(isReservedSearchKeyword(name.toUpperCase())).toBe(true);
    }
  });

  it.each([">gh", "＞gh", "site:", "mysite:x"])("rejects %s", (keyword) => {
    expect(isReservedSearchKeyword(keyword)).toBe(true);
  });

  it("reserves the URL utilities urlenc and urldec, not url", () => {
    expect(isReservedSearchKeyword("urlenc")).toBe(true);
    expect(isReservedSearchKeyword("urldec")).toBe(true);
    expect(isReservedSearchKeyword("url")).toBe(false);
    expect(isReservedSearchKeyword("urld")).toBe(false);
  });

  it("accepts an ordinary keyword", () => {
    expect(isReservedSearchKeyword("gh")).toBe(false);
  });
});

describe("isSavableSearchKeywords", () => {
  const gh = { keyword: "gh", name: "GitHub", url: "https://github.com/?q=%s" };

  it("refuses a list with a reserved word but reading still accepts it", () => {
    const list = [gh, { ...gh, keyword: UTILITY_NAMES[0] ?? "uuid" }];
    expect(isSavableSearchKeywords(list)).toBe(false);
    expect(isValidSearchKeywords(list)).toBe(true);
  });

  it("accepts the defaults", () => {
    expect(isSavableSearchKeywords(getDefaultSearchKeywords())).toBe(true);
  });
});

describe("isValidSearchKeywords", () => {
  const gh = { keyword: "gh", name: "GitHub", url: "https://github.com/?q=%s" };

  it("accepts an empty list (the user deleted every keyword)", () => {
    expect(isValidSearchKeywords([])).toBe(true);
  });

  it.each([
    { name: "not an array", value: "gh" },
    { name: "a keyword with a space", value: [{ ...gh, keyword: "g h" }] },
    { name: "a keyword starting with >", value: [{ ...gh, keyword: ">gh" }] },
    { name: "an empty name", value: [{ ...gh, name: "" }] },
    {
      name: "a URL without %s",
      value: [{ ...gh, url: "https://github.com/" }],
    },
    {
      name: "duplicate keywords in any case",
      value: [gh, { ...gh, keyword: "GH" }],
    },
    { name: "a missing field", value: [{ keyword: "gh", name: "GitHub" }] },
  ])("rejects $name", ({ value }) => {
    expect(isValidSearchKeywords(value)).toBe(false);
  });
});
