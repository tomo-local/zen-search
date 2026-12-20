import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const readText = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), "utf-8");

const LOCALES = ["en", "ja"] as const;

type Messages = { [key: string]: string | Messages };

const loadLocale = (locale: string): Messages =>
  JSON.parse(readText(`../../locales/${locale}.json`));

// 複数形の定義（"0" / "1" / "n" だけを持つオブジェクト）は1つのメッセージにまとまるので葉として扱う
const isPluralForms = (value: Messages) =>
  Object.keys(value).every((key) => ["0", "1", "n"].includes(key));

// @wxt-dev/i18n と同じく、入れ子のキーを "_" でつないで平坦化する
const flatten = (messages: Messages, prefix = ""): Map<string, unknown> => {
  const result = new Map<string, unknown>();
  for (const [key, value] of Object.entries(messages)) {
    const name = prefix ? `${prefix}_${key}` : key;
    if (typeof value === "string" || isPluralForms(value)) {
      result.set(name, value);
    } else {
      for (const [k, v] of flatten(value, name)) result.set(k, v);
    }
  }
  return result;
};

const flattened = Object.fromEntries(
  LOCALES.map((locale) => [locale, flatten(loadLocale(locale))]),
) as Record<(typeof LOCALES)[number], Map<string, unknown>>;

const manifestMessageKeys = [
  ...readText("../../../wxt.config.ts").matchAll(/__MSG_(\w+)__/g),
].map((match) => match[1]);

describe("locales", () => {
  it("ja defines the same message keys as en", () => {
    expect([...flattened.ja.keys()].sort()).toEqual(
      [...flattened.en.keys()].sort(),
    );
  });

  it("wxt.config.ts references manifest messages", () => {
    expect(manifestMessageKeys.length).toBeGreaterThan(0);
  });

  describe.each(LOCALES)("%s", (locale) => {
    it.each(manifestMessageKeys)("defines manifest message %s", (key) => {
      expect(flattened[locale].get(key as string)).toEqual(expect.any(String));
    });

    it("keeps the manifest description within Chrome's 132 character limit", () => {
      const description = flattened[locale].get("manifest_description");
      expect(typeof description).toBe("string");
      expect((description as string).length).toBeLessThanOrEqual(132);
    });
  });
});
