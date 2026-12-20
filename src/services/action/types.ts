/**
 * Action Service Types -
 */

/**
 * 入力から先頭に出す行（操作の行）の種類
 *
 * - `Action.Calculation`: 計算・単位の換算の結果（選ぶとコピー）
 * - `Action.OpenUrl`: スキームなしの URL を開く
 * - `Action.Command`: コマンドを実行する（`>` のコマンドモード #330 などが作る）
 * - `Action.Copy`: 値をコピーする（開発者向けの変換 #341・時差の換算 #340 などが作る）
 */
export type Kind =
  | "Action.Calculation"
  | "Action.OpenUrl"
  | "Action.Command"
  | "Action.Copy";

export interface Action<T extends Kind> {
  id: string;
  type: T;
  title: string;
  /** 開く先。コマンド・コピーの行は開く先が無いので空文字 */
  url: string;
  data: ActionData<T>;
}

export type ActionDataMap = {
  "Action.Calculation": ActionCalculationData;
  "Action.OpenUrl": ActionOpenUrlData;
  "Action.Command": ActionCommandData;
  "Action.Copy": ActionCopyData;
};

export type ActionData<T extends Kind> = ActionDataMap[T];

export interface ActionCalculationData {
  expression: string;
  /** 計算の結果。単位の換算では単位付きの文字列（例 "25.4 cm"） */
  result: number | string;
  url: string;
}

export interface ActionOpenUrlData {
  /** 入力されたままの文字列（例 "github.com"・キーワード検索なら検索語 "react"） */
  input: string;
  /** スキームを補った開く先（例 "https://github.com"） */
  url: string;
  /**
   * 行に出す説明（翻訳済み。例 "Search GitHub for “react”"）。
   * 無いときは開く先をそのまま出す（スキームなしの URL の行）
   */
  label?: string;
}

export interface ActionCommandData {
  /** 実行するコマンドの id（command サービスの COMMANDS のキー） */
  commandId: string;
  /** 行に出す名前（翻訳済み） */
  label: string;
  /** 対象のタブ（選んだタブへの操作の一覧 #329 の行だけ） */
  tabIds?: number[];
}

export interface ActionCopyData {
  /** コピーする値 */
  value: string;
  /** 値の説明（翻訳済み。例 "UUID"・"Base64"） */
  label: string;
  /** 色の見本（CSS の色。色の変換 #341 の行だけ） */
  swatch?: string;
  /** 同じ入力でも値が毎回変わる（`uuid`・`unix`・`now in london`）。UI はこの結果をキャッシュしない */
  volatile?: boolean;
}

export interface CalculationRequest {
  expression: string;
}

export interface OpenUrlRequest {
  query: string;
}

/** 任意の URL を開く行を作る依頼（キーワード検索 #333 など） */
export interface OpenLinkRequest {
  /** 開く先（http(s) の URL） */
  url: string;
  /** 入力された文字列（キーワード検索なら検索語） */
  input: string;
  /** 行に出す説明（翻訳済み）。省略すると開く先を出す */
  label?: string;
}

export interface CommandActionRequest {
  commandId: string;
  label: string;
}

export interface CopyActionRequest {
  value: string;
  label: string;
  swatch?: string;
  volatile?: boolean;
}

/** 予約した語で始まる入力の、変換の種類（#341） */
export type UtilityName =
  | "uuid"
  | "b64"
  | "b64d"
  | "urlenc"
  | "urldec"
  | "unix";

/** 日付の計算で足す期間の単位（#340） */
export type DateUnit = "day" | "week" | "month" | "year";

/**
 * 日付の計算（#340）。`date` と `operation.date` は "today"・"tomorrow"・"yesterday"・"YYYY-MM-DD"
 *
 * - `subtract`: 日付 - 日付（`2026-12-25 - today`）→ 日数
 * - `add`: 日付 ± 期間（`today + 30 days`）。引くときは amount が負
 */
export type DateIntent = {
  kind: "date";
  date: string;
  operation:
    | { type: "subtract"; date: string }
    | { type: "add"; amount: number; unit: DateUnit };
};

/**
 * 入力の解釈（parseQueryIntent の結果）。上の種類ほど先に判定する。
 *
 * - `command`: `>` で始まる。`query` は `>` の後ろ（#330）
 * - `keyword`: 最初の語が登録したキーワードで、続けて空白と文字がある（#333）
 * - `site`: `site:<ドメイン>` を含む。`query` はその語を除いた文字（#335）
 * - `utility`: 予約した語で始まる。`argument` は語の後ろ（#341）
 * - `color`: 色コードだけ（#341）
 * - `timeZone`: 「時刻 [タイムゾーン] in/to タイムゾーン」（#340）。`from` が null なら
 *   この端末のタイムゾーン（`now in london`）
 * - `date`: 日付の計算（#340）
 * - `calculation`: 数式・単位の換算
 * - `url`: スキームなしの URL
 * - `text`: どれでもない（ふつうの検索）。空の入力もここ
 */
export type QueryIntent =
  | { kind: "command"; query: string }
  | { kind: "keyword"; keyword: string; query: string }
  | { kind: "site"; domain: string; query: string }
  | { kind: "utility"; name: UtilityName; argument: string }
  | { kind: "color"; value: string }
  | { kind: "timeZone"; time: string; from: string | null; to: string }
  | DateIntent
  | { kind: "calculation"; expression: string }
  | { kind: "url"; input: string; url: string }
  | { kind: "text"; query: string };

export type QueryIntentKind = QueryIntent["kind"];

/** 値を変換してコピーの行を出す解釈（#340・#341） */
export type ConversionIntent = Extract<
  QueryIntent,
  { kind: "utility" | "color" | "timeZone" | "date" }
>;

export interface ParseQueryIntentOptions {
  /** 登録したキーワード（#333）。大文字小文字は区別しない。既定は空 */
  keywords?: readonly string[];
  /**
   * 既知のタイムゾーンか（#340）。既定はどれも既知でない（時差の換算は出ない）
   * @param name - 入力されたタイムゾーンの名前（例 "JST"・"Asia/Tokyo"）
   */
  isKnownTimeZone?: (name: string) => boolean;
}
