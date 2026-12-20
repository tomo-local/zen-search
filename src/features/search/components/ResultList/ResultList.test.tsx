import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Kind, Result } from "@/services/result";
import SearchInput from "../SearchInput/SearchInput";
import ResultList, { resultOptionId } from "./ResultList";

// node 環境には chrome.i18n が無いため、キーをそのまま返す
vi.mock("@/shared/hooks/useTranslation", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const items = [
  {
    id: "tab-1",
    type: "Tab",
    data: { id: 1, title: "Tab", url: "https://a.example", windowId: 1 },
  },
  {
    id: "bookmark-1",
    type: "Bookmark",
    data: { id: "1", title: "Bookmark", url: "https://b.example" },
  },
  {
    id: "history-1",
    type: "History",
    data: { id: "1", title: "History", url: "https://c.example" },
  },
  {
    id: "session:abc",
    type: "Session",
    data: { sessionId: "abc", kind: "tab", title: "Closed", tabCount: 1 },
  },
  {
    id: "suggestion-Yahoo Japan-東京 天気",
    type: "Suggestion",
    data: { type: "Yahoo Japan", title: "東京 天気", url: "https://d.example" },
  },
  {
    id: "calculation-1 + 1",
    type: "Action.Calculation",
    data: { expression: "1 + 1", result: "2", url: "" },
  },
  {
    id: "open-url-https://example.com/a b",
    type: "Action.OpenUrl",
    data: { url: "https://example.com/a b" },
  },
] as unknown as Result<Kind>[];

const parse = (html: string) => {
  const ids = [...html.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
  const options = [...html.matchAll(/<button[^>]*role="option"[^>]*>/g)].map(
    (m) => m[0],
  );
  return { ids, options };
};

describe("resultOptionId", () => {
  it("keeps result ids of different kinds distinct", () => {
    // ブックマークと履歴の data.id は同じ "1" でも、行の id は重ならない
    expect(resultOptionId("bookmark-1")).not.toBe(resultOptionId("history-1"));
  });

  it("produces ids without whitespace", () => {
    const id = resultOptionId("suggestion-Yahoo Japan-東京 天気");
    expect(id).not.toMatch(/\s/);
  });

  it("is one-to-one for ids that differ only in symbols", () => {
    expect(resultOptionId("calculation-1 + 1")).not.toBe(
      resultOptionId("calculation-1_+_1"),
    );
  });
});

describe("ResultList", () => {
  it("renders a labelled listbox with one option per result", () => {
    const html = renderToStaticMarkup(
      <ResultList id="list" label="Results" items={items} selectedIndex={1} />,
    );
    expect(html).toMatch(/<ul[^>]*id="list"[^>]*role="listbox"/);
    expect(html).toContain('aria-label="Results"');
    const { options } = parse(html);
    expect(options).toHaveLength(items.length);
  });

  it("marks only the selected row with aria-selected", () => {
    const html = renderToStaticMarkup(
      <ResultList id="list" items={items} selectedIndex={1} />,
    );
    const { options } = parse(html);
    const selected = options.filter((o) => o.includes('aria-selected="true"'));
    expect(selected).toHaveLength(1);
    expect(selected[0]).toContain(`id="${resultOptionId("bookmark-1")}"`);
    expect(
      options.filter((o) => o.includes('aria-selected="false"')),
    ).toHaveLength(items.length - 1);
  });

  it("gives every element a unique DOM id", () => {
    const html = renderToStaticMarkup(
      <ResultList id="list" items={items} selectedIndex={0} />,
    );
    const { ids } = parse(html);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of items) {
      expect(ids).toContain(resultOptionId(item.id));
    }
  });

  it("wraps options in presentational list items", () => {
    const html = renderToStaticMarkup(
      <ResultList id="list" items={items} selectedIndex={0} />,
    );
    const listItems = html.match(/<li\s[^>]*>/g) ?? [];
    expect(listItems).toHaveLength(items.length);
    for (const li of listItems) expect(li).toContain('role="none"');
  });

  it("hides the close button from assistive technology", () => {
    const html = renderToStaticMarkup(
      <ResultList
        id="list"
        items={items}
        selectedIndex={0}
        onCloseTab={() => {}}
      />,
    );
    // × は option の外に置き、支援技術からは隠す（Shift+Delete で閉じられる）
    expect(html).toMatch(
      /<div[^>]*aria-hidden="true"[^>]*><button[^>]*tabindex="-1"[^>]*aria-label="actions.closeTab"/,
    );
  });

  describe("close-tab hint", () => {
    const render = (
      props: Partial<React.ComponentProps<typeof ResultList>> = {},
    ) =>
      renderToStaticMarkup(
        <ResultList
          id="list"
          items={items}
          selectedIndex={0}
          onCloseTab={() => {}}
          closeTabHint="Press Shift+Delete to close the tab"
          {...props}
        />,
      );
    const tabOption = (html: string) =>
      parse(html).options.find((option) =>
        option.includes(`id="${resultOptionId("tab-1")}"`),
      ) ?? "";

    it("exposes Shift+Delete on tab options and describes it with one shared element", () => {
      const html = render({
        items: [...items, { ...items[0], id: "tab-2" } as Result<Kind>],
      });
      const describedBy = [...html.matchAll(/aria-describedby="([^"]*)"/g)].map(
        (m) => m[1],
      );
      // タブ行は2つあるが、説明の要素は1つを共有する
      expect(describedBy).toEqual([
        "list-close-tab-hint",
        "list-close-tab-hint",
      ]);
      expect(html.match(/id="list-close-tab-hint"/g)).toHaveLength(1);
      expect(tabOption(html)).toContain('aria-keyshortcuts="Shift+Delete"');
      expect(html).toMatch(
        /<span id="list-close-tab-hint" class="sr-only">Press Shift\+Delete to close the tab<\/span>/,
      );
    });

    it("keeps the hint element outside the listbox", () => {
      const html = render();
      expect(html).toMatch(/<\/ul><span id="list-close-tab-hint"/);
    });

    it("does not add the attributes to rows other than tabs", () => {
      const html = render();
      const others = parse(html).options.filter(
        (option) => !option.includes(`id="${resultOptionId("tab-1")}"`),
      );
      expect(others).toHaveLength(items.length - 1);
      for (const option of others) {
        expect(option).not.toContain("aria-keyshortcuts");
        expect(option).not.toContain("aria-describedby");
      }
    });

    it("omits the hint when tabs cannot be closed", () => {
      const html = render({ onCloseTab: undefined });
      expect(tabOption(html)).not.toContain("aria-keyshortcuts");
      expect(tabOption(html)).not.toContain("aria-describedby");
      expect(html).not.toContain("close-tab-hint");
    });

    it("omits the hint when there are no tab rows", () => {
      const html = render({ items: items.slice(1) });
      expect(html).not.toContain("close-tab-hint");
    });
  });

  it("does not render a listbox when there are no results", () => {
    const html = renderToStaticMarkup(<ResultList id="list" items={[]} />);
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain('role="option"');
  });
});

