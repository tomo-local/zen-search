import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { defaultClassName } from "@/shared/components/ButtonItem/ButtonItem";
import BookmarkItem from "../BookmarkItem/BookmarkItem";
import HistoryItem from "./HistoryItem";

// node 環境には chrome.i18n が無いため、キーをそのまま返す
vi.mock("@/shared/hooks/useTranslation", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const render = (title: string, url: string) =>
  renderToStaticMarkup(
    <HistoryItem item={{ data: { id: "1", title, url } }} selected={false} />,
  );

describe("HistoryItem", () => {
  it("shows the title and the domain", () => {
    const html = render("Example Page", "https://www.example.com/a");
    expect(html).toContain("Example Page");
    expect(html).toContain(">example.com<");
    expect(html).toContain(defaultClassName.subLabel);
  });

  it("falls back to the URL when the title is empty", () => {
    const html = render("", "https://example.com/some/page");
    expect(html).toContain(">https://example.com/some/page<");
    // URL を出しているときはドメインを重ねて出さない
    expect(html).not.toContain(">example.com<");
  });

  it("omits the domain when the URL has no host", () => {
    const html = render("Local file", "file:///Users/me/a.txt");
    expect(html).toContain("Local file");
    expect(html).not.toContain(defaultClassName.subLabel);
  });
});

describe("BookmarkItem", () => {
  it("shows the domain next to the title like HistoryItem", () => {
    const html = renderToStaticMarkup(
      <BookmarkItem
        item={{
          data: { id: "1", title: "Docs", url: "https://docs.example.com/x" },
        }}
        selected={false}
      />,
    );
    expect(html).toContain("Docs");
    expect(html).toContain(">docs.example.com<");
  });
});
