import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bookmarkService } from "./service";

const search = vi.fn();
const create = vi.fn();

describe("bookmarkService", () => {
  beforeEach(() => {
    vi.stubGlobal("chrome", {
      bookmarks: { search, create },
      runtime: { getURL: (path: string) => `chrome-extension://test${path}` },
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("finds bookmarks by their exact URL and skips folders", async () => {
    search.mockResolvedValue([
      { id: "1", title: "A", url: "https://a.example/" },
      { id: "2", title: "Folder" },
    ]);

    const result = await bookmarkService.findByUrl({
      url: "https://a.example/",
    });

    expect(search).toHaveBeenCalledWith({ url: "https://a.example/" });
    expect(result.map((b) => b.id)).toEqual(["bookmark-1"]);
  });

  it("adds a bookmark without a folder so it goes to Other bookmarks", async () => {
    await bookmarkService.add({ url: "https://a.example/", title: "A" });

    expect(create).toHaveBeenCalledWith({
      url: "https://a.example/",
      title: "A",
    });
  });

  it("wraps a failure to add a bookmark", async () => {
    create.mockRejectedValue(new Error("boom"));

    await expect(
      bookmarkService.add({ url: "https://a.example/", title: "A" }),
    ).rejects.toThrow("Failed to add bookmark");
  });
});
