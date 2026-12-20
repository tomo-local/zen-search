import { describe, expect, it } from "vitest";
import type { Kind, Result } from "@/services/result/types";
import {
  buildTabActionRows,
  copyFormatOf,
  copyTextOf,
  formatCopyText,
  hasCopyableUrl,
  isActionMenuKey,
} from "./helper";

const key = (overrides: Partial<Parameters<typeof isActionMenuKey>[0]>) => ({
  key: "k",
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...overrides,
});

describe("isActionMenuKey", () => {
  it("matches Cmd+K on Mac and Ctrl+K elsewhere", () => {
    expect(isActionMenuKey(key({ metaKey: true }), true)).toBe(true);
    expect(isActionMenuKey(key({ ctrlKey: true }), false)).toBe(true);
  });

  it("does not match the other platform's modifier", () => {
    expect(isActionMenuKey(key({ ctrlKey: true }), true)).toBe(false);
    expect(isActionMenuKey(key({ metaKey: true }), false)).toBe(false);
  });

  it("does not match K alone or with Shift", () => {
    expect(isActionMenuKey(key({}), true)).toBe(false);
    expect(isActionMenuKey(key({ metaKey: true, shiftKey: true }), true)).toBe(
      false,
    );
  });
});

describe("copyFormatOf", () => {
  it("copies the URL with Cmd/Ctrl+C", () => {
    expect(copyFormatOf(key({ key: "c", metaKey: true }), true)).toBe("url");
    expect(copyFormatOf(key({ key: "c", ctrlKey: true }), false)).toBe("url");
  });

  it("copies a Markdown link with Cmd/Ctrl+Shift+C whatever the case of the key", () => {
    expect(
      copyFormatOf(key({ key: "C", metaKey: true, shiftKey: true }), true),
    ).toBe("markdown");
    expect(
      copyFormatOf(key({ key: "c", ctrlKey: true, shiftKey: true }), false),
    ).toBe("markdown");
  });

  it("ignores C without the platform modifier or with Alt", () => {
    expect(copyFormatOf(key({ key: "c" }), true)).toBeNull();
    expect(copyFormatOf(key({ key: "c", ctrlKey: true }), true)).toBeNull();
    expect(
      copyFormatOf(key({ key: "c", metaKey: true, altKey: true }), true),
    ).toBeNull();
  });
});

const row = (type: Kind, title: string, url: string, data: object = {}) =>
  ({ id: `${type}-${url}`, type, title, url, data }) as unknown as Result<Kind>;

describe("formatCopyText", () => {
  it("returns the URL as it is", () => {
    expect(formatCopyText({ title: "A", url: "https://a.test/x" }, "url")).toBe(
      "https://a.test/x",
    );
  });

  it("builds a Markdown link from the title and URL", () => {
    expect(
      formatCopyText({ title: "Example", url: "https://a.test/" }, "markdown"),
    ).toBe("[Example](https://a.test/)");
  });

  it("escapes brackets in the title and parentheses in the URL", () => {
    expect(
      formatCopyText(
        { title: "[WIP] a\\b", url: "https://a.test/wiki/Foo_(bar)" },
        "markdown",
      ),
    ).toBe("[\\[WIP\\] a\\\\b](https://a.test/wiki/Foo_%28bar%29)");
  });

  it("uses the URL as the text when the title is empty", () => {
    expect(
      formatCopyText({ title: " ", url: "https://a.test/" }, "markdown"),
    ).toBe("[https://a.test/](https://a.test/)");
  });
});

describe("hasCopyableUrl", () => {
  it("accepts rows that open a page", () => {
    expect(hasCopyableUrl(row("Tab", "A", "https://a.test/"))).toBe(true);
    expect(hasCopyableUrl(row("Bookmark", "A", "https://a.test/"))).toBe(true);
  });

  it("accepts a Chrome page row and a keyword search row", () => {
    expect(
      hasCopyableUrl(row("ChromePage", "Settings", "chrome://settings")),
    ).toBe(true);
    expect(
      hasCopyableUrl(
        row("Action.OpenUrl", "gh react", "https://github.com/search?q=react", {
          label: "GitHub",
        }),
      ),
    ).toBe(true);
  });

  it("rejects rows without a URL and calculation rows", () => {
    expect(hasCopyableUrl(row("Action.Command", "X", ""))).toBe(false);
    expect(
      hasCopyableUrl(
        row("Action.Calculation", "1+1", "https://www.google.com/search?q=1+1"),
      ),
    ).toBe(false);
  });
});

