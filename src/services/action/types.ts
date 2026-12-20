/**
 * Action Service Types -
 */

export type Kind = "Action.Calculation" | "Action.OpenUrl";

export interface Action<T extends Kind> {
  id: string;
  type: T;
  title: string;
  url: string;
  data: ActionData<T>;
}

export type ActionDataMap = {
  "Action.Calculation": ActionCalculationData;
  "Action.OpenUrl": ActionOpenUrlData;
};

export type ActionData<T extends Kind> = ActionDataMap[T];

export interface ActionCalculationData {
  expression: string;
  /** 計算の結果。単位の換算では単位付きの文字列（例 "25.4 cm"） */
  result: number | string;
  url: string;
}

export interface ActionOpenUrlData {
  /** 入力されたままの文字列（例 "github.com"） */
  input: string;
  /** スキームを補った開く先（例 "https://github.com"） */
  url: string;
}

export interface CalculationRequest {
  expression: string;
}

export interface OpenUrlRequest {
  query: string;
}
