import { describe, expect, it, vi } from "vitest";
import type { Kind, Result } from "@/services/result/types";
import type { Suggestion } from "@/services/suggestion/types";
import {
  createOmniboxHandlers,
  describeResult,
  escapeOmniboxXml,
  OMNIBOX_SUGGESTION_COUNT,
  type OmniboxDependencies,
  omniboxFilters,
  toHttpUrl,
  toOmniboxResults,
  toOpenDisposition,
} from "./omnibox";

const page = (
  type: Kind,
  title: string,
  url: string,
  data: object = {},
): Result<Kind> =>
  ({ id: `${type}-${url}`, type, title, url, data }) as Result<Kind>;

const tab = (title: string, url: string) =>
  page("Tab", title, url, { id: 7, windowId: 3 });

const makeDeps = (results: Result<Kind>[] = []) => {
  const deps = {
    queryLocal: vi
      .fn<OmniboxDependencies["queryLocal"]>()
      .mockResolvedValue(results),
    getSearchEngines: vi
      .fn<OmniboxDependencies["getSearchEngines"]>()
      .mockResolvedValue(["google", "bing"]),
    directSearch: vi.fn<OmniboxDependencies["directSearch"]>(
      ({ query, searchEngines }) => [
        {
          url: `https://${searchEngines[0]}.example/search?q=${encodeURIComponent(query)}`,
        } as Suggestion,
      ],
    ),
    createTab: vi
      .fn<OmniboxDependencies["createTab"]>()
      .mockResolvedValue(undefined),
    updateTab: vi
      .fn<OmniboxDependencies["updateTab"]>()
      .mockResolvedValue(undefined),
    setDefaultSuggestion: vi.fn<OmniboxDependencies["setDefaultSuggestion"]>(),
    t: { switchToTab: () => "Switch to Tab", noResults: () => "None: %s" },
    logError: vi.fn<OmniboxDependencies["logError"]>(),
  };
  return deps satisfies OmniboxDependencies;
};

describe("escapeOmniboxXml", () => {
  it("escapes XML special characters and removes control characters", () => {
    expect(escapeOmniboxXml(`a & b <c> "d" 'e'\nf`)).toBe(
      "a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos; f",
    );
  });
});

describe("describeResult", () => {
  it("shows the title and the URL", () => {
    expect(
      describeResult(
        page("Bookmark", "Tom & Jerry", "https://e.com/?a=1&b=2"),
        "Switch to Tab",
      ),
    ).toBe("Tom &amp; Jerry - <url>https://e.com/?a=1&amp;b=2</url>");
  });

  it("marks a tab as switching to it", () => {
    expect(describeResult(tab("Docs", "https://d.com/"), "Switch to Tab")).toBe(
      "<dim>Switch to Tab:</dim> Docs - <url>https://d.com/</url>",
    );
  });

  it("shows the URL only once when the title is the URL", () => {
    expect(
      describeResult(
        page("Action.OpenUrl", "https://github.com", "https://github.com"),
        "Switch to Tab",
      ),
    ).toBe("<url>https://github.com</url>");
  });
});

describe("toOmniboxResults", () => {
  it("drops rows without a URL and repeated URLs", () => {
    const rows = [
      page("Action.Command", "Close tab", ""),
      page("History", "A", "https://a.com/"),
      page("Bookmark", "A again", "https://a.com/"),
    ];
    expect(toOmniboxResults(rows).map((r) => r.title)).toEqual(["A"]);
  });
});

describe("toHttpUrl", () => {
  it.each([
    ["https://github.com/search?q=react", "https://github.com/search?q=react"],
    ["http://localhost:3000/", "http://localhost:3000/"],
    ["gh react", null],
    ["github.com", null],
    ["javascript:alert(1)", null],
    ["https://a.com/ b", null],
  ])("%s -> %s", (text, expected) => {
    expect(toHttpUrl(text)).toBe(expected);
  });
});

describe("toOpenDisposition", () => {
  it.each([
    ["currentTab", "currentTab"],
    ["newForegroundTab", "foreground"],
    ["newBackgroundTab", "background"],
  ] as const)("maps %s to %s", (from, to) => {
    expect(toOpenDisposition(from)).toBe(to);
  });
});

describe("omniboxFilters", () => {
  it("asks for local tabs, bookmarks, history, Chrome pages and open-URL rows only", () => {
    expect(omniboxFilters("react")).toEqual(
      expect.objectContaining({
        query: "react",
        scope: "local",
        categories: [
          "Action.OpenUrl",
          "Tab",
          "Bookmark",
          "History",
          "ChromePage",
        ],
      }),
    );
  });
});