describe("copyTextOf", () => {
  it("joins several rows with new lines", () => {
    expect(
      copyTextOf(
        [
          row("Tab", "A", "https://a.test/"),
          row("Tab", "B", "https://b.test/"),
        ],
        "markdown",
      ),
    ).toBe("[A](https://a.test/)\n[B](https://b.test/)");
  });

  it("returns null when nothing can be copied", () => {
    expect(copyTextOf([row("Action.Copy", "X", "")], "url")).toBeNull();
    expect(copyTextOf([], "url")).toBeNull();
  });
});

describe("buildTabActionRows", () => {
  const t = (k: string) => k;
  const tab = (id: number, data: object = {}) =>
    ({
      id: `tab-${id}`,
      type: "Tab",
      title: `T${id}`,
      url: `https://${id}.test/`,
      data: { id, pinned: false, mutedInfo: { muted: false }, ...data },
    }) as unknown as Result<"Tab">;
  const commandIds = (rows: ReturnType<typeof buildTabActionRows>) =>
    rows.flatMap((r) =>
      r.type === "Action.Command"
        ? [(r as Result<"Action.Command">).data.commandId]
        : [],
    );

  it("lists the actions in order with the copy rows before bookmarking", () => {
    const rows = buildTabActionRows([tab(1)], t);

    expect(rows.map((r) => r.title)).toEqual([
      "commands.pinTab",
      "commands.muteTab",
      "commands.duplicateTab",
      "commands.reloadTab",
      "commands.moveTabToNewWindow",
      "commands.closeTab",
      "tabActions.copyUrl",
      "tabActions.copyMarkdown",
      "commands.bookmarkTab",
    ]);
  });

  it("targets every given tab", () => {
    const rows = buildTabActionRows([tab(1), tab(2)], t);
    const command = rows[0] as Result<"Action.Command">;

    expect(command.data.tabIds).toEqual([1, 2]);
    expect(command.url).toBe("");
  });

  it("offers unpin and unmute only when every tab is pinned or muted", () => {
    const all = buildTabActionRows(
      [
        tab(1, { pinned: true, mutedInfo: { muted: true } }),
        tab(2, { pinned: true, mutedInfo: { muted: true } }),
      ],
      t,
    );
    const mixed = buildTabActionRows(
      [tab(1, { pinned: true, mutedInfo: { muted: true } }), tab(2)],
      t,
    );

    expect(commandIds(all).slice(0, 2)).toEqual(["unpin-tab", "unmute-tab"]);
    expect(commandIds(mixed).slice(0, 2)).toEqual(["pin-tab", "mute-tab"]);
  });

  it("copies the URLs and Markdown links of all the tabs", () => {
    const rows = buildTabActionRows([tab(1), tab(2)], t);
    const copies = rows.filter(
      (r) => r.type === "Action.Copy",
    ) as Result<"Action.Copy">[];

    expect(copies.map((r) => r.data.value)).toEqual([
      "https://1.test/\nhttps://2.test/",
      "[T1](https://1.test/)\n[T2](https://2.test/)",
    ]);
  });

  it("leaves out the copy rows when the tabs have no URL", () => {
    const rows = buildTabActionRows(
      [tab(1, {})].map((r) => ({ ...r, url: "" })),
      t,
    );

    expect(rows.some((r) => r.type === "Action.Copy")).toBe(false);
  });

  it("returns no rows without target tabs", () => {
    expect(buildTabActionRows([], t)).toEqual([]);
  });

  it("gives each row an id that does not clash with search results", () => {
    const ids = buildTabActionRows([tab(1)], t).map((r) => r.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith("tab-action-")).toBe(true);
  });
});
