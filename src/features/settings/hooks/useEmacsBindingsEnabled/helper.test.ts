import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toggleEmacsBindings } from "./helper";

describe("toggleEmacsBindings", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [false, true],
    [true, false],
  ])(
    "switches from %s to %s before the setting is saved",
    async (current, next) => {
      const calls: string[] = [];
      const persist = vi.fn(async (enabled: boolean) => {
        calls.push(`persist:${enabled}`);
      });
      const update = vi.fn((enabled: boolean) =>
        calls.push(`update:${enabled}`),
      );

      await expect(
        toggleEmacsBindings(current, { persist, update }),
      ).resolves.toBe(true);

      expect(calls).toEqual([`update:${next}`, `persist:${next}`]);
    },
  );

  it("rolls the snapshot back when saving fails", async () => {
    const persist = vi.fn().mockRejectedValue(new Error("failed"));
    const update = vi.fn();

    await expect(toggleEmacsBindings(false, { persist, update })).resolves.toBe(
      false,
    );

    expect(update.mock.calls).toEqual([[true], [false]]);
  });
});
