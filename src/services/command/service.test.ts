import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/locales/en.json";
import ja from "@/locales/ja.json";
import type { GetWindowsResponse } from "@/services/tab/types";
import { COMMANDS, SHORTCUT_SETTINGS_URL } from "./constants";
import { createCommandService } from "./service";
import {
  type Command,
  type CommandServiceDependencies,
  OPEN_SETTINGS_COMMAND_ID,
  TAB_COMMAND_IDS,
} from "./types";

const tab = (
  id: number,
  url: string,
  overrides: Partial<chrome.tabs.Tab> = {},
): chrome.tabs.Tab =>
  ({
    id,
    index: id,
    windowId: 1,
    url,
    title: `Tab ${id}`,
    active: false,
    pinned: false,
    ...overrides,
  }) as chrome.tabs.Tab;

/** 翻訳は キー と 差し込む値 をそのまま並べる（どのキーで呼んだかを確かめる） */
const translate = (key: string, substitutions?: string[]) =>
  substitutions ? `${key}[${substitutions.join("|")}]` : key;

const makeDeps = (
  windows: GetWindowsResponse = { windows: [], currentWindowId: undefined },
): CommandServiceDependencies => ({
  tabService: {
    create: vi.fn().mockResolvedValue(undefined),
    getWindows: vi.fn().mockResolvedValue(windows),
    removeMany: vi.fn().mockResolvedValue(undefined),
    move: vi.fn().mockResolvedValue(undefined),
    setPinned: vi.fn().mockResolvedValue(undefined),
    setMuted: vi.fn().mockResolvedValue(undefined),
    duplicate: vi.fn().mockResolvedValue(undefined),
    reload: vi.fn().mockResolvedValue(undefined),
    createWindowWithTab: vi.fn().mockResolvedValue(77),
  },
  bookmarkService: {
    findByUrl: vi.fn().mockResolvedValue([]),
    add: vi.fn().mockResolvedValue(undefined),
  },
  sessionService: { restore: vi.fn().mockResolvedValue(undefined) },
  translate,
});

/** 今のウィンドウ（id 1）: 固定 1 / a 2 / b 3（前面）/ a 4 / c 5。ほかのウィンドウ（id 2）: b 6 / d 7 */
const twoWindows = (): GetWindowsResponse => ({
  currentWindowId: 1,
  windows: [
    {
      id: 1,
      incognito: false,
      tabs: [
        tab(1, "https://pinned.example/", { pinned: true, index: 0 }),
        tab(2, "https://a.example/", { index: 1 }),
        tab(3, "https://b.example/", { index: 2, active: true }),
        tab(4, "https://a.example/", { index: 3 }),
        tab(5, "https://c.example/", { index: 4 }),
      ],
    },
    {
      id: 2,
      incognito: false,
      tabs: [
        tab(6, "https://b.example/", { index: 0, windowId: 2, active: true }),
        tab(7, "https://d.example/", { index: 1, windowId: 2 }),
      ],
    },
  ],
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

    expect(run).toHaveBeenCalledWith(deps, { tabIds: [] });
    expect(other).not.toHaveBeenCalled();
  });

  it("rejects an unknown command id", async () => {
    const service = createCommandService(makeDeps(), []);

    await expect(service.run({ commandId: "missing" })).rejects.toThrow(
      "Unknown command: missing",
    );
  });

  it("rejects a command that runs in the UI", async () => {
    const service = createCommandService(makeDeps(), [
      { id: "ui", labelKey: "commands.ui" },
    ]);

    await expect(service.run({ commandId: "ui" })).rejects.toThrow(
      "Command runs in the UI: ui",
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

  describe("search", () => {
    const commands: Command[] = [
      { id: "close-duplicate-tabs", labelKey: "Close duplicate tabs" },
      { id: "sort-tabs-by-domain", labelKey: "Sort tabs by domain" },
      { id: "openShortcutSettings", labelKey: "Shortcut" },
    ];

    it("returns every command in list order for an empty query", async () => {
      const service = createCommandService(makeDeps(), commands);

      const rows = await service.search({ query: "" });

      expect(rows.map((r) => r.id)).toEqual([
        "close-duplicate-tabs",
        "sort-tabs-by-domain",
        "openShortcutSettings",
      ]);
    });

    it("keeps commands whose label or id contains every word, ignoring case", async () => {
      const service = createCommandService(makeDeps(), commands);

      expect(
        (await service.search({ query: "TABS dup" })).map((r) => r.id),
      ).toEqual(["close-duplicate-tabs"]);
      // id の camelCase・- も語として探せる（日本語の画面でも英語で探せる）
      expect(
        (await service.search({ query: "shortcut settings" })).map((r) => r.id),
      ).toEqual(["openShortcutSettings"]);
      expect(await service.search({ query: "nothing" })).toEqual([]);
    });

    it("translates the label and adds the count from the status", async () => {
      const service = createCommandService(makeDeps(), [
        {
          id: "a",
          labelKey: "commands.a",
          status: async () => ({ count: 3 }),
        },
        {
          id: "b",
          labelKey: "commands.b",
          status: async () => ({ labelKey: "commands.bDone" }),
        },
      ]);

      expect(await service.search({ query: "" })).toEqual([
        { id: "a", label: "commands.withCount[commands.a|3]" },
        { id: "b", label: "commands.bDone" },
      ]);
    });

    it("shows the plain label when the status fails", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const service = createCommandService(makeDeps(), [
        {
          id: "a",
          labelKey: "commands.a",
          status: vi.fn().mockRejectedValue(new Error("boom")),
        },
      ]);

      expect(await service.search({ query: "" })).toEqual([
        { id: "a", label: "commands.a" },
      ]);
    });

    it("reads the windows only once while building the rows", async () => {
      const deps = makeDeps(twoWindows());
      const service = createCommandService(deps);

      await service.search({ query: "" });

      expect(deps.tabService.getWindows).toHaveBeenCalledTimes(1);
    });
  });
});

