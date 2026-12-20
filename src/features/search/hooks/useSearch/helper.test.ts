import { describe, expect, it } from "vitest";
import { categoriesMap, defaultCategories } from "./constants";
import { matchType, siteDomainOf, toInputQuery, toSearchQuery } from "./helper";

describe("toInputQuery", () => {
  it("keeps a trailing space so that multi-word queries can be typed", () => {
    expect(toInputQuery("react ", 500)).toBe("react ");
  });

  it("keeps leading and inner spaces as typed", () => {
    expect(toInputQuery(" react hooks", 500)).toBe(" react hooks");
  });

  it("keeps a slash so that division can be typed", () => {
    expect(toInputQuery("(12*8)/3", 500)).toBe("(12*8)/3");
  });

  it("cuts the query to the max length", () => {
    expect(toInputQuery("abcdef", 3)).toBe("abc");
  });
});

describe("toSearchQuery", () => {
  it("trims surrounding spaces when autoTrim is on", () => {
    expect(toSearchQuery("  react hooks  ", true)).toBe("react hooks");
  });

  it("returns the query as is when autoTrim is off", () => {
    expect(toSearchQuery("  react  ", false)).toBe("  react  ");
  });

  it("returns an empty string for a query of only spaces when autoTrim is on", () => {
    expect(toSearchQuery("   ", true)).toBe("");
  });
});

describe("matchType", () => {
  it("suggests the Closed type for the word closed", () => {
    expect(matchType("closed")).toBe("Closed");
  });

  it("suggests the Closed type for a close prefix", () => {
    expect(matchType("close")).toBe("Closed");
  });

  it("suggests the Window type for the word window", () => {
    expect(matchType("window")).toBe("Window");
  });

  it("suggests the Chrome type for the word chrome and its prefix", () => {
    expect(matchType("chrome")).toBe("Chrome");
    expect(matchType("chro")).toBe("Chrome");
  });

  it("does not suggest a type for the names of Chrome pages", () => {
    for (const word of ["settings", "extensions", "downloads", "flags"]) {
      expect(matchType(word)).toBeNull();
    }
  });

  it("keeps suggesting the existing types", () => {
    expect(matchType("close")).toBe("Closed");
    expect(matchType("bookmark")).toBe("Bookmark");
    expect(matchType("tab")).toBe("Tab");
    expect(matchType("history")).toBe("History");
  });
});

describe("categoriesMap", () => {
  it("searches only recently closed sessions for the Closed type", () => {
    expect(categoriesMap.Closed).toEqual(["Session"]);
  });

  it("lists only the open windows for the Window type", () => {
    expect(categoriesMap.Window).toEqual(["Window"]);
  });

  it("does not include windows in the default search", () => {
    expect(defaultCategories).not.toContain("Window");
  });

  it("searches only Chrome pages for the Chrome type", () => {
    expect(categoriesMap.Chrome).toEqual(["ChromePage"]);
  });

  it("includes Chrome pages in the default search", () => {
    expect(defaultCategories).toContain("ChromePage");
  });

  it("does not include recently closed sessions in the default search", () => {
    expect(defaultCategories).not.toContain("Session");
  });
});

describe("siteDomainOf", () => {
  it("returns the domain of a site: filter with other words", () => {
    expect(siteDomainOf("site:github.com react")).toBe("github.com");
  });

  it("returns the domain in lower case for site: alone", () => {
    expect(siteDomainOf("site:GitHub.com")).toBe("github.com");
  });

  it("returns null when a registered keyword takes the input first", () => {
    expect(siteDomainOf("gh site:github.com foo", ["gh"])).toBeNull();
    expect(siteDomainOf("GH site:github.com foo", ["gh"])).toBeNull();
  });

  it("still returns the domain when the first word is not a registered keyword", () => {
    expect(siteDomainOf("gh site:github.com foo")).toBe("github.com");
    expect(siteDomainOf("foo site:github.com", ["gh"])).toBe("github.com");
  });

  it("returns null when there is no site: filter", () => {
    expect(siteDomainOf("github.com react")).toBeNull();
    expect(siteDomainOf("site:localhost")).toBeNull();
  });
});
