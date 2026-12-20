import { generateUrl } from "./helper";
import type * as Type from "./types";

export function convertCalculation(
  expression: string,
  result: number | string,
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

export function convertOpenUrl(
  input: string,
  url: string,
): Type.Action<"Action.OpenUrl"> {
  return {
    // 開く先から決める（検索し直しても同じ行は同じ id）
    id: `open-url-${url}`,
    type: "Action.OpenUrl",
    title: url,
    url,
    data: {
      input,
      url,
    },
  };
}
