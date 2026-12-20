import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toggleSuggestions } from "./helper";

describe("toggleSuggestions", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("turning off", () => {
    it("updates the snapshot only after the setting is saved", async () => {
      const calls: string[] = [];
      let resolvePersist: () => void = () => {};
      const persist = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            calls.push("persist:start");
            resolvePersist = () => {
              calls.push("persist:done");
              resolve();
            };
          }),
      );
      const update = vi.fn((enabled: boolean) =>
        calls.push(`update:${enabled}`),
      );

      const done = toggleSuggestions(true, { persist, update });
      // 保存が終わるまでは表示を変えない（再検索を走らせない）
      await Promise.resolve();
      expect(update).not.toHaveBeenCalled();

      resolvePersist();
      await expect(done).resolves.toBe(true);

      expect(persist).toHaveBeenCalledWith(false);
      expect(calls).toEqual(["persist:start", "persist:done", "update:false"]);
    });

    it("keeps the snapshot on when saving fails", async () => {
      const persist = vi.fn().mockRejectedValue(new Error("failed"));
      const update = vi.fn();

      await expect(toggleSuggestions(true, { persist, update })).resolves.toBe(
        false,
      );

      expect(update).not.toHaveBeenCalled();
    });
  });

  describe("turning on", () => {
    it("updates the snapshot before the setting is saved", async () => {
      const calls: string[] = [];
      const persist = vi.fn(async () => {
        calls.push("persist");
      });
      const update = vi.fn((enabled: boolean) =>
        calls.push(`update:${enabled}`),
      );

      await expect(toggleSuggestions(false, { persist, update })).resolves.toBe(
        true,
      );

      expect(persist).toHaveBeenCalledWith(true);
      expect(calls).toEqual(["update:true", "persist"]);
    });

    it("rolls the snapshot back to off when saving fails", async () => {
      const persist = vi.fn().mockRejectedValue(new Error("failed"));
      const update = vi.fn();

      await expect(toggleSuggestions(false, { persist, update })).resolves.toBe(
        false,
      );

      expect(update.mock.calls).toEqual([[true], [false]]);
    });
  });
});
