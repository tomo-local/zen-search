import { describe, expect, it } from "vitest";
import { normalizeUrl } from "./url";

describe("normalizeUrl", () => {
  it("drops the fragment", () => {
    expect(normalizeUrl("https://example.com/page#section")).toBe(
      normalizeUrl("https://example.com/page"),
    );
  });

  it("drops the trailing slash of the path", () => {
    expect(normalizeUrl("https://example.com/docs/")).toBe(
      normalizeUrl("https://example.com/docs"),
    );
    expect(normalizeUrl("https://example.com/")).toBe(
      normalizeUrl("https://example.com"),
    );
  });

  it("keeps the query string", () => {
    expect(normalizeUrl("https://example.com/item?id=1")).not.toBe(
      normalizeUrl("https://example.com/item?id=2"),
    );
    expect(normalizeUrl("https://example.com/item/?id=1#top")).toBe(
      "https://example.com/item?id=1",
    );
  });

  it("treats the host name case-insensitively", () => {
    expect(normalizeUrl("https://Example.COM/Path")).toBe(
      "https://example.com/Path",
    );
  });

  it("keeps the path case and the scheme", () => {
    expect(normalizeUrl("https://example.com/a")).not.toBe(
      normalizeUrl("https://example.com/A"),
    );
    expect(normalizeUrl("http://example.com/")).not.toBe(
      normalizeUrl("https://example.com/"),
    );
  });

  it("returns an unparsable string as is", () => {
    expect(normalizeUrl("not a url")).toBe("not a url");
  });

  it("drops only the fragment from URLs without an origin", () => {
    expect(normalizeUrl("about:blank#x")).toBe("about:blank");
  });
});
