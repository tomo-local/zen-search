import { describe, expect, it } from "vitest";
import { calculateDate, matchDateExpression } from "./date";
import type { DateIntent } from "./types";

const TODAY = { year: 2026, month: 12, day: 21 };

const intentOf = (text: string): DateIntent => {
  const intent = matchDateExpression(text);
  if (!intent) throw new Error(`not a date expression: ${text}`);
  return intent;
};

describe("calculateDate", () => {
  it.each([
    ["2026-12-25 - today", 4],
    ["today - 2026-12-25", -4],
    ["2027-01-01 - 2026-01-01", 365],
    ["tomorrow - yesterday", 2],
    // 夏時間の切り替えをまたいでも日数はずれない
    ["2026-11-02 - 2026-03-01", 246],
  ])("counts the days for %j", (text, days) => {
    expect(calculateDate(intentOf(text), TODAY)).toEqual({
      type: "days",
      days,
    });
  });

  it.each([
    ["today + 30 days", "2027-01-20", 3],
    ["today - 1 week", "2026-12-14", 1],
    ["today + 1", "2026-12-22", 2],
    ["tomorrow + 0 days", "2026-12-22", 2],
    ["2026-01-31 + 1 month", "2026-02-28", 6],
    ["2024-02-29 + 1 year", "2025-02-28", 5],
    ["2026-03-31 - 1 month", "2026-02-28", 6],
    ["today + 2 years", "2028-12-21", 4],
  ])("calculates %j as %s", (text, date, weekday) => {
    expect(calculateDate(intentOf(text), TODAY)).toEqual({
      type: "date",
      date,
      weekday,
    });
  });

  it("returns null when the result is out of range", () => {
    expect(calculateDate(intentOf("9999-12-31 + 1 day"), TODAY)).toBeNull();
  });
});
