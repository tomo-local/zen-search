import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { defaultClassName } from "@/shared/components/ButtonItem/ButtonItem";
import OpenUrlItem from "./OpenUrlItem";

// node 環境には chrome.i18n が無いため、キーをそのまま返す
vi.mock("@/shared/hooks/useTranslation", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe("OpenUrlItem", () => {
  it("shows the URL for a bare URL row", () => {
    const html = renderToStaticMarkup(
      <OpenUrlItem
        item={{ data: { url: "https://github.com" } }}
        selected={false}
      />,
    );
    expect(html).toContain("https://github.com");
    expect(html).not.toContain(defaultClassName.subLabel);
  });

  it("shows the label and the domain for a keyword search row", () => {
    const html = renderToStaticMarkup(
      <OpenUrlItem
        item={{
          data: {
            url: "https://github.com/search?q=react",
            label: "Search GitHub for react",
          },
        }}
        selected={false}
      />,
    );
    expect(html).toContain("Search GitHub for react");
    expect(html).toContain(">github.com<");
    expect(html).not.toContain("search?q=react");
  });
});
