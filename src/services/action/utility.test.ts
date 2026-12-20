import { describe, expect, it } from "vitest";
import {
  convertColor,
  convertUtility,
  decodeBase64,
  encodeBase64,
  parseColor,
  type UtilityEnv,
} from "./utility";

const ENV: UtilityEnv = {
  now: Date.UTC(2026, 11, 21, 12, 0, 0, 345),
  localTimeZone: "Asia/Tokyo",
  randomUUID: () => "3f2b8c1e-6a4d-4e2f-9b7a-1c5d8e0f2a3b",
};

const values = (rows: { value: string }[]) => rows.map((r) => r.value);

describe("parseColor", () => {
  it.each([
    ["#f00", { r: 255, g: 0, b: 0, a: 1 }],
    ["#FF8000", { r: 255, g: 128, b: 0, a: 1 }],
    ["rgb(255, 0, 0)", { r: 255, g: 0, b: 0, a: 1 }],
    ["rgb(255 0 0 / 50%)", { r: 255, g: 0, b: 0, a: 0.5 }],
    ["rgba(0,0,255,0.25)", { r: 0, g: 0, b: 255, a: 0.25 }],
    ["rgb(100%, 50%, 0%)", { r: 255, g: 128, b: 0, a: 1 }],
  ])("reads %j", (input, expected) => {
    expect(parseColor(input)).toEqual(expected);
  });

  it.each(["rgb(256, 0, 0)", "rgb(1, 2)", "rgb(0, 0, 0, 2)", "#ffff", "red"])(
    "rejects %j",
    (input) => {
      expect(parseColor(input)).toBeNull();
    },
  );
});

describe("convertColor", () => {
  it("shows HEX, RGB and HSL with a swatch", () => {
    expect(convertColor("#ff0000")).toEqual([
      { label: { text: "HEX" }, value: "#ff0000", swatch: "rgb(255, 0, 0)" },
      {
        label: { text: "RGB" },
        value: "rgb(255, 0, 0)",
        swatch: "rgb(255, 0, 0)",
      },
      {
        label: { text: "HSL" },
        value: "hsl(0, 100%, 50%)",
        swatch: "rgb(255, 0, 0)",
      },
    ]);
  });

  it.each([
    ["rgb(255 0 0)", ["#ff0000", "rgb(255, 0, 0)", "hsl(0, 100%, 50%)"]],
    ["#0f0", ["#00ff00", "rgb(0, 255, 0)", "hsl(120, 100%, 50%)"]],
    ["#3366cc", ["#3366cc", "rgb(51, 102, 204)", "hsl(220, 60%, 50%)"]],
    ["#808080", ["#808080", "rgb(128, 128, 128)", "hsl(0, 0%, 50%)"]],
    [
      "rgba(255, 0, 0, 0.5)",
      ["#ff000080", "rgba(255, 0, 0, 0.5)", "hsla(0, 100%, 50%, 0.5)"],
    ],
  ])("converts %j", (input, expected) => {
    expect(values(convertColor(input))).toEqual(expected);
  });

  it("returns no rows for a color it cannot read", () => {
    expect(convertColor("rgb(300, 0, 0)")).toEqual([]);
  });
});

describe("Base64", () => {
  it.each([
    ["hello world", "aGVsbG8gd29ybGQ="],
    ["日本語", "5pel5pys6Kqe"],
    ["😀", "8J+YgA=="],
  ])("encodes and decodes %j as UTF-8", (text, base64) => {
    expect(encodeBase64(text)).toBe(base64);
    expect(decodeBase64(base64)).toBe(text);
  });

  it("decodes URL-safe Base64 without padding", () => {
    expect(decodeBase64("8J-YgA")).toBe("😀");
  });

  it.each(["not base64!", "a", "%%%", "", "hello", "/w=="])(
    "returns null for %j instead of throwing",
    (input) => {
      expect(decodeBase64(input)).toBeNull();
    },
  );
});

describe("convertUtility", () => {
  it("generates a UUID only for the bare word", () => {
    expect(convertUtility("uuid", "", ENV)).toEqual([
      {
        label: { text: "UUID" },
        value: "3f2b8c1e-6a4d-4e2f-9b7a-1c5d8e0f2a3b",
        volatile: true,
      },
    ]);
    expect(convertUtility("uuid", "v4 format", ENV)).toEqual([]);
  });

  it("encodes and decodes Base64", () => {
    expect(convertUtility("b64", "こんにちは", ENV)).toEqual([
      { label: { text: "Base64" }, value: "44GT44KT44Gr44Gh44Gv" },
    ]);
    expect(convertUtility("b64d", "44GT44KT44Gr44Gh44Gv", ENV)).toEqual([
      { label: { key: "conversions.base64Decoded" }, value: "こんにちは" },
    ]);
  });

  it("encodes and decodes URL components", () => {
    expect(convertUtility("urlenc", "a b&c=日本", ENV)).toEqual([
      {
        label: { key: "conversions.urlEncoded" },
        value: "a%20b%26c%3D%E6%97%A5%E6%9C%AC",
      },
    ]);
    expect(
      convertUtility("urldec", "a%20b%26c%3D%E6%97%A5%E6%9C%AC", ENV),
    ).toEqual([
      { label: { key: "conversions.urlDecoded" }, value: "a b&c=日本" },
    ]);
  });

  it.each<[Parameters<typeof convertUtility>[0], string]>([
    ["b64", ""],
    ["b64d", ""],
    ["b64d", "not base64!"],
    ["urlenc", ""],
    ["urldec", ""],
    ["urldec", "%E0%A4%A"],
    ["unix", "philosophy"],
    ["unix", "12.5"],
  ])("returns no rows for %s %j", (name, argument) => {
    expect(convertUtility(name, argument, ENV)).toEqual([]);
  });

  it("shows the current Unix time for the bare word", () => {
    expect(convertUtility("unix", "", ENV)).toEqual([
      {
        label: { key: "conversions.unixSeconds" },
        value: "1797854400",
        volatile: true,
      },
      {
        label: { key: "conversions.unixMilliseconds" },
        value: "1797854400345",
        volatile: true,
      },
    ]);
  });

  it.each([
    ["1700000000", "2023-11-14T22:13:20.000Z", "2023-11-15 07:13:20 GMT+9"],
    ["1700000000123", "2023-11-14T22:13:20.123Z", "2023-11-15 07:13:20 GMT+9"],
    ["0", "1970-01-01T00:00:00.000Z", "1970-01-01 09:00:00 GMT+9"],
  ])("converts the Unix time %s to a date", (argument, utc, local) => {
    expect(convertUtility("unix", argument, ENV)).toEqual([
      { label: { text: "UTC" }, value: utc },
      { label: { key: "conversions.localTime" }, value: local },
    ]);
  });

  it("returns no rows for a Unix time out of range", () => {
    expect(convertUtility("unix", "9999999999999999", ENV)).toEqual([]);
  });
});
