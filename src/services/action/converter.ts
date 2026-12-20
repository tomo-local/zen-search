import { generateUrl } from "./helper";
import type * as Type from "./types";

export function convertCalculation(
  expression: string,
  result: number,
): Type.Action<"Action.Calculation"> {
  const url = generateUrl(expression);

  return {
    // 式から決める（検索し直しても同じ行は同じ id）
    id: `calculation-${expression}`,
    type: "Action.Calculation",
    title: `${expression} = ${result}`,
    url,
    data: {
      expression,
      result,
      url,
    },
  };
}