describe("COMMANDS", () => {
  const run = (commandId: string, deps: CommandServiceDependencies) =>
    createCommandService(deps).run({ commandId });
  const labels = async (deps: CommandServiceDependencies) =>
    Object.fromEntries(
      (await createCommandService(deps).search({ query: "" })).map((r) => [
        r.id,
        r.label,
      ]),
    );

  it("has unique ids", () => {
    const ids = COMMANDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([
    ["en", en],
    ["ja", ja],
  ])("has a label for every command in the %s locale", (_, messages) => {
    const keys = [
      ...COMMANDS.map((c) => c.labelKey),
      "commands.withCount",
      "commands.alreadyBookmarked",
    ];
    for (const key of keys) {
      const label = key
        .split(".")
        .reduce<unknown>(
          (node, part) =>
            node && typeof node === "object"
              ? (node as Record<string, unknown>)[part]
              : undefined,
          messages,
        );
      expect(typeof label, key).toBe("string");
    }
  });

  it("opens the keyboard shortcut settings in a new tab", async () => {
    const deps = makeDeps();

    await run("openShortcutSettings", deps);

    expect(deps.tabService.create).toHaveBeenCalledWith({
      url: SHORTCUT_SETTINGS_URL,
    });
  });

  it("leaves opening the settings to the UI", () => {
    const command = COMMANDS.find((c) => c.id === OPEN_SETTINGS_COMMAND_ID);
    expect(command).toBeDefined();
    expect(command?.run).toBeUndefined();
  });

  it("shows how many tabs each close command would close", async () => {
    const result = await labels(makeDeps(twoWindows()));

    // 重複: a(2,4) と b(3,6)。前面のタブ 3 を残して 6、a は最後に見たほうを残して 1 つ
    expect(result["close-duplicate-tabs"]).toBe(
      "commands.withCount[commands.closeDuplicateTabs|2]",
    );
    // ほか: 2, 4, 5（固定の 1 と前面の 3 は閉じない）
    expect(result["close-other-tabs"]).toBe(
      "commands.withCount[commands.closeOtherTabs|3]",
    );
    // 右: 4, 5
    expect(result["close-tabs-to-right"]).toBe(
      "commands.withCount[commands.closeTabsToRight|2]",
    );
  });

  it("closes duplicate tabs across windows, keeping the active tab of the current window", async () => {
    const windows = twoWindows();
    const firstA = windows.windows[0]?.tabs[1];
    if (firstA) firstA.lastAccessed = 100;
    const deps = makeDeps(windows);

    await run("close-duplicate-tabs", deps);

    expect(deps.tabService.removeMany).toHaveBeenCalledWith({
      tabIds: [4, 6],
    });
  });

  it("never closes a pinned duplicate", async () => {
    const deps = makeDeps({
      currentWindowId: 1,
      windows: [
        {
          id: 1,
          incognito: false,
          tabs: [
            tab(1, "https://a.example/", { pinned: true, index: 0 }),
            tab(2, "https://a.example/", { index: 1, active: true }),
            tab(3, "https://a.example/", { pinned: true, index: 2 }),
          ],
        },
      ],
    });

    await run("close-duplicate-tabs", deps);

    expect(deps.tabService.removeMany).toHaveBeenCalledWith({ tabIds: [2] });
  });

  it("treats URLs that differ only by the fragment as different pages", async () => {
    const deps = makeDeps({
      currentWindowId: 1,
      windows: [
        {
          id: 1,
          incognito: false,
          tabs: [
            tab(1, "https://mail.example/#inbox", { active: true }),
            tab(2, "https://mail.example/#sent"),
          ],
        },
      ],
    });

    await run("close-duplicate-tabs", deps);

    expect(deps.tabService.removeMany).toHaveBeenCalledWith({ tabIds: [] });
  });

  it("closes the other unpinned tabs of the current window", async () => {
    const deps = makeDeps(twoWindows());

    await run("close-other-tabs", deps);

    expect(deps.tabService.removeMany).toHaveBeenCalledWith({
      tabIds: [2, 4, 5],
    });
  });

  it("closes the unpinned tabs to the right of the active tab", async () => {
    const deps = makeDeps(twoWindows());

    await run("close-tabs-to-right", deps);

    expect(deps.tabService.removeMany).toHaveBeenCalledWith({
      tabIds: [4, 5],
    });
  });

  it("closes nothing when there is no current window", async () => {
    const deps = makeDeps({ windows: [], currentWindowId: undefined });

    expect(await labels(deps)).toMatchObject({
      "close-other-tabs": "commands.withCount[commands.closeOtherTabs|0]",
    });
    await run("close-other-tabs", deps);
    expect(deps.tabService.removeMany).toHaveBeenCalledWith({ tabIds: [] });
  });

  it("sorts the unpinned tabs by domain after the pinned tabs, keeping the order within a domain", async () => {
    const deps = makeDeps({
      currentWindowId: 1,
      windows: [
        {
          id: 1,
          incognito: false,
          tabs: [
            tab(1, "https://z.example/", { pinned: true, index: 0 }),
            tab(2, "https://www.c.example/x", { index: 1 }),
            tab(3, "https://a.example/1", { index: 2 }),
            tab(4, "https://c.example/y", { index: 3 }),
            tab(5, "https://a.example/2", { index: 4 }),
          ],
        },
      ],
    });

    await run("sort-tabs-by-domain", deps);

    expect(deps.tabService.move).toHaveBeenCalledWith({
      tabIds: [3, 5, 2, 4],
      windowId: 1,
      index: 1,
    });
  });

  it("moves the tabs of the other windows into the current window", async () => {
    const windows = twoWindows();
    const otherFirst = windows.windows[1]?.tabs[0];
    if (otherFirst) otherFirst.pinned = true;
    windows.windows.push({
      id: 3,
      incognito: true,
      tabs: [tab(8, "https://secret.example/", { windowId: 3 })],
    });
    const deps = makeDeps(windows);

    await run("merge-windows", deps);

    // 固定したタブは今のウィンドウの固定したタブ（1 つ）の後ろ、ほかは末尾。シークレットは移さない
    expect(deps.tabService.move).toHaveBeenCalledWith({
      tabIds: [6],
      windowId: 1,
      index: 1,
    });
    expect(deps.tabService.move).toHaveBeenCalledWith({
      tabIds: [7],
      windowId: 1,
      index: -1,
    });
  });

  it("reopens the most recently closed tab", async () => {
    const deps = makeDeps();

    await run("reopen-closed-tab", deps);

    expect(deps.sessionService.restore).toHaveBeenCalledWith({});
  });

  describe("bookmark-current-page", () => {
    it("bookmarks the active tab of the last focused window", async () => {
      const deps = makeDeps(twoWindows());

      await run("bookmark-current-page", deps);

      expect(deps.bookmarkService.findByUrl).toHaveBeenCalledWith({
        url: "https://b.example/",
      });
      expect(deps.bookmarkService.add).toHaveBeenCalledWith({
        url: "https://b.example/",
        title: "Tab 3",
      });
    });

    it("does not add the page again and says it is already bookmarked", async () => {
      const deps = makeDeps(twoWindows());
      vi.mocked(deps.bookmarkService.findByUrl).mockResolvedValue([
        { id: "b1", type: "Bookmark", title: "b", url: "https://b.example/" },
      ] as never);

      expect((await labels(deps))["bookmark-current-page"]).toBe(
        "commands.alreadyBookmarked",
      );
      await run("bookmark-current-page", deps);
      expect(deps.bookmarkService.add).not.toHaveBeenCalled();
    });

    it("offers to bookmark a page that is not bookmarked yet", async () => {
      const deps = makeDeps(twoWindows());

      expect((await labels(deps))["bookmark-current-page"]).toBe(
        "commands.bookmarkCurrentPage",
      );
    });

    it("fails when there is no page", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const deps = makeDeps();

      await expect(run("bookmark-current-page", deps)).rejects.toThrow(
        "Failed to run command: bookmark-current-page",
      );
      expect(deps.bookmarkService.add).not.toHaveBeenCalled();
    });
  });
});

describe("tab commands", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const tabCommandIds: string[] = Object.values(TAB_COMMAND_IDS);

  it("leaves out commands that act on selected tabs from the > list", async () => {
    const service = createCommandService(makeDeps(twoWindows()));

    const searched = (await service.search({ query: "" })).map((r) => r.id);
    const listed = service.list().map((c) => c.id);

    for (const id of [...searched, ...listed]) {
      expect(tabCommandIds).not.toContain(id);
    }
    expect(searched).toContain("openShortcutSettings");
  });

  it("does not find tab commands even when the query matches their label", async () => {
    const service = createCommandService(makeDeps(twoWindows()));

    const ids = (await service.search({ query: "commands.pinTab" })).map(
      (r) => r.id,
    );

    expect(ids).not.toContain(TAB_COMMAND_IDS.pin);
  });

  it("rejects a tab command without target tabs", async () => {
    const deps = makeDeps();
    const service = createCommandService(deps);

    await expect(
      service.run({ commandId: TAB_COMMAND_IDS.pin, tabIds: [] }),
    ).rejects.toThrow("No tabs given: pin-tab");
    expect(deps.tabService.setPinned).not.toHaveBeenCalled();
  });

  it.each([
    [TAB_COMMAND_IDS.pin, "setPinned", { tabIds: [1, 2], pinned: true }],
    [TAB_COMMAND_IDS.unpin, "setPinned", { tabIds: [1, 2], pinned: false }],
    [TAB_COMMAND_IDS.mute, "setMuted", { tabIds: [1, 2], muted: true }],
    [TAB_COMMAND_IDS.unmute, "setMuted", { tabIds: [1, 2], muted: false }],
    [TAB_COMMAND_IDS.duplicate, "duplicate", { tabIds: [1, 2] }],
    [TAB_COMMAND_IDS.reload, "reload", { tabIds: [1, 2] }],
    [TAB_COMMAND_IDS.close, "removeMany", { tabIds: [1, 2] }],
  ] as const)("runs %s on the given tabs", async (commandId, method, args) => {
    const deps = makeDeps();
    const service = createCommandService(deps);

    await service.run({ commandId, tabIds: [1, 2] });

    expect(deps.tabService[method]).toHaveBeenCalledWith(args);
  });

  it("moves the selected tabs into one new window in the given order", async () => {
    const deps = makeDeps();
    const service = createCommandService(deps);

    await service.run({
      commandId: TAB_COMMAND_IDS.moveToNewWindow,
      tabIds: [3, 1, 2],
    });

    expect(deps.tabService.createWindowWithTab).toHaveBeenCalledWith({
      tabId: 3,
    });
    expect(deps.tabService.move).toHaveBeenCalledWith({
      tabIds: [1, 2],
      windowId: 77,
      index: -1,
    });
  });

  it("bookmarks each given tab with its title and URL, skipping pages already bookmarked", async () => {
    const deps = makeDeps(twoWindows());
    vi.mocked(deps.bookmarkService.findByUrl).mockImplementation(
      async ({ url }) =>
        url === "https://b.example/"
          ? ([{ id: "x" }] as Awaited<
              ReturnType<typeof deps.bookmarkService.findByUrl>
            >)
          : [],
    );
    const service = createCommandService(deps);

    await service.run({
      commandId: TAB_COMMAND_IDS.bookmark,
      tabIds: [4, 3, 2],
    });

    expect(deps.bookmarkService.add).toHaveBeenCalledTimes(2);
    expect(deps.bookmarkService.add).toHaveBeenNthCalledWith(1, {
      url: "https://a.example/",
      title: "Tab 4",
    });
    expect(deps.bookmarkService.add).toHaveBeenNthCalledWith(2, {
      url: "https://a.example/",
      title: "Tab 2",
    });
  });

  it("fails to bookmark when none of the tabs exist any more", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = makeDeps(twoWindows());
    const service = createCommandService(deps);

    await expect(
      service.run({ commandId: TAB_COMMAND_IDS.bookmark, tabIds: [99] }),
    ).rejects.toThrow("Failed to run command: bookmark-tab");
    expect(deps.bookmarkService.add).not.toHaveBeenCalled();
  });
});
