import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  calculate,
  isCalculation,
  isUnitConversion,
  toBareUrl,
} from "./helper";

describe("isCalculation", () => {
  it.each([
    "2+2",
    "1 + 2",
    "10-3",
    "6*7",
    "8/2",
    "(12*8)+4",
    "(12*8)/3",
    "1.5*2",
    "2^10",
    "10 % 3",
    "  3 * ( 4 + 5 )  ",
  ])("returns true for a whole-string expression: %s", (input) => {
    expect(isCalculation(input)).toBe(true);
  });

  it.each([
    "iphone 15-16",
    "covid-19 2020-2021",
    "ps5 1+1",
    "react 18*2 hooks",
    "2+2=",
  ])(
    "returns false when the expression is only part of the input: %s",
    (input) => {
      expect(isCalculation(input)).toBe(false);
    },
  );

  it.each(["", "   ", "42", "3.14", "(12)", "+"])(
    "returns false when there is no binary operation: %s",
    (input) => {
      expect(isCalculation(input)).toBe(false);
    },
  );
});

describe("calculate", () => {
  it("evaluates an expression with parentheses", () => {
    expect(calculate("(12*8)/3")).toEqual({ success: true, result: 32 });
  });

  it("returns success false instead of throwing when evaluation fails", () => {
    // 文字の種類は数式でも、式として壊れている入力
    expect(calculate("1+2)").success).toBe(false);
  });
});

describe("isCalculation for unit conversions", () => {
  it.each([
    "10 inch to cm",
    "100 kg in lb",
    "3 days in hours",
    "1.5 km to m",
    "-40 degC to degF",
    "100 km/h to m/s",
    "5 kB to MB",
    "  10 cm to inch  ",
  ])("returns true for '<number> <unit> to|in <unit>': %s", (input) => {
    expect(isCalculation(input)).toBe(true);
    expect(isUnitConversion(input)).toBe(true);
  });

  it.each([
    "how to cook rice",
    "cm to inch",
    "10 to 20",
    "inch to cm 10",
    "10 inch to",
    "10 inch to cm please",
    "convert 10 inch to cm",
    "10 inch into cm",
    "top 10 things to do in tokyo",
    "10 sin(1) to cm",
    "10 inch to cm; 1",
  ])(
    "returns false when the input is not a whole unit conversion: %s",
    (input) => {
      expect(isUnitConversion(input)).toBe(false);
      expect(isCalculation(input)).toBe(false);
    },
  );
});

describe("calculate for unit conversions", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["10 inch to cm", "25.4 cm"],
    ["3 days in hours", "72 hours"],
    ["1 in to cm", "2.54 cm"],
  ])("converts %s to %s", (input, expected) => {
    expect(calculate(input)).toEqual({ success: true, result: expected });
  });

  it("rounds the result to a readable number of digits", () => {
    expect(calculate("100 kg in lb")).toEqual({
      success: true,
      result: "220.462 lb",
    });
    expect(calculate("100 degF to degC")).toEqual({
      success: true,
      result: "37.7778 degC",
    });
  });

  it.each([
    // 単位でない語
    "5 things to do",
    "2 days in paris",
    // 大文字小文字が違う単位
    "10 Inch to cm",
    // 次元が合わない
    "1 m in s",
    // 関数名(min)は単位として扱わない
    "30 min to h",
    // 通貨は対象外
    "100 usd to jpy",
  ])("returns success false for a conversion mathjs cannot do: %s", (input) => {
    expect(calculate(input).success).toBe(false);
  });

  it("keeps a plain expression's result as a number", () => {
    expect(calculate("2+2")).toEqual({ success: true, result: 4 });
  });
});

describe("toBareUrl", () => {
  it.each([
    ["github.com", "https://github.com"],
    ["GitHub.com", "https://GitHub.com"],
    ["www.google.co.jp", "https://www.google.co.jp"],
    ["example.co.jp/path", "https://example.co.jp/path"],
    ["example.com/search?q=1#top", "https://example.com/search?q=1#top"],
    ["docs.example.dev:8443/a", "https://docs.example.dev:8443/a"],
    ["my-site.io", "https://my-site.io"],
    ["  github.com  ", "https://github.com"],
  ])("adds https:// to a domain with a known TLD: %s", (input, expected) => {
    expect(toBareUrl(input)).toBe(expected);
  });

  it.each([
    ["localhost", "http://localhost"],
    ["localhost:3000", "http://localhost:3000"],
    ["localhost:5173/app", "http://localhost:5173/app"],
    ["127.0.0.1", "http://127.0.0.1"],
    ["192.168.1.1:8080/admin", "http://192.168.1.1:8080/admin"],
  ])("adds http:// to localhost and IPv4 addresses: %s", (input, expected) => {
    expect(toBareUrl(input)).toBe(expected);
  });

  it.each([
    // TLD でない拡張子・語
    "node.js",
    "vue.js",
    "next.config.ts",
    "index.html",
    "package.json",
    "readme.md",
    "main.py",
    "install.sh",
    "main.rs",
    "archive.zip",
    "script.pl",
    // 数値・バージョン
    "3.14",
    "1.2.3",
    "v1.2.3",
    "999.1.1.1",
    "1.2.3.4.5",
    // 形が URL でない
    "github",
    "e.g.",
    "github.com is down",
    "user@example.com",
    ".com",
    "github..com",
    "-github.com",
    "github-.com",
    "https://github.com",
    "chrome://extensions",
    "localhost:99999",
    "localhost:",
    "",
    "   ",
    "日本語.jp",
  ])("returns null when the input does not look like a URL: %s", (input) => {
    expect(toBareUrl(input)).toBeNull();
  });
});
