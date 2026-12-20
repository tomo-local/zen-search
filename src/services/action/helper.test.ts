import { describe, expect, it } from "vitest";
import { calculate, isCalculation } from "./helper";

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
