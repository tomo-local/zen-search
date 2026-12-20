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

export function convertCommand(
  commandId: string,
  label: string,
): Type.Action<"Action.Command"> {
  return {
    // コマンドの id から決める（検索し直しても同じ行は同じ id）
    id: `command-${commandId}`,
    type: "Action.Command",
    title: label,
    // コマンドには開く先が無い
    url: "",
    data: { commandId, label },
  };
}

export function convertCopy(
  value: string,
  label: string,
): Type.Action<"Action.Copy"> {
  return {
    // 説明と値から決める（同じ値でも説明が違えば別の行）
    id: `copy-${label}-${value}`,
    type: "Action.Copy",
    title: `${label}: ${value}`,
    // コピーの行には開く先が無い
    url: "",
    data: { value, label },
  };
}
