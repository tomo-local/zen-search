import { evaluate, format, isUnit } from "mathjs";
import { isUnitConversion } from "./detect";

export { isCalculation, isUnitConversion, toBareUrl } from "./detect";

/** 単位の換算の結果を表示するときの有効桁数 */
const UNIT_PRECISION = 6;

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
