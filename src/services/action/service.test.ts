import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ConversionEnv,
  calculateAction,
  commandAction,
  conversionRows,
  copyAction,
  fillUrlTemplate,
  openLinkAction,
  openUrlAction,
  parseIntent,
} from "./service";

// 翻訳は background の chrome.i18n なので、キーをそのまま返す
vi.mock("@/shared/lib/i18n", () => ({
  i18n: { t: (key: string) => `t(${key})` },
}));

describe("calculateAction", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns a calculation row with the converted unit as the result", () => {
    expect(calculateAction({ expression: "10 inch to cm" })).toEqual({
      id: "calculation-10 inch to cm",
      type: "Action.Calculation",
      title: "10 inch to cm = 25.4 cm",
      url: "https://www.google.com/search?q=10%20inch%20to%20cm",
      data: {
        expression: "10 inch to cm",
        result: "25.4 cm",
        url: "https://www.google.com/search?q=10%20inch%20to%20cm",
      },
    });
  });

  it("throws when the unit conversion cannot be evaluated", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => calculateAction({ expression: "5 things to do" })).toThrow();
  });
});

describe("openUrlAction", () => {
  it("returns an open-url row with a deterministic id", () => {
    expect(openUrlAction({ query: " github.com " })).toEqual({
      id: "open-url-https://github.com",
      type: "Action.OpenUrl",
      title: "https://github.com",
      url: "https://github.com",
      data: { input: "github.com", url: "https://github.com" },
    });
  });

  it("uses http for localhost", () => {
    expect(openUrlAction({ query: "localhost:3000" })?.url).toBe(
      "http://localhost:3000",
    );
  });

  it("returns null for a word that only looks like a domain", () => {
    expect(openUrlAction({ query: "node.js" })).toBeNull();
  });
});

describe("openLinkAction", () => {
  it("returns an open-url row for any URL with the label as its title", () => {
    expect(
      openLinkAction({
        input: "react",
        url: "https://github.com/search?q=react",
        label: "Search GitHub for react",
      }),
    ).toEqual({
      id: "open-url-https://github.com/search?q=react",
      type: "Action.OpenUrl",
      title: "Search GitHub for react",
      url: "https://github.com/search?q=react",
      data: {
        input: "react",
        url: "https://github.com/search?q=react",
        label: "Search GitHub for react",
      },
    });
  });

  it("uses the URL as the title when there is no label", () => {
    const row = openLinkAction({ input: "x", url: "https://example.com/x" });
    expect(row.title).toBe("https://example.com/x");
    expect(row.data).toEqual({ input: "x", url: "https://example.com/x" });
  });
});

describe("fillUrlTemplate", () => {
  it.each([
    {
      name: "replaces %s with the encoded query",
      template: "https://github.com/search?q=%s",
      query: "react hooks",
      expected: "https://github.com/search?q=react%20hooks",
    },
    {
      name: "encodes characters that would break the query string",
      template: "https://example.com/?q=%s",
      query: "a&b=c#d?e/f+g",
      expected: "https://example.com/?q=a%26b%3Dc%23d%3Fe%2Ff%2Bg",
    },
    {
      name: "encodes non-ASCII text",
      template: "https://example.com/?q=%s",
      query: "東京",
      expected: "https://example.com/?q=%E6%9D%B1%E4%BA%AC",
    },
    {
      name: "replaces every %s",
      template: "https://example.com/%s?q=%s",
      query: "x y",
      expected: "https://example.com/x%20y?q=x%20y",
    },
  ])("$name", ({ template, query, expected }) => {
    expect(fillUrlTemplate(template, query)).toBe(expected);
  });
});

describe("commandAction", () => {
  it("returns a command row without a URL and with a deterministic id", () => {
    expect(
      commandAction({ commandId: "openShortcutSettings", label: "Open" }),
    ).toEqual({
      id: "command-openShortcutSettings",
      type: "Action.Command",
      title: "Open",
      url: "",
      data: { commandId: "openShortcutSettings", label: "Open" },
    });
  });
});

describe("copyAction", () => {
  it("returns a copy row without a URL and with a deterministic id", () => {
    expect(copyAction({ value: "aGk=", label: "Base64" })).toEqual({
      id: "copy-Base64-aGk=",
      type: "Action.Copy",
      title: "Base64: aGk=",
      url: "",
      data: { value: "aGk=", label: "Base64" },
    });
  });
});

