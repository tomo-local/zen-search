import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HighlightedText from "./HighlightedText";

const render = (text: string, ranges?: { start: number; end: number }[]) =>
  renderToStaticMarkup(createElement(HighlightedText, { text, ranges }));
const textOf = (html: string) => html.replace(/<[^>]+>/g, "");

describe("HighlightedText", () => {
  it("wraps each range in a bold span and keeps the text the same", () => {
    const html = render("React and react", [
      { start: 0, end: 5 },
      { start: 10, end: 15 },
    ]);

    expect(html).toBe(
      '<span class="font-bold dark:text-white">React</span> and <span class="font-bold dark:text-white">react</span>',
    );
    expect(textOf(html)).toBe("React and react");
  });

  it("renders plain text without ranges", () => {
    expect(render("React")).toBe("React");
    expect(render("React", [])).toBe("React");
  });

  it("ignores ranges that do not fit the text", () => {
    const html = render("React", [
      { start: 2, end: 9 },
      { start: 3, end: 1 },
    ]);

    expect(html).toBe("React");
  });

  it("escapes the text like plain text", () => {
    expect(render("<b>a</b>", [{ start: 3, end: 4 }])).toBe(
      '&lt;b&gt;<span class="font-bold dark:text-white">a</span>&lt;/b&gt;',
    );
  });
});
