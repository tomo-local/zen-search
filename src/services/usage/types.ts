/**
 * Usage Service Types - 選んだ結果の記録（よく選ぶ順の並べ替えに使う）
 */

/** 結果を一回選んだ記録 */
export interface UsageEntry {
  /** 選んだページの URL（normalizeUrl で正規化したもの） */
  url: string;
  /** 選んだ日時（エポックミリ秒） */
  at: number;
}

export interface RecordUsageRequest {
  /** 選んだページの URL。保存の前に正規化する */
  url: string;
  /** 選んだ日時。省くと今 */
  at?: number;
}