describe("copyAction with a swatch", () => {
  it("keeps the swatch for color rows", () => {
    expect(
      copyAction({ value: "#ff0000", label: "HEX", swatch: "rgb(255, 0, 0)" })
        .data,
    ).toEqual({ value: "#ff0000", label: "HEX", swatch: "rgb(255, 0, 0)" });
  });
});

describe("parseIntent", () => {
  it("knows the built-in time zones and cities", () => {
    expect(parseIntent("10:00 tokyo to new york")).toEqual({
      kind: "timeZone",
      time: "10:00",
      from: "tokyo",
      to: "new york",
    });
  });

  it("lets options override the time zone check", () => {
    expect(
      parseIntent("10:00 tokyo to new york", { isKnownTimeZone: () => false })
        .kind,
    ).toBe("text");
  });
});

describe("conversionRows", () => {
  const env: ConversionEnv = {
    now: Date.UTC(2026, 11, 21, 12, 0),
    localTimeZone: "Asia/Tokyo",
    randomUUID: () => "3f2b8c1e-6a4d-4e2f-9b7a-1c5d8e0f2a3b",
  };

  it("builds copy rows with a swatch for a color", () => {
    const rows = conversionRows({ kind: "color", value: "#ff0000" }, env);
    expect(rows.map((r) => [r.type, r.data])).toEqual([
      [
        "Action.Copy",
        { label: "HEX", value: "#ff0000", swatch: "rgb(255, 0, 0)" },
      ],
      [
        "Action.Copy",
        { label: "RGB", value: "rgb(255, 0, 0)", swatch: "rgb(255, 0, 0)" },
      ],
      [
        "Action.Copy",
        { label: "HSL", value: "hsl(0, 100%, 50%)", swatch: "rgb(255, 0, 0)" },
      ],
    ]);
  });

  it("translates labels in the background", () => {
    expect(
      conversionRows(
        { kind: "utility", name: "urlenc", argument: "a b" },
        env,
      ).map((r) => r.data),
    ).toEqual([{ label: "t(conversions.urlEncoded)", value: "a%20b" }]);
  });

  it("builds a UUID row marked volatile so the UI does not cache it", () => {
    expect(
      conversionRows({ kind: "utility", name: "uuid", argument: "" }, env)[0]
        ?.data,
    ).toEqual({
      label: "UUID",
      value: "3f2b8c1e-6a4d-4e2f-9b7a-1c5d8e0f2a3b",
      volatile: true,
    });
  });

  it("marks only the now time zone row volatile", () => {
    expect(
      conversionRows(
        { kind: "timeZone", time: "now", from: null, to: "UTC" },
        env,
      )[0]?.data,
    ).toEqual({ label: "UTC", value: "2026-12-21 12:00 GMT", volatile: true });
  });

  it("builds a time zone row", () => {
    expect(
      conversionRows(
        { kind: "timeZone", time: "3pm", from: "JST", to: "PST" },
        env,
      ).map((r) => r.data),
    ).toEqual([{ label: "PST", value: "2026-12-20 22:00 GMT-8" }]);
  });

  it("builds a day count row using today in the local time zone", () => {
    // 2026-12-21 12:00 UTC は東京では 21 日の 21 時
    expect(
      conversionRows(
        {
          kind: "date",
          date: "2026-12-25",
          operation: { type: "subtract", date: "today" },
        },
        env,
      ).map((r) => r.data),
    ).toEqual([{ label: "t(conversions.days)", value: "4" }]);
  });

  it("builds a date row labelled with the weekday", () => {
    const [row] = conversionRows(
      {
        kind: "date",
        date: "today",
        operation: { type: "add", amount: 30, unit: "day" },
      },
      env,
    );
    expect(row?.data.value).toBe("2027-01-20");
    expect(row?.data.label).toBe(
      new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(
        new Date(2027, 0, 20),
      ),
    );
  });

  it.each([
    { kind: "utility", name: "unix", argument: "philosophy" },
    { kind: "utility", name: "b64d", argument: "not base64!" },
    { kind: "color", value: "rgb(300, 0, 0)" },
    { kind: "timeZone", time: "10", from: "JST", to: "atlantis" },
  ] as const)("returns no rows when no value can be produced: %j", (intent) => {
    expect(conversionRows(intent, env)).toEqual([]);
  });
});
