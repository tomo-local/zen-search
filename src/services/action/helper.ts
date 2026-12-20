import { evaluate, format, isUnit } from "mathjs";
import { KNOWN_TLDS } from "./constants";

// 数式に使える文字(数字・小数点・空白・括弧・演算子)だけでできているか
const MATH_CHARS_ONLY = /^[0-9.\s()+\-*/^%]+$/;
// 「数値 演算子 数値」の並びを含むか
const HAS_BINARY_OPERATION = /[0-9]+(\s*[+\-*/^%]\s*[0-9]+)+/;
// 「数値 単位 (to|in) 単位」の形か("10 inch to cm"・"100 kg in lb"・"3 days in hours")
// 単位は英字で始まる語(km/h・m^2 のような / と ^ と数字は可)。括弧は使えないので関数は呼べない
const UNIT_CONVERSION =
  /^\s*-?[0-9]+(\.[0-9]+)?\s*[a-zA-Z][a-zA-Z0-9/^]*\s+(to|in)\s+[a-zA-Z][a-zA-Z0-9/^]*\s*$/;

/** 単位の換算の結果を表示するときの有効桁数 */
const UNIT_PRECISION = 6;

/** 文字列全体が単位の換算の形のときだけtrueを返す */
export const isUnitConversion = (input: string): boolean =>
  UNIT_CONVERSION.test(input);

// 文字列全体が数式か単位の換算のときだけtrueを返す("iphone 15-16" などは対象外)
export const isCalculation = (input: string): boolean =>
  (MATH_CHARS_ONLY.test(input) && HAS_BINARY_OPERATION.test(input)) ||
  isUnitConversion(input);

export const calculate = (
  input: string,
): {
  success: boolean;
  result: number | string;
} => {
  try {
    const result = evaluate(input);

    if (isUnitConversion(input)) {
      // 単位の換算の形なのに結果が単位でないときは、計算とみなさない
      if (!isUnit(result)) return { success: false, result: 0 };
      return {
        success: true,
        result: format(result, { precision: UNIT_PRECISION }),
      };
    }

    return {
      success: true,
      result: result,
    };
  } catch (error) {
    console.error("Calculation error:", error);
    return {
      success: false,
      result: 0,
    };
  }
};

export const generateUrl = (expression: string): string => {
  return `https://www.google.com/search?q=${encodeURIComponent(expression)}`;
};

// ホスト[:ポート][パス・クエリ・フラグメント]。空白・@ を含むもの、スキーム付きのものは対象外
const BARE_URL = /^([a-zA-Z0-9.-]+)(:[0-9]{1,5})?([/?#][^\s]*)?$/;
const DOMAIN_LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

const isIPv4 = (host: string): boolean => {
  const match = IPV4.exec(host);
  if (!match) return false;
  return match.slice(1).every((octet) => Number(octet) <= 255);
};

const isDomain = (host: string): boolean => {
  const labels = host.split(".");
  if (labels.length < 2) return false;
  if (!labels.every((label) => DOMAIN_LABEL.test(label))) return false;
  const tld = labels[labels.length - 1];
  return tld !== undefined && KNOWN_TLDS.has(tld);
};

/**
 * スキームなしで入力された URL("github.com"・"localhost:3000"・"example.co.jp/path")に
 * スキームを補った URL を返す。URL らしくなければ null を返す。
 *
 * - localhost と IPv4 は http://、それ以外は https://
 * - ドメインは主要な TLD で終わるときだけ("node.js" などは対象外)
 */
export const toBareUrl = (input: string): string | null => {
  const query = input.trim();
  const match = BARE_URL.exec(query);
  if (!match) return null;

  const host = (match[1] ?? "").toLowerCase();
  const port = match[2];
  if (port && Number(port.slice(1)) > 65535) return null;

  let scheme: "http" | "https";
  if (host === "localhost" || isIPv4(host)) scheme = "http";
  else if (isDomain(host)) scheme = "https";
  else return null;

  const url = `${scheme}://${query}`;
  try {
    new URL(url);
  } catch {
    return null;
  }
  return url;
};
