import { describe, expect, it } from "vitest";
import { generateCacheKey } from "./helper";

describe("generateCacheKey", () => {
  it("differs when the online suggestions setting is switched off", () => {
    const on = generateCacheKey("test", ["Suggestion"], ["google"], true);
    const off = generateCacheKey("test", ["Suggestion"], ["google"], false);

    expect(on).not.toBe(off);
  });

  it("treats an unknown setting the same as on (the default)", () => {
    expect(generateCacheKey("test", ["Tab"], ["google"])).toBe(
      generateCacheKey("test", ["Tab"], ["google"], true),
    );
  });
});
