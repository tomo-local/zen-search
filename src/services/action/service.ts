/**
 * Action Service - マイクロサービス形式のアクション管理サービス
 * 責任： 計算（単位の換算を含む）と、スキームなしの URL を開く行を担当
 */

import { convertCalculation, convertOpenUrl } from "./converter";
import { calculate, isCalculation, toBareUrl } from "./helper";
import type { ActionService } from "./interface";
import { ActionServiceError, logger } from "./internal";
import type { Action, CalculationRequest, OpenUrlRequest } from "./types";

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

const createActionService = (): ActionService => ({
  calculate: calculateAction,
  isCalculation: isAvailableCalculation,
  openUrl: openUrlAction,
});

export const actionService = createActionService();

export { calculateAction, openUrlAction };