describe("ResultList error row", () => {
  const renderError = (withItems: boolean) =>
    renderToStaticMarkup(
      <ResultList
        id="list"
        items={withItems ? items : []}
        selectedIndex={0}
        errorMessage="Search failed"
        onRetry={() => {}}
      />,
    );

  it("announces the error as an alert instead of an option", () => {
    const html = renderError(false);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Search failed");
    expect(html).not.toContain('role="option"');
  });

  it("does not render a listbox while the error row is shown", () => {
    for (const withItems of [false, true]) {
      const html = renderError(withItems);
      expect(html).not.toContain('role="listbox"');
      expect(html).not.toContain('role="option"');
    }
  });
});

describe("SearchInput", () => {
  const render = (props: Partial<Parameters<typeof SearchInput>[0]>) =>
    renderToStaticMarkup(
      <SearchInput
        value=""
        onCompositionStart={() => {}}
        onCompositionEnd={() => {}}
        {...props}
      />,
    );

  it("is a labelled combobox that controls the result list", () => {
    const html = render({ listboxId: "list", expanded: true });
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-label="ui.searchLabel"');
    expect(html).toContain('aria-controls="list"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('aria-autocomplete="list"');
  });

  it("drops aria-activedescendant while collapsed", () => {
    const html = render({
      listboxId: "list",
      expanded: false,
      activeDescendantId: "result-tab-1",
    });
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("aria-activedescendant");
  });

  it("points aria-activedescendant at an option rendered by ResultList", () => {
    const selectedIndex = 4;
    const input = render({
      listboxId: "list",
      expanded: true,
      activeDescendantId: resultOptionId(items[selectedIndex]?.id ?? ""),
    });
    const list = renderToStaticMarkup(
      <ResultList id="list" items={items} selectedIndex={selectedIndex} />,
    );
    const active = input.match(/aria-activedescendant="([^"]*)"/)?.[1];
    expect(active).toBeDefined();
    const selectedOption = parse(list).options.find((o) =>
      o.includes('aria-selected="true"'),
    );
    expect(selectedOption).toContain(`id="${active}"`);
  });
});
