import { describe, expect, it } from "vitest";
import { displayDomain } from "./url";

describe("displayDomain", () => {
  it("returns the hostname of an http(s) URL", () => {
    expect(displayDomain("https://example.com/path?q=1")).toBe("example.com");
  });

  it("drops a leading www.", () => {
    expect(displayDomain("https://www.example.com/")).toBe("example.com");
  });

  it("keeps other subdomains", () => {
    expect(displayDomain("https://docs.example.com/")).toBe("docs.example.com");
  });

  it("returns an empty string for URLs without a host", () => {
    expect(displayDomain("file:///Users/me/a.txt")).toBe("");
  });

  it("returns an empty string for invalid or missing URLs", () => {
    expect(displayDomain("not a url")).toBe("");
    expect(displayDomain("")).toBe("");
    expect(displayDomain(undefined)).toBe("");
  });
});
