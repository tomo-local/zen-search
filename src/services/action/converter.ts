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
  label?: string,
): Type.Action<"Action.OpenUrl"> {
  return {
    // 開く先から決める（検索し直しても同じ行は同じ id）
    id: `open-url-${url}`,
    type: "Action.OpenUrl",
    title: label ?? url,
    url,
    // 説明が無いときは今まで通り label を持たない
    data: label === undefined ? { input, url } : { input, url, label },
  };
}

/**
 * URL のひな形の `%s` を全部、検索語（URL エンコードしたもの）に置き換える
 * @param template - `%s` を含む URL（例 "https://github.com/search?q=%s"）
 * @param query - 検索語
 * @returns 開く先
 */
export function fillUrlTemplate(template: string, query: string): string {
  return template.replaceAll("%s", encodeURIComponent(query));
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
  options: { swatch?: string; volatile?: boolean } = {},
): Type.Action<"Action.Copy"> {
  return {
    // 説明と値から決める（同じ値でも説明が違えば別の行）
    id: `copy-${label}-${value}`,
    type: "Action.Copy",
    title: `${label}: ${value}`,
    // コピーの行には開く先が無い
    url: "",
    data: {
      value,
      label,
      ...(options.swatch ? { swatch: options.swatch } : {}),
      ...(options.volatile ? { volatile: true } : {}),
    },
  };
}
