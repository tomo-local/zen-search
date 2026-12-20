import { describe, expect, it } from "vitest";
import { CHROME_PAGES } from "./constants";
import { createChromePageService } from "./service";
import type { ChromePageEntry } from "./types";

const PAGES: ChromePageEntry[] = [
  {
    id: "settings",
    url: "chrome://settings",
    name: { en: "Settings", ja: "設定" },
    aliases: ["preferences"],
  },
  {
    id: "extensionShortcuts",
    url: "chrome://extensions/shortcuts",
    name: {
      en: "Extension keyboard shortcuts",
      ja: "拡張機能のショートカット",
    },
    aliases: ["hotkeys", "ショートカット"],
  },
  {
    id: "clearBrowsingData",
    url: "chrome://settings/clearBrowserData",
    name: { en: "Clear browsing data", ja: "閲覧履歴データの削除" },
    aliases: ["clear cache"],
  },
];

const makeService = (language = "en") =>
  createChromePageService({ pages: PAGES, getLanguage: () => language });

const idsOf = (rows: { data: { pageId: string } }[]) =>
  rows.map((r) => r.data.pageId);

describe("createChromePageService", () => {
  it("returns every page in list order for an empty query", async () => {
    const rows = await makeService().query({ query: "" });

    expect(idsOf(rows)).toEqual([
      "settings",
      "extensionShortcuts",
      "clearBrowsingData",
    ]);
    expect(rows[0]?.score).toBeUndefined();
  });

  it("builds a row that opens the chrome:// URL", async () => {
    const [row] = await makeService().query({ query: "settings" });

    expect(row).toEqual({
      id: "chrome-page-settings",
      type: "ChromePage",
      title: "Settings",
      url: "chrome://settings",
      data: {
        pageId: "settings",
        url: "chrome://settings",
        title: "Settings",
      },
      score: 0,
    });
  });

  it("puts the exact name first and pages that only start with it after", async () => {
    const rows = await makeService().query({ query: "settings" });

    expect(idsOf(rows)).toEqual(["settings", "clearBrowsingData"]);
    expect(rows[1]?.score).toBeGreaterThan(rows[0]?.score ?? 0);
  });

  it("matches the start of a word inside the name", async () => {
    const rows = await makeService().query({ query: "shortcuts" });

    expect(idsOf(rows)).toEqual(["extensionShortcuts"]);
  });

  it("matches English and Japanese aliases in any UI language", async () => {
    expect(idsOf(await makeService("ja").query({ query: "hotkeys" }))).toEqual([
      "extensionShortcuts",
    ]);
    expect(idsOf(await makeService("en").query({ query: "設定" }))).toEqual([
      "settings",
    ]);
  });

  it("matches katakana aliases typed in hiragana", async () => {
    const rows = await makeService().query({ query: "しょーとかっと" });

    expect(idsOf(rows)).toEqual(["extensionShortcuts"]);
  });

  it("matches multi-word aliases", async () => {
    const rows = await makeService().query({ query: "clear cache" });

    expect(idsOf(rows)).toEqual(["clearBrowsingData"]);
  });

  it("ignores a leading chrome word or chrome:// scheme", async () => {
    expect(
      idsOf(await makeService().query({ query: "chrome settings" }))[0],
    ).toBe("settings");
    expect(
      idsOf(await makeService().query({ query: "chrome://extensions/sh" })),
    ).toEqual(["extensionShortcuts"]);
  });

  it("shows the Japanese name when the UI language is Japanese", async () => {
    const [row] = await makeService("ja").query({ query: "settings" });

    expect(row?.title).toBe("設定");
    expect(row?.data.title).toBe("設定");
  });

  it("does not match a single character", async () => {
    expect(await makeService().query({ query: "s" })).toEqual([]);
  });

  it("does not match unrelated words", async () => {
    expect(await makeService().query({ query: "react hooks" })).toEqual([]);
  });

  it("limits the number of rows to the count", async () => {
    const rows = await makeService().query({
      query: "",
      option: { count: 2 },
    });

    expect(rows).toHaveLength(2);
  });
});

describe("CHROME_PAGES", () => {
  it("has unique ids and chrome:// URLs", () => {
    const ids = CHROME_PAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const page of CHROME_PAGES) {
      expect(page.url).toMatch(/^chrome:\/\/[a-z-]+/);
    }
  });

  it("finds the pages named in the issue by their usual words", async () => {
    const service = createChromePageService({ getLanguage: () => "en" });
    const first = async (query: string) =>
      (await service.query({ query }))[0]?.url;

    expect(await first("settings")).toBe("chrome://settings");
    expect(await first("extensions")).toBe("chrome://extensions");
    expect(await first("downloads")).toBe("chrome://downloads");
    expect(await first("history")).toBe("chrome://history");
    expect(await first("flags")).toBe("chrome://flags");
    expect(await first("passwords")).toBe(
      "chrome://password-manager/passwords",
    );
    expect(await first("拡張機能")).toBe("chrome://extensions");
    expect(await first("ダウンロード")).toBe("chrome://downloads");
  });
});
