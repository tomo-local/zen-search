import { describe, expect, it } from "vitest";
import { normalizeQuery, parseQueryIntent } from "./intent";
import type { ParseQueryIntentOptions, QueryIntent } from "./types";

// 時差の換算(#340)が入るまでの代わり。順番を確かめるために使う
const KNOWN_ZONES = new Set(["JST", "PST", "UTC", "inch", "cm"]);
const withZones: ParseQueryIntentOptions = {
  isKnownTimeZone: (name) => KNOWN_ZONES.has(name),
};
const withKeywords: ParseQueryIntentOptions = { keywords: ["gh", "url"] };

describe("normalizeQuery", () => {
  it("turns full-width > and : into half-width and trims", () => {
    expect(normalizeQuery("  ＞ close  ")).toBe("> close");
    expect(normalizeQuery("site：github.com")).toBe("site:github.com");
  });
});

describe("parseQueryIntent", () => {
  describe("command (1)", () => {
    it.each<[string, QueryIntent]>([
      [">", { kind: "command", query: "" }],
      [">close", { kind: "command", query: "close" }],
      ["> close tabs", { kind: "command", query: "close tabs" }],
      ["＞close", { kind: "command", query: "close" }],
      ["  > close  ", { kind: "command", query: "close" }],
      // 数字が続いても数式ではなくコマンド
      ["> 3", { kind: "command", query: "3" }],
    ])("treats %j as a command", (input, expected) => {
      expect(parseQueryIntent(input)).toEqual(expected);
    });

    it.each(["a > b", "3 > 2", "close >"])(
      "does not treat %j as a command when > is not first",
      (input) => {
        expect(parseQueryIntent(input).kind).not.toBe("command");
      },
    );
  });

  describe("keyword (2)", () => {
    it.each<[string, QueryIntent]>([
      ["gh react", { kind: "keyword", keyword: "gh", query: "react" }],
      [
        "GH react hooks",
        { kind: "keyword", keyword: "gh", query: "react hooks" },
      ],
      ["gh   react", { kind: "keyword", keyword: "gh", query: "react" }],
    ])("treats %j as a keyword search", (input, expected) => {
      expect(parseQueryIntent(input, withKeywords)).toEqual(expected);
    });

    it.each([
      // 続く文字が無い
      "gh",
      "gh   ",
      // 最初の語でない・語の一部
      "react gh",
      "ghost town",
    ])("does not treat %j as a keyword search", (input) => {
      expect(parseQueryIntent(input, withKeywords).kind).not.toBe("keyword");
    });

    it("never matches a keyword when none are registered", () => {
      expect(parseQueryIntent("gh react")).toEqual({
        kind: "text",
        query: "gh react",
      });
    });

    it("takes precedence over a reserved utility word with the same name", () => {
      expect(parseQueryIntent("url example.com", withKeywords)).toEqual({
        kind: "keyword",
        keyword: "url",
        query: "example.com",
      });
    });
  });

  describe("site: (3)", () => {
    it.each<[string, QueryIntent]>([
      [
        "site:github.com react",
        { kind: "site", domain: "github.com", query: "react" },
      ],
      [
        "react site:github.com hooks",
        { kind: "site", domain: "github.com", query: "react hooks" },
      ],
      ["site:GitHub.com", { kind: "site", domain: "github.com", query: "" }],
      [
        "site：docs.example.co.jp api",
        { kind: "site", domain: "docs.example.co.jp", query: "api" },
      ],
    ])("treats %j as a site search", (input, expected) => {
      expect(parseQueryIntent(input)).toEqual(expected);
    });

    it.each([
      "site:",
      "site: github.com",
      "site:localhost",
      "website:github.com",
      "mysite:github.com",
    ])("does not treat %j as a site search", (input) => {
      expect(parseQueryIntent(input).kind).not.toBe("site");
    });
  });

  describe("utility and color (4)", () => {
    it.each<[string, QueryIntent]>([
      ["uuid", { kind: "utility", name: "uuid", argument: "" }],
      ["UUID", { kind: "utility", name: "uuid", argument: "" }],
      [
        "b64 hello world",
        { kind: "utility", name: "b64", argument: "hello world" },
      ],
      [
        "b64d aGVsbG8=",
        { kind: "utility", name: "b64d", argument: "aGVsbG8=" },
      ],
      ["url a b&c", { kind: "utility", name: "url", argument: "a b&c" }],
      ["urld a%20b", { kind: "utility", name: "urld", argument: "a%20b" }],
      [
        "unix 1700000000",
        { kind: "utility", name: "unix", argument: "1700000000" },
      ],
      ["#fff", { kind: "color", value: "#fff" }],
      ["#FF0000", { kind: "color", value: "#FF0000" }],
      ["rgb(255, 0, 0)", { kind: "color", value: "rgb(255, 0, 0)" }],
      ["rgba(255,0,0,0.5)", { kind: "color", value: "rgba(255,0,0,0.5)" }],
      ["rgb(255 0 0 / 50%)", { kind: "color", value: "rgb(255 0 0 / 50%)" }],
    ])("treats %j as a utility", (input, expected) => {
      expect(parseQueryIntent(input)).toEqual(expected);
    });

    it.each([
      "#hashtag text",
      "#hashtag",
      "#ffff",
      "#12345",
      "#fff text",
      "rgb",
      "rgb(red)",
      "uuids",
      "urls of the day",
      "b64encode hello",
    ])("does not treat %j as a utility", (input) => {
      const { kind } = parseQueryIntent(input);
      expect(kind).not.toBe("utility");
      expect(kind).not.toBe("color");
    });
  });

  describe("time zone (5)", () => {
    it.each<[string, QueryIntent]>([
      [
        "10 JST to PST",
        { kind: "timeZone", time: "10", from: "JST", to: "PST" },
      ],
      [
        "10:30 JST in UTC",
        { kind: "timeZone", time: "10:30", from: "JST", to: "UTC" },
      ],
      [
        "3pm PST to JST",
        { kind: "timeZone", time: "3pm", from: "PST", to: "JST" },
      ],
      [
        "10：30 JST to PST",
        { kind: "timeZone", time: "10:30", from: "JST", to: "PST" },
      ],
      [
        "now UTC to JST",
        { kind: "timeZone", time: "now", from: "UTC", to: "JST" },
      ],
    ])("treats %j as a time zone conversion", (input, expected) => {
      expect(parseQueryIntent(input, withZones)).toEqual(expected);
    });

    it("is checked before unit conversion", () => {
      // 単位の換算の形にも当てはまるが、両方が既知のタイムゾーンなら時差の換算にする
      expect(parseQueryIntent("10 inch to cm", withZones).kind).toBe(
        "timeZone",
      );
      expect(parseQueryIntent("10 inch to cm").kind).toBe("calculation");
    });

    it("is checked after reserved utility words", () => {
      expect(
        parseQueryIntent("unix JST to PST", {
          isKnownTimeZone: () => true,
        }).kind,
      ).toBe("utility");
    });

    it.each([
      "10 JST to EST",
      "10 ABC to PST",
      "JST to PST",
      "10 JST into PST",
    ])("does not treat %j as a time zone conversion", (input) => {
      expect(parseQueryIntent(input, withZones).kind).not.toBe("timeZone");
    });

    it("never matches until known time zones are provided", () => {
      expect(parseQueryIntent("10 JST to PST").kind).not.toBe("timeZone");
    });
  });

  describe("calculation (6)", () => {
    it.each<[string, QueryIntent]>([
      ["2+2", { kind: "calculation", expression: "2+2" }],
      ["(12*8)/3", { kind: "calculation", expression: "(12*8)/3" }],
      [
        "  3 * ( 4 + 5 )  ",
        { kind: "calculation", expression: "3 * ( 4 + 5 )" },
      ],
      ["10 inch to cm", { kind: "calculation", expression: "10 inch to cm" }],
      ["100 kg in lb", { kind: "calculation", expression: "100 kg in lb" }],
      // 日付の形も今まで通り数式(割り算)として扱う
      ["2026/12/20", { kind: "calculation", expression: "2026/12/20" }],
      // 数式の形の URL は数式として渡す(評価に失敗したら result サービスが URL を確かめる)
      ["192.168.1.1/24", { kind: "calculation", expression: "192.168.1.1/24" }],
    ])("treats %j as a calculation", (input, expected) => {
      expect(parseQueryIntent(input)).toEqual(expected);
    });

    it.each(["iphone 15-16", "3 in", "42", "2+2=", "how to cook rice"])(
      "does not treat %j as a calculation",
      (input) => {
        expect(parseQueryIntent(input).kind).not.toBe("calculation");
      },
    );
  });

  describe("url (7)", () => {
    it.each<[string, QueryIntent]>([
      [
        "github.com",
        { kind: "url", input: "github.com", url: "https://github.com" },
      ],
      [
        "  example.co.jp/path ",
        {
          kind: "url",
          input: "example.co.jp/path",
          url: "https://example.co.jp/path",
        },
      ],
      [
        "localhost:3000",
        { kind: "url", input: "localhost:3000", url: "http://localhost:3000" },
      ],
    ])("treats %j as a URL", (input, expected) => {
      expect(parseQueryIntent(input)).toEqual(expected);
    });

    it("keeps full-width colons out of URL detection, as before", () => {
      // 計算と URL は今までと同じ結果にするため、全角を直さない
      expect(parseQueryIntent("localhost：3000").kind).toBe("text");
    });
  });

  describe("plain text (8)", () => {
    it.each<[string, QueryIntent]>([
      ["", { kind: "text", query: "" }],
      ["   ", { kind: "text", query: "" }],
      ["react hooks", { kind: "text", query: "react hooks" }],
      ["iphone 15-16", { kind: "text", query: "iphone 15-16" }],
      ["3 in", { kind: "text", query: "3 in" }],
      ["node.js", { kind: "text", query: "node.js" }],
      ["closed", { kind: "text", query: "closed" }],
      ["東京 天気", { kind: "text", query: "東京 天気" }],
    ])("treats %j as plain text", (input, expected) => {
      expect(parseQueryIntent(input)).toEqual(expected);
    });
  });

  describe("precedence", () => {
    it.each<[string, ParseQueryIntentOptions, QueryIntent["kind"]]>([
      // command > keyword
      [">gh react", withKeywords, "command"],
      // command > site
      ["> site:github.com", {}, "command"],
      // keyword > site
      ["gh site:github.com react", withKeywords, "keyword"],
      // site > utility
      ["uuid site:github.com", {}, "site"],
      // site > calculation / url
      ["site:github.com 1+1", {}, "site"],
      // utility > time zone
      ["url 10 JST to PST", withZones, "utility"],
      // time zone > calculation
      ["10 JST to PST", withZones, "timeZone"],
      // calculation > url
      ["192.168.1.1/24", {}, "calculation"],
      // url > text
      ["github.com", {}, "url"],
    ])("classifies %j as %s", (input, options, kind) => {
      expect(parseQueryIntent(input, options).kind).toBe(kind);
    });
  });
});
