import { describe, expect, it } from "vitest";
import { convertTabToData } from "./converter";

describe("convertTabToData", () => {
  it("derives the result id from the Chrome tab id so that it is stable across searches", () => {
    const tab = { id: 42, title: "a", url: "https://a.example/" };

    const first = convertTabToData(tab as chrome.tabs.Tab);
    const second = convertTabToData(tab as chrome.tabs.Tab);

    expect(first.id).toBe("tab-42");
    expect(second.id).toBe(first.id);
  });

  it("gives different ids to different tabs with the same URL", () => {
    const a = convertTabToData({
      id: 1,
      url: "https://a.example/",
    } as chrome.tabs.Tab);
    const b = convertTabToData({
      id: 2,
      url: "https://a.example/",
    } as chrome.tabs.Tab);

    expect(a.id).not.toBe(b.id);
  });
});
