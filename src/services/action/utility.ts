/**
 * 開発者向けの変換(#341)。色・Base64・URL エンコード・UUID・Unix 時間
 *
 * どれも投げない。変換できない入力は空の配列を返し、ふつうの検索だけが出る。
 */

import { formatInstant } from "./timezone";
import type { UtilityName } from "./types";

/** 行の説明。翻訳する語は key、そのまま出す語(HEX・UUID など)は text */
export type ConversionLabel =
  | { text: string }
  | {
      key:
        | "conversions.base64Decoded"
        | "conversions.urlEncoded"
        | "conversions.urlDecoded"
        | "conversions.unixSeconds"
        | "conversions.unixMilliseconds"
        | "conversions.localTime"
        | "conversions.days";
    };

export type ConversionRow = {
  label: ConversionLabel;
  /** コピーする値 */
  value: string;
  /** 色の見本(CSS の色) */
  swatch?: string;
  /** 同じ入力でも値が毎回変わる(UUID・今の時刻)。UI はキャッシュしない */
  volatile?: boolean;
};

// ---------------------------------------------------------------------------
// 色
// ---------------------------------------------------------------------------

type Rgba = { r: number; g: number; b: number; a: number };

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB_FUNCTION = /^rgba?\((.*)\)$/i;

const parseChannel = (text: string): number | null => {
  const match = /^(\d{1,3})(%?)$/.exec(text);
  if (!match) return null;
  const n = Number(match[1]);
  if (match[2]) return n > 100 ? null : Math.round((n * 255) / 100);
  return n > 255 ? null : n;
};

const parseAlpha = (text: string | undefined): number | null => {
  if (text === undefined) return 1;
  const match = /^(\d*\.?\d+)(%?)$/.exec(text);
  if (!match) return null;
  const n = match[2] ? Number(match[1]) / 100 : Number(match[1]);
  return n > 1 ? null : n;
};

/** `#f00`・`#ff0000`・`rgb(255, 0, 0)`・`rgb(255 0 0 / 50%)` を読む */
export const parseColor = (value: string): Rgba | null => {
  const text = value.trim();
  const hex = HEX.exec(text)?.[1];
  if (hex) {
    const full =
      hex.length === 3
        ? [...hex].map((c) => c + c).join("")
        : hex.toLowerCase();
    return {
      r: Number.parseInt(full.slice(0, 2), 16),
      g: Number.parseInt(full.slice(2, 4), 16),
      b: Number.parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }
  const inner = RGB_FUNCTION.exec(text)?.[1];
  if (inner === undefined) return null;
  const parts = inner.split(/[\s,/]+/).filter(Boolean);
  if (parts.length !== 3 && parts.length !== 4) return null;
  const [r, g, b] = parts.slice(0, 3).map(parseChannel);
  const a = parseAlpha(parts[3]);
  if (r == null || g == null || b == null || a == null) return null;
  return { r, g, b, a };
};

const toHex2 = (n: number): string => n.toString(16).padStart(2, "0");
const round = (n: number, digits = 0): number => {
  const scale = 10 ** digits;
  return Math.round(n * scale) / scale;
};

const toHsl = ({ r, g, b }: Rgba): { h: number; s: number; l: number } => {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: round(l * 100) };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h: round(h), s: round(s * 100), l: round(l * 100) };
};

/** 色コードを HEX・RGB・HSL の三行にする */
export const convertColor = (value: string): ConversionRow[] => {
  const color = parseColor(value);
  if (!color) return [];
  const { r, g, b, a } = color;
  const alpha = round(a, 2);
  const hasAlpha = alpha < 1;
  const { h, s, l } = toHsl(color);

  const hex = `#${toHex2(r)}${toHex2(g)}${toHex2(b)}${hasAlpha ? toHex2(Math.round(a * 255)) : ""}`;
  const rgb = hasAlpha
    ? `rgba(${r}, ${g}, ${b}, ${alpha})`
    : `rgb(${r}, ${g}, ${b})`;
  const hsl = hasAlpha
    ? `hsla(${h}, ${s}%, ${l}%, ${alpha})`
    : `hsl(${h}, ${s}%, ${l}%)`;
  const swatch = rgb;

  return [
    { label: { text: "HEX" }, value: hex, swatch },
    { label: { text: "RGB" }, value: rgb, swatch },
    { label: { text: "HSL" }, value: hsl, swatch },
  ];
};

