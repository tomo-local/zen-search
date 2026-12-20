import type { Action, CalculationRequest, OpenUrlRequest } from "./types";

/** Detects and evaluates actions: mathematical expressions, unit conversions and URLs typed without a scheme. */
export interface ActionService {
  /** Evaluates a mathematical expression or a unit conversion and returns the result. */
  calculate(request: CalculationRequest): Action<"Action.Calculation">;
  /** Returns true if the query is a valid mathematical expression or unit conversion. */
  isCalculation(query: string): boolean;
  /** Returns an action that opens the query as a URL, or null if the query does not look like a URL without a scheme. */
  openUrl(request: OpenUrlRequest): Action<"Action.OpenUrl"> | null;
}
