/**
 * Action Service - マイクロサービス形式のアクション管理サービス
 * 責任： 入力の解釈と、先頭に出す操作の行（計算・URL を開く・コマンド・コピー）を担当
 */

import { i18n } from "@/shared/lib/i18n";
import {
  convertCalculation,
  convertCommand,
  convertCopy,
  convertOpenUrl,
} from "./converter";
import { calculateDate } from "./date";
import { calculate, isCalculation, toBareUrl } from "./helper";
import { parseQueryIntent } from "./intent";
import type { ActionService } from "./interface";
import { ActionServiceError, logger } from "./internal";
import {
  convertTimeZone,
  getLocalTimeZone,
  isKnownTimeZone,
  toWallTime,
} from "./timezone";
import type {
  Action,
  CalculationRequest,
  CommandActionRequest,
  ConversionIntent,
  CopyActionRequest,
  OpenLinkRequest,
  OpenUrlRequest,
  ParseQueryIntentOptions,
  QueryIntent,
} from "./types";
import {
  type ConversionLabel,
  type ConversionRow,
  convertColor,
  convertUtility,
} from "./utility";

const calculateAction = (
  request: CalculationRequest,
): Action<"Action.Calculation"> => {
  const response = calculate(request.expression);

  if (!response.success) {
    logger.error("Calculation failed", undefined, {
      expression: request.expression,
    });
    throw new ActionServiceError("Failed to evaluate expression");
  }

  return convertCalculation(request.expression, response.result);
};

const isAvailableCalculation = (query: string): boolean => isCalculation(query);

const openUrlAction = (
  request: OpenUrlRequest,
): Action<"Action.OpenUrl"> | null => {
  const url = toBareUrl(request.query);
  return url ? convertOpenUrl(request.query.trim(), url) : null;
};

const openLinkAction = (request: OpenLinkRequest): Action<"Action.OpenUrl"> =>
  convertOpenUrl(request.input, request.url, request.label);

const commandAction = (
  request: CommandActionRequest,
): Action<"Action.Command"> => convertCommand(request.commandId, request.label);

const copyAction = (request: CopyActionRequest): Action<"Action.Copy"> =>
  convertCopy(request.value, request.label, {
    swatch: request.swatch,
    volatile: request.volatile,
  });

/** 既知のタイムゾーン（#340）を渡して入力を解釈する。options で上書きできる */
const parseIntent = (
  query: string,
  options: ParseQueryIntentOptions = {},
): QueryIntent => parseQueryIntent(query, { isKnownTimeZone, ...options });

/** 変換の行の環境（今の時刻・タイムゾーン・UUID）。テストで差し替える */
export type ConversionEnv = {
  now: number;
  localTimeZone: string;
  randomUUID: () => string;
};

const defaultEnv = (): ConversionEnv => ({
  now: Date.now(),
  localTimeZone: getLocalTimeZone(),
  randomUUID: () => crypto.randomUUID(),
});

/** 曜日の名前（ブラウザの言語）。2023-01-01 は日曜 */
const weekdayName = (weekday: number): string =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    timeZone: "UTC",
  }).format(Date.UTC(2023, 0, 1 + weekday));

const buildConversionRows = (
  intent: ConversionIntent,
  env: ConversionEnv,
): ConversionRow[] => {
  switch (intent.kind) {
    case "utility":
      return convertUtility(intent.name, intent.argument, env);
    case "color":
      return convertColor(intent.value);
    case "timeZone": {
      const result = convertTimeZone(intent, env);
      if (!result) return [];
      // now は今の時刻なので、同じ入力でも値が変わる
      const volatile = intent.time.toLowerCase() === "now";
      return [
        {
          label: { text: result.label },
          value: result.value,
          ...(volatile ? { volatile } : {}),
        },
      ];
    }
    case "date": {
      const result = calculateDate(
        intent,
        toWallTime(env.now, env.localTimeZone),
      );
      if (!result) return [];
      return result.type === "days"
        ? [{ label: { key: "conversions.days" }, value: String(result.days) }]
        : [
            {
              label: { text: weekdayName(result.weekday) },
              value: result.date,
            },
          ];
    }
  }
};

const translateLabel = (label: ConversionLabel): string =>
  "key" in label ? i18n.t(label.key) : label.text;

/**
 * 変換（#340 時差・日付、#341 開発者向け）の結果を、コピーの行にする。
 * 値を作れないとき（`unix philosophy`・壊れた Base64 など）は空で、投げない。
 */
const conversionRows = (
  intent: ConversionIntent,
  env: ConversionEnv = defaultEnv(),
): Action<"Action.Copy">[] => {
  try {
    return buildConversionRows(intent, env).map((row) =>
      convertCopy(row.value, translateLabel(row.label), {
        swatch: row.swatch,
        volatile: row.volatile,
      }),
    );
  } catch (error) {
    logger.warn("Conversion skipped", {
      kind: intent.kind,
      error: String(error),
    });
    return [];
  }
};

const createActionService = (): ActionService => ({
  parseIntent,
  calculate: calculateAction,
  isCalculation: isAvailableCalculation,
  openUrl: openUrlAction,
  openLink: openLinkAction,
  command: commandAction,
  copy: copyAction,
  conversionRows: (intent) => conversionRows(intent),
});

export const actionService = createActionService();

export { fillUrlTemplate } from "./converter";
export { normalizeQuery, parseQueryIntent, UTILITY_NAMES } from "./intent";
export {
  calculateAction,
  commandAction,
  conversionRows,
  copyAction,
  openLinkAction,
  openUrlAction,
  parseIntent,
};
