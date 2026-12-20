import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/locales/en.json";
import ja from "@/locales/ja.json";
import { COMMANDS, SHORTCUT_SETTINGS_URL } from "./constants";
import { createCommandService } from "./service";
import type { Command, CommandServiceDependencies } from "./types";

const makeDeps = (): CommandServiceDependencies => ({
  tabService: { create: vi.fn().mockResolvedValue(undefined) },
});

describe("createCommandService", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lists commands without their run functions", () => {
    const run = vi.fn();
    const service = createCommandService(makeDeps(), [
      { id: "a", labelKey: "commands.a", run },
    ]);

    expect(service.list()).toEqual([{ id: "a", labelKey: "commands.a" }]);
  });

  it("runs the command with the given id and passes the dependencies", async () => {
    const deps = makeDeps();
    const run = vi.fn().mockResolvedValue(undefined);
    const other = vi.fn().mockResolvedValue(undefined);
    const service = createCommandService(deps, [
      { id: "a", labelKey: "commands.a", run },
      { id: "b", labelKey: "commands.b", run: other },
    ]);

    await service.run({ commandId: "a" });

    expect(run).toHaveBeenCalledWith(deps);
    expect(other).not.toHaveBeenCalled();
  });

  it("rejects an unknown command id", async () => {
    const service = createCommandService(makeDeps(), []);

    await expect(service.run({ commandId: "missing" })).rejects.toThrow(
      "Unknown command: missing",
    );
  });

  it("rejects when the command fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const commands: Command[] = [
      {
        id: "a",
        labelKey: "commands.a",
        run: vi.fn().mockRejectedValue(new Error("boom")),
      },
    ];
    const service = createCommandService(makeDeps(), commands);

    await expect(service.run({ commandId: "a" })).rejects.toThrow(
      "Failed to run command: a",
    );
  });
});

describe("COMMANDS", () => {
  it("has unique ids", () => {
    const ids = COMMANDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([
    ["en", en],
    ["ja", ja],
  ])("has a label for every command in the %s locale", (_, messages) => {
    for (const { labelKey } of COMMANDS) {
      const label = labelKey
        .split(".")
        .reduce<unknown>(
          (node, part) =>
            node && typeof node === "object"
              ? (node as Record<string, unknown>)[part]
              : undefined,
          messages,
        );
      expect(typeof label, labelKey).toBe("string");
    }
  });

  it("opens the keyboard shortcut settings in a new tab", async () => {
    const deps = makeDeps();
    const service = createCommandService(deps);

    await service.run({ commandId: "openShortcutSettings" });

    expect(deps.tabService.create).toHaveBeenCalledWith({
      url: SHORTCUT_SETTINGS_URL,
    });
  });
});