// ---------------------------------------------------------------------------
// Base64・URL エンコード
// ---------------------------------------------------------------------------

/** UTF-8 のバイト列を Base64 にする */
export const encodeBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

// 制御文字(タブ・改行を除く)を含むなら、文字ではなくバイナリとみなす
// biome-ignore lint/suspicious/noControlCharactersInRegex: 制御文字を探すための正規表現
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

/**
 * Base64(URL 向けの - _ と、= の省略も可)を UTF-8 の文字に戻す
 * @returns 戻せない・文字でない(バイナリ)なら null
 */
export const decodeBase64 = (text: string): string | null => {
  const compact = text
    .replace(/\s+/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  if (!compact || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return null;
  const unpadded = compact.replace(/=+$/, "");
  if (unpadded.length % 4 === 1) return null;
  const padded = unpadded.padEnd(Math.ceil(unpadded.length / 4) * 4, "=");
  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return CONTROL_CHARS.test(decoded) ? null : decoded;
  } catch {
    return null;
  }
};

const decodeUrl = (text: string): string | null => {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------------------
// Unix 時間
// ---------------------------------------------------------------------------

/** これより大きい数はミリ秒とみなす(秒なら 5138 年より先になる) */
const MILLISECONDS_THRESHOLD = 1e11;

/** Unix 時間(秒・ミリ秒)を UTC と、この端末のタイムゾーンの日時にする */
const convertUnix = (argument: string, env: UtilityEnv): ConversionRow[] => {
  if (!argument) {
    return [
      {
        label: { key: "conversions.unixSeconds" },
        value: String(Math.floor(env.now / 1000)),
        volatile: true,
      },
      {
        label: { key: "conversions.unixMilliseconds" },
        value: String(env.now),
        volatile: true,
      },
    ];
  }
  if (!/^-?\d{1,16}$/.test(argument)) return [];
  const n = Number(argument);
  const ms = Math.abs(n) >= MILLISECONDS_THRESHOLD ? n : n * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return [];
  return [
    { label: { text: "UTC" }, value: date.toISOString() },
    {
      label: { key: "conversions.localTime" },
      value: formatInstant(ms, env.localTimeZone, true),
    },
  ];
};

// ---------------------------------------------------------------------------

export type UtilityEnv = {
  /** 今の時刻(エポックミリ秒) */
  now: number;
  /** この端末のタイムゾーン */
  localTimeZone: string;
  randomUUID: () => string;
};

/**
 * 予約した語(uuid・b64・b64d・urlenc・urldec・unix)の変換をする
 * @param name - 予約した語
 * @param argument - 語の後ろの文字
 * @returns 変換の行。値を作れないとき(引数が無い・戻せない)は空
 */
export const convertUtility = (
  name: UtilityName,
  argument: string,
  env: UtilityEnv,
): ConversionRow[] => {
  switch (name) {
    case "uuid":
      // `uuid v4` のような検索の邪魔をしないよう、語だけのときに作る
      return argument
        ? []
        : [
            {
              label: { text: "UUID" },
              value: env.randomUUID(),
              volatile: true,
            },
          ];
    case "b64":
      return argument
        ? [{ label: { text: "Base64" }, value: encodeBase64(argument) }]
        : [];
    case "b64d": {
      const decoded = decodeBase64(argument);
      return decoded === null
        ? []
        : [{ label: { key: "conversions.base64Decoded" }, value: decoded }];
    }
    case "urlenc":
      return argument
        ? [
            {
              label: { key: "conversions.urlEncoded" },
              value: encodeURIComponent(argument),
            },
          ]
        : [];
    case "urldec": {
      const decoded = argument ? decodeUrl(argument) : null;
      return decoded === null
        ? []
        : [{ label: { key: "conversions.urlDecoded" }, value: decoded }];
    }
    case "unix":
      return convertUnix(argument, env);
  }
};
