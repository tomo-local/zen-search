import { evaluate } from "mathjs";

// 数式に使える文字(数字・小数点・空白・括弧・演算子)だけでできているか
const MATH_CHARS_ONLY = /^[0-9.\s()+\-*/^%]+$/;
// 「数値 演算子 数値」の並びを含むか
const HAS_BINARY_OPERATION = /[0-9]+(\s*[+\-*/^%]\s*[0-9]+)+/;

// 文字列全体が数式のときだけtrueを返す("iphone 15-16" などは対象外)
export const isCalculation = (input: string): boolean =>
  MATH_CHARS_ONLY.test(input) && HAS_BINARY_OPERATION.test(input);

export const calculate = (
  input: string,
): {
  success: boolean;
  result: number;
} => {
  try {
    const result = evaluate(input);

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
