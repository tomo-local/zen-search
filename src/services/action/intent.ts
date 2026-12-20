/**
 * 入力の解釈 - 検索欄の文字を、どの機能で扱うかに分ける
 *
 * 判定の順番(上が優先。最初に当てはまったものに決める):
 *
 * | # | 種類          | 形                                                  | 担当   |
 * | - | ------------- | --------------------------------------------------- | ------ |
 * | 1 | `command`     | `>` で始まる                                        | #330   |
 * | 2 | `keyword`     | 最初の語が登録したキーワード + 空白 + 文字          | #333   |
 * | 3 | `site`        | `site:<ドメイン>` を含む                            | #335   |
 * | 4 | `utility`     | `uuid`・`b64`・`b64d`・`urlenc`・`urldec`・`unix` で始まる | #341 |
 * | 4 | `color`       | `#fff`・`#ff0000`・`rgb(…)` だけ                     | #341   |
 * | 5 | `timeZone`    | 時刻 [タイムゾーン] in/to タイムゾーン(既知だけ)  | #340   |
 * | 5 | `date`        | `2026-12-25 - today`・`today + 30 days`             | #340   |
 * | 6 | `calculation` | 数式・単位の換算                                    | 今のまま |
 * | 7 | `url`         | スキームなしの URL                                  | 今のまま |
 * | 8 | `text`        | ふつうの検索                                        |        |
 *
 * - 前後の空白を除き、全角の `＞` と `：` は半角として扱う(1〜5 の判定)
 * - 6・7 は今までと同じ結果にするため、全角を直さずに(前後の空白だけ除いて)判定する
 * - mathjs を読み込まない(UI からも使えるように)
 */

import { matchDateExpression } from "./date";
import { isCalculation, toBareUrl } from "./detect";
import { parseClock } from "./timezone";
import type {
  ParseQueryIntentOptions,
  QueryIntent,
  UtilityName,
} from "./types";

/** 予約した語(#341)。最初の語がこのどれかと一致したら変換とみなす */
export const UTILITY_NAMES: readonly UtilityName[] = [
  "uuid",
  "b64",
  "b64d",
  "urlenc",
  "urldec",
  "unix",
];

// `#fff`・`#ff0000`(3 桁・6 桁だけ。4 桁・8 桁は語と取り違えやすいので入れない)
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
// `rgb(255, 0, 0)`・`rgba(255, 0, 0, 0.5)`・`rgb(255 0 0 / 50%)`
const RGB_COLOR =
  /^rgba?\(\s*\d{1,3}%?(\s*,\s*|\s+)\d{1,3}%?(\s*,\s*|\s+)\d{1,3}%?(\s*[,/]\s*\d*\.?\d+%?)?\s*\)$/i;
// `site:github.com`(ドメインには . が一つ以上いる)
const SITE_TOKEN = /^site:([a-z0-9-]+(\.[a-z0-9-]+)+)$/i;
// 「時刻 [タイムゾーン] in/to タイムゾーン」。時刻は 10・10:30・10am・10:30 pm・now。
// タイムゾーンは "new york" のように空白を含んでよい(どちらも既知かどうかで決める)
const TIME_ZONE_CONVERSION =
  /^(now|\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s+(?:(.+?)\s+)?(?:in|to)\s+(.+)$/i;

/** 全角の `＞` と `：` を半角にし、前後の空白を除く */
export const normalizeQuery = (query: string): string =>
  query.replace(/＞/g, ">").replace(/：/g, ":").trim();

const notKnown = (): boolean => false;

/** 最初の語と残り(前後の空白を除く)に分ける */
const splitFirstWord = (text: string): [string, string] => {
  const match = /^(\S+)\s*(.*)$/s.exec(text);
  return match ? [match[1] ?? "", match[2] ?? ""] : ["", ""];
};

const matchCommand = (text: string): QueryIntent | null =>
  text.startsWith(">")
    ? { kind: "command", query: text.slice(1).trim() }
    : null;

const matchKeyword = (
  text: string,
  keywords: readonly string[],
): QueryIntent | null => {
  if (keywords.length === 0) return null;
  const [first, rest] = splitFirstWord(text);
  if (!rest) return null;
  const keyword = keywords.find((k) => k.toLowerCase() === first.toLowerCase());
  return keyword ? { kind: "keyword", keyword, query: rest } : null;
};

const matchSite = (text: string): QueryIntent | null => {
  const words = text.split(/\s+/);
  const index = words.findIndex((w) => SITE_TOKEN.test(w));
  if (index < 0) return null;
  const domain = (SITE_TOKEN.exec(words[index] ?? "")?.[1] ?? "").toLowerCase();
  const query = words.filter((_, i) => i !== index).join(" ");
  return { kind: "site", domain, query };
};

const matchUtility = (text: string, raw: string): QueryIntent | null => {
  if (HEX_COLOR.test(text) || RGB_COLOR.test(text)) {
    return { kind: "color", value: text };
  }
  const [first] = splitFirstWord(text);
  const name = UTILITY_NAMES.find((n) => n === first.toLowerCase());
  if (!name) return null;
  // 変換する文字は全角の：を直さずに渡す(予約した語には全角の文字が無いので、語の切れ目は同じ)
  const [, argument] = splitFirstWord(raw);
  return { kind: "utility", name, argument };
};

const matchTimeZone = (
  text: string,
  isKnownTimeZone: (name: string) => boolean,
): QueryIntent | null => {
  const match = TIME_ZONE_CONVERSION.exec(text);
  if (!match) return null;
  const [, time = "", from, to = ""] = match;
  const clock = parseClock(time);
  if (!clock) return null;
  // 元のタイムゾーンを省けるのは now・10:00・3pm のときだけ(`10 in tokyo` は数の検索かもしれない)
  if (from === undefined && clock !== "now" && !/[:apm]/i.test(time)) {
    return null;
  }
  if (from !== undefined && !isKnownTimeZone(from)) return null;
  if (!isKnownTimeZone(to)) return null;
  return { kind: "timeZone", time, from: from ?? null, to };
};

const matchCalculation = (raw: string): QueryIntent | null =>
  isCalculation(raw) ? { kind: "calculation", expression: raw } : null;

const matchUrl = (raw: string): QueryIntent | null => {
  const url = toBareUrl(raw);
  return url ? { kind: "url", input: raw, url } : null;
};

/**
 * 検索欄の文字を、どの機能で扱うかに分ける(純粋な関数)
 *
 * 判定の順番はファイルの先頭の表のとおり。新しい種類を足すときは、表と
 * この関数の並びと intent.test.ts の表を同じ順に直す。
 * @param query - 検索欄の文字
 * @param options - 登録したキーワード・既知のタイムゾーンの判定
 * @returns 入力の解釈
 */
export function parseQueryIntent(
  query: string,
  options: ParseQueryIntentOptions = {},
): QueryIntent {
  const { keywords = [], isKnownTimeZone = notKnown } = options;
  const text = normalizeQuery(query);
  // 計算・URL は今までと同じ結果にするため、全角を直さない
  const raw = query.trim();
  if (!text) return { kind: "text", query: "" };

  return (
    matchCommand(text) ??
    matchKeyword(text, keywords) ??
    matchSite(text) ??
    matchUtility(text, raw) ??
    matchTimeZone(text, isKnownTimeZone) ??
    matchDateExpression(text) ??
    matchCalculation(raw) ??
    matchUrl(raw) ?? { kind: "text", query: raw }
  );
}