describe("createOmniboxHandlers", () => {
  describe("onInputChanged", () => {
    it("makes the top result the default and lists the rest", async () => {
      const results = Array.from({ length: 10 }, (_, i) =>
        page("History", `Page ${i}`, `https://p${i}.com/`),
      );
      const deps = makeDeps(results);
      const suggest = vi.fn();

      await createOmniboxHandlers(deps).onInputChanged(" page ", suggest);

      expect(deps.queryLocal).toHaveBeenCalledWith("page");
      expect(deps.setDefaultSuggestion).toHaveBeenCalledWith(
        "Page 0 - <url>https://p0.com/</url>",
      );
      const listed = suggest.mock.calls[0]?.[0];
      expect(listed).toHaveLength(OMNIBOX_SUGGESTION_COUNT);
      expect(listed[0]).toEqual({
        content: "https://p1.com/",
        description: "Page 1 - <url>https://p1.com/</url>",
      });
    });

    it("shows the no-results text when nothing matches", async () => {
      const deps = makeDeps([]);
      const suggest = vi.fn();

      await createOmniboxHandlers(deps).onInputChanged("zzz", suggest);

      expect(deps.setDefaultSuggestion).toHaveBeenCalledWith("None: %s");
      expect(suggest).toHaveBeenCalledWith([]);
    });

    it("ignores an answer that arrives after a newer input", async () => {
      let resolveFirst: (rows: Result<Kind>[]) => void = () => {};
      const deps = makeDeps();
      deps.queryLocal
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveFirst = resolve;
            }),
        )
        .mockResolvedValueOnce([page("History", "New", "https://new.com/")]);
      const handlers = createOmniboxHandlers(deps);
      const suggest = vi.fn();

      const first = handlers.onInputChanged("o", suggest);
      await handlers.onInputChanged("ne", suggest);
      resolveFirst([page("History", "Old", "https://old.com/")]);
      await first;

      expect(deps.setDefaultSuggestion).toHaveBeenCalledTimes(1);
      expect(deps.setDefaultSuggestion).toHaveBeenCalledWith(
        "New - <url>https://new.com/</url>",
      );
    });
  });

  describe("onInputEntered", () => {
    it("opens a picked suggestion with the chosen disposition", async () => {
      const deps = makeDeps([
        page("History", "A", "https://a.com/"),
        page("Bookmark", "B", "https://b.com/"),
      ]);
      const handlers = createOmniboxHandlers(deps);
      await handlers.onInputChanged("x", vi.fn());

      await handlers.onInputEntered("https://b.com/", "newBackgroundTab");

      expect(deps.createTab).toHaveBeenCalledWith({
        url: "https://b.com/",
        disposition: "background",
      });
    });

    it("switches to a tab instead of opening its URL again", async () => {
      const deps = makeDeps([
        page("History", "A", "https://a.com/"),
        tab("Docs", "https://d.com/"),
      ]);
      const handlers = createOmniboxHandlers(deps);
      await handlers.onInputChanged("x", vi.fn());

      await handlers.onInputEntered("https://d.com/", "newForegroundTab");

      expect(deps.updateTab).toHaveBeenCalledWith({ tabId: 7, windowId: 3 });
      expect(deps.createTab).not.toHaveBeenCalled();
    });

    it("opens the top result for typed text in the current tab", async () => {
      const deps = makeDeps([
        page(
          "Action.OpenUrl",
          "Search GitHub",
          "https://github.com/search?q=react",
        ),
      ]);

      await createOmniboxHandlers(deps).onInputEntered(
        "gh react",
        "currentTab",
      );

      expect(deps.queryLocal).toHaveBeenCalledWith("gh react");
      expect(deps.createTab).toHaveBeenCalledWith({
        url: "https://github.com/search?q=react",
        disposition: "currentTab",
      });
    });

    it("searches with the first search engine when nothing matches", async () => {
      const deps = makeDeps([]);

      await createOmniboxHandlers(deps).onInputEntered("a&b", "currentTab");

      expect(deps.directSearch).toHaveBeenCalledWith({
        query: "a&b",
        searchEngines: ["google"],
      });
      expect(deps.createTab).toHaveBeenCalledWith({
        url: "https://google.example/search?q=a%26b",
        disposition: "currentTab",
      });
    });

    it("opens a picked URL even after the service worker restarted", async () => {
      // 候補を出したのとは別の（作り直した）関数で受ける = 覚えていた候補が無い
      const deps = makeDeps([page("History", "Other", "https://other.com/")]);

      await createOmniboxHandlers(deps).onInputEntered(
        "https://b.com/?q=a b",
        "newForegroundTab",
      );
      await createOmniboxHandlers(deps).onInputEntered(
        "https://b.com/page",
        "newForegroundTab",
      );

      expect(deps.createTab).toHaveBeenCalledTimes(2);
      expect(deps.createTab).toHaveBeenLastCalledWith({
        url: "https://b.com/page",
        disposition: "foreground",
      });
      expect(deps.directSearch).not.toHaveBeenCalled();
    });

    it("logs instead of throwing when opening fails", async () => {
      const deps = makeDeps([page("History", "A", "https://a.com/")]);
      deps.createTab.mockRejectedValue(new Error("boom"));

      await createOmniboxHandlers(deps).onInputEntered("a", "currentTab");

      expect(deps.logError).toHaveBeenCalled();
    });
  });
});
