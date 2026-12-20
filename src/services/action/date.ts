/**
 * 日付の計算(#340)。`2026-12-25 - today`・`today + 30 days`
 *
 * - 日付は today・tomorrow・yesterday・YYYY-MM-DD
 * - 日付 - 日付 → 日数、日付 ± 数 単位 → 日付(単位は日・週・月・年。today などの語なら省けて、省くと日)
 * - mathjs を読み込まない(intent.ts から使うため)
 */

import type { DateIntent, DateUnit } from "./types";

const DATE_WORDS = ["today", "tomorrow", "yesterday"] as const;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_EXPRESSION =
  /^(today|tomorrow|yesterday|\d{4}-\d{2}-\d{2})\s*([+-])\s*(.+)$/i;
const AMOUNT = /^(\d{1,5})\s*(d|days?|w|weeks?|mo|months?|y|yrs?|years?)?$/i;

const UNIT_BY_WORD: Record<string, DateUnit> = {
  d: "day",
  day: "day",
  days: "day",
  w: "week",
  week: "week",
  weeks: "week",
  mo: "month",
  month: "month",
  months: "month",
  y: "year",
  yr: "year",
  yrs: "year",
  year: "year",
  years: "year",
};

/** 実在する YYYY-MM-DD か(2026-02-30 は false) */
const isValidIsoDate = (text: string): boolean => {
  const match = ISO_DATE.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

/** 日付の語(today・tomorrow・yesterday・YYYY-MM-DD)なら小文字で返す */
const toDateOperand = (text: string): string | null => {
  const lower = text.toLowerCase();
  if ((DATE_WORDS as readonly string[]).includes(lower)) return lower;
  return isValidIsoDate(lower) ? lower : null;
};

/**
 * 日付の計算の形なら、その解釈を返す(入力の解釈の 5 番目、時差の換算の次)
 * @param text - 前後の空白を除いた入力
 */
export const matchDateExpression = (text: string): DateIntent | null => {
  const match = DATE_EXPRESSION.exec(text);
  if (!match) return null;
  const [, left = "", operator, right = ""] = match;
  const date = toDateOperand(left);
  if (!date) return null;

  const other = toDateOperand(right.trim());
  if (other) {
    // 日付 + 日付 は意味がない
    if (operator !== "-") return null;
    return { kind: "date", date, operation: { type: "subtract", date: other } };
  }

  const amount = AMOUNT.exec(right.trim());
  if (!amount) return null;
  // `2026-12-25 - 1` は今まで通り数式にする(単位を省けるのは today などの語のときだけ)
  if (!amount[2] && ISO_DATE.test(date)) return null;
  const value = Number(amount[1]);
  const unit = UNIT_BY_WORD[(amount[2] ?? "d").toLowerCase()] ?? "day";
  return {
    kind: "date",
    date,
    operation: {
      type: "add",
      amount: operator === "-" ? -value : value,
      unit,
    },
  };
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** 日付だけを UTC の 0 時のエポックミリ秒で表す(日数の差を時差・夏時間に左右されずに求める) */
type DayStamp = number;

const toDayStamp = (operand: string, today: DayStamp): DayStamp => {
  if (operand === "today") return today;
  if (operand === "tomorrow") return today + DAY_MS;
  if (operand === "yesterday") return today - DAY_MS;
  const [year, month, day] = operand.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  return Date.UTC(year, month - 1, day);
};

const daysInMonth = (year: number, monthIndex: number): number =>
  new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

/** 月・年を足す。足した先の月に無い日は月末にする(1/31 + 1 か月 → 2/28) */
const addMonths = (stamp: DayStamp, months: number): DayStamp => {
  const date = new Date(stamp);
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const monthIndex = total - year * 12;
  const day = Math.min(date.getUTCDate(), daysInMonth(year, monthIndex));
  return Date.UTC(year, monthIndex, day);
};

const addToStamp = (
  stamp: DayStamp,
  amount: number,
  unit: DateUnit,
): DayStamp => {
  switch (unit) {
    case "day":
      return stamp + amount * DAY_MS;
    case "week":
      return stamp + amount * 7 * DAY_MS;
    case "month":
      return addMonths(stamp, amount);
    case "year":
      return addMonths(stamp, amount * 12);
  }
};

const formatDayStamp = (stamp: DayStamp): string =>
  new Date(stamp).toISOString().slice(0, 10);

export type DateCalculation =
  /** 日付 - 日付。days は日数(後の日付から前の日付を引くと正) */
  | { type: "days"; days: number }
  /** 日付 ± 期間。date は YYYY-MM-DD、weekday は 0(日)〜6(土) */
  | { type: "date"; date: string; weekday: number };

/**
 * 日付の計算をする
 * @param intent - matchDateExpression の結果
 * @param today - 今日の日付(この端末のタイムゾーンでの年・月・日)
 * @returns 計算できなければ null(年が範囲外など)
 */
export const calculateDate = (
  intent: DateIntent,
  today: { year: number; month: number; day: number },
): DateCalculation | null => {
  const todayStamp = Date.UTC(today.year, today.month - 1, today.day);
  const start = toDayStamp(intent.date, todayStamp);
  const { operation } = intent;

  if (operation.type === "subtract") {
    const end = toDayStamp(operation.date, todayStamp);
    return { type: "days", days: Math.round((start - end) / DAY_MS) };
  }

  const result = addToStamp(start, operation.amount, operation.unit);
  const date = new Date(result);
  if (Number.isNaN(result) || date.getUTCFullYear() > 9999) return null;
  if (date.getUTCFullYear() < 0) return null;
  return {
    type: "date",
    date: formatDayStamp(result),
    weekday: date.getUTCDay(),
  };
};
