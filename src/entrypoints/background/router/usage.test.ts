import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canRecordUsage } from "./usage";

const getLastFocused = vi.fn();

describe("canRecordUsage", () => {
  beforeEach(() => {
    vi.stubGlobal("chrome", { windows: { getLastFocused } });
  });

  afterEach(() => {
    getLastFocused.mockReset();
    vi.unstubAllGlobals();
  });

  it("allows recording from a normal window", async () => {
    getLastFocused.mockResolvedValue({ incognito: false });

    await expect(canRecordUsage(undefined, {})).resolves.toBe(true);
  });

  it("refuses when the last focused window is incognito", async () => {
    getLastFocused.mockResolvedValue({ incognito: true });

    await expect(canRecordUsage(undefined, {})).resolves.toBe(false);
  });

  it("refuses when the request is marked incognito", async () => {
    getLastFocused.mockResolvedValue({ incognito: false });

    await expect(canRecordUsage(true, {})).resolves.toBe(false);
  });

  it("refuses when the sender tab is incognito", async () => {
    getLastFocused.mockResolvedValue({ incognito: false });

    await expect(
      canRecordUsage(undefined, {
        tab: { incognito: true } as chrome.tabs.Tab,
      }),
    ).resolves.toBe(false);
  });

  it("refuses when the window cannot be checked", async () => {
    getLastFocused.mockRejectedValue(new Error("no window"));

    await expect(canRecordUsage(undefined, {})).resolves.toBe(false);
  });
});
