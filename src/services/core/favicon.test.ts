import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFaviconUrl } from "./favicon";

const BASE = "chrome-extension://abc/_favicon/";

describe("getFaviconUrl", () => {
  beforeEach(() => {
    vi.stubGlobal("chrome", {
      runtime: {
        getURL: vi.fn((path: string) => `chrome-extension://abc${path}`),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds a _favicon URL with the encoded page URL and size 32", () => {
    expect(getFaviconUrl("https://example.com/a?b=c&d=e#f")).toBe(
      `${BASE}?pageUrl=${encodeURIComponent("https://example.com/a?b=c&d=e#f")}&size=32`,
    );
  });

  it("does not point at any external favicon service", () => {
    const url = getFaviconUrl("http://example.com") ?? "";
    expect(url.startsWith(BASE)).toBe(true);
    expect(url).not.toContain("google.com");
  });

  it.each([
    "chrome://settings",
    "chrome-extension://xyz/page.html",
    "javascript:alert(1)",
    "file:///tmp/a.html",
    "not a url",
    "",
  ])("returns undefined for non-http(s) or invalid URL %j", (input) => {
    expect(getFaviconUrl(input)).toBeUndefined();
  });
});
