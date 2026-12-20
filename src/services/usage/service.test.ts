import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_USAGE_ENTRIES, USAGE_STORAGE_KEY } from "./helper";
import { createUsageService } from "./service";

let store: Record<string, unknown>;
const local = {
  get: vi.fn(async (key: string) =>
    key in store ? { [key]: store[key] } : {},
  ),
  set: vi.fn(async (items: Record<string, unknown>) => {
    Object.assign(store, items);
  }),
  remove: vi.fn(async (key: string) => {
    delete store[key];
  }),
};
const sync = { get: vi.fn(), set: vi.fn() };

describe("usageService", () => {
  beforeEach(() => {
    store = {};
    vi.stubGlobal("chrome", { storage: { local, sync } });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("stores the normalized URL and time in chrome.storage.local, never in sync", async () => {
    const service = createUsageService();

    await service.record({ url: "https://Example.com/page/#top", at: 100 });

    expect(store[USAGE_STORAGE_KEY]).toEqual([
      { url: "https://example.com/page", at: 100 },
    ]);
    expect(sync.set).not.toHaveBeenCalled();
  });

  it("returns the records oldest first", async () => {
    const service = createUsageService();

    await service.record({ url: "https://a.test/", at: 1 });
    await service.record({ url: "https://b.test/", at: 2 });

    expect(await service.getEntries()).toEqual([
      { url: "https://a.test", at: 1 },
      { url: "https://b.test", at: 2 },
    ]);
  });

  it("uses the current time when no time is given", async () => {
    vi.spyOn(Date, "now").mockReturnValue(12345);
    const service = createUsageService();

    await service.record({ url: "https://a.test/" });

    expect(await service.getEntries()).toEqual([
      { url: "https://a.test", at: 12345 },
    ]);
  });

  it("drops the oldest records beyond the limit", async () => {
    store[USAGE_STORAGE_KEY] = Array.from(
      { length: MAX_USAGE_ENTRIES },
      (_, i) => ({ url: `https://a.test/${i}`, at: i }),
    );
    const service = createUsageService();

    await service.record({ url: "https://new.test/", at: 9999 });

    const entries = await service.getEntries();
    expect(entries).toHaveLength(MAX_USAGE_ENTRIES);
    expect(entries[0]).toEqual({ url: "https://a.test/1", at: 1 });
    expect(entries.at(-1)).toEqual({ url: "https://new.test", at: 9999 });
  });

  it("keeps every record when several are written at once", async () => {
    const service = createUsageService();

    await Promise.all([
      service.record({ url: "https://a.test/", at: 1 }),
      service.record({ url: "https://b.test/", at: 2 }),
      service.record({ url: "https://c.test/", at: 3 }),
    ]);

    expect((await service.getEntries()).map((e) => e.at)).toEqual([1, 2, 3]);
  });

  it("ignores an empty URL", async () => {
    const service = createUsageService();

    await service.record({ url: "" });

    expect(local.set).not.toHaveBeenCalled();
  });

  it("deletes all records on clear", async () => {
    const service = createUsageService();
    await service.record({ url: "https://a.test/", at: 1 });

    await service.clear();

    expect(await service.getEntries()).toEqual([]);
    expect(local.remove).toHaveBeenCalledWith(USAGE_STORAGE_KEY);
  });

  it("skips malformed stored records", async () => {
    store[USAGE_STORAGE_KEY] = [
      { url: "https://a.test", at: 1 },
      { url: 1, at: 2 },
      { url: "https://b.test" },
      null,
    ];
    const service = createUsageService();

    expect(await service.getEntries()).toEqual([
      { url: "https://a.test", at: 1 },
    ]);
  });

  it("returns an empty list when reading fails", async () => {
    local.get.mockRejectedValueOnce(new Error("boom"));
    const service = createUsageService();

    expect(await service.getEntries()).toEqual([]);
  });

  it("throws when saving fails", async () => {
    local.set.mockRejectedValueOnce(new Error("boom"));
    const service = createUsageService();

    await expect(service.record({ url: "https://a.test/" })).rejects.toThrow(
      "Failed to record usage",
    );
  });
});
