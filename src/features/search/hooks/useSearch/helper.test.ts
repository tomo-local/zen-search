import { describe, expect, it } from "vitest";
import { toInputQuery, toSearchQuery } from "./helper";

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
