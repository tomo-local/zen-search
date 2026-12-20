import { describe, expect, it, vi } from "vitest";
import { persistOptimistically } from "./optimistic";

describe("persistOptimistically", () => {
  it("updates the snapshot before saving and keeps it when saving succeeds", async () => {
    const calls: string[] = [];
    const persist = vi.fn(async (value: string) => {
      calls.push(`persist:${value}`);
    });
    const update = vi.fn((value: string) => calls.push(`update:${value}`));

    await expect(
      persistOptimistically("dark", "light", {
        persist,
        update,
        isCurrent: () => true,
      }),
    ).resolves.toBe(true);

    expect(calls).toEqual(["update:dark", "persist:dark"]);
  });

  it("rolls the snapshot back to the previous value when saving fails", async () => {
    const error = new Error("failed");
    const persist = vi.fn().mockRejectedValue(error);
    const update = vi.fn();
    const onError = vi.fn();

    await expect(
      persistOptimistically("dark", "light", {
        persist,
        update,
        isCurrent: (value) => value === "dark",
        onError,
      }),
    ).resolves.toBe(false);

    expect(update.mock.calls).toEqual([["dark"], ["light"]]);
    expect(onError).toHaveBeenCalledWith(error);
  });

  it("does not roll back when the snapshot has changed to another value since", async () => {
    let snapshot = "light";
    let rejectPersist: (error: Error) => void = () => {};
    const persist = vi.fn(
      () =>
        new Promise<void>((_, reject) => {
          rejectPersist = reject;
        }),
    );
    const update = vi.fn((value: string) => {
      snapshot = value;
    });

    const done = persistOptimistically("dark", "light", {
      persist,
      update,
      isCurrent: (value) => snapshot === value,
    });
    // 保存の途中で、別の操作が system に変えた
    snapshot = "system";
    rejectPersist(new Error("failed"));

    await expect(done).resolves.toBe(false);
    expect(snapshot).toBe("system");
    expect(update.mock.calls).toEqual([["dark"]]);
  });
});
