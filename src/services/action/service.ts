/**
 * Action Service - マイクロサービス形式のアクション管理サービス
 * 責任： 入力の解釈と、先頭に出す操作の行（計算・URL を開く・コマンド・コピー）を担当
 */

import {
  convertCalculation,
  convertCommand,
  convertCopy,
  convertOpenUrl,
} from "./converter";
import { calculate, isCalculation, toBareUrl } from "./helper";
import { parseQueryIntent } from "./intent";
import type { ActionService } from "./interface";
import { ActionServiceError, logger } from "./internal";
import type {
  Action,
  CalculationRequest,
  CommandActionRequest,
  CopyActionRequest,
  OpenLinkRequest,
  OpenUrlRequest,
} from "./types";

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
  convertCopy(request.value, request.label);

const createActionService = (): ActionService => ({
  parseIntent: parseQueryIntent,
  calculate: calculateAction,
  isCalculation: isAvailableCalculation,
  openUrl: openUrlAction,
  openLink: openLinkAction,
  command: commandAction,
  copy: copyAction,
});

export const actionService = createActionService();

export { fillUrlTemplate } from "./converter";
export { normalizeQuery, parseQueryIntent, UTILITY_NAMES } from "./intent";
export {
  calculateAction,
  commandAction,
  copyAction,
  openLinkAction,
  openUrlAction,
};
