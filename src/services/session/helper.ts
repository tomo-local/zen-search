/**
 * Session Service Helper - 内部ユーティリティ関数
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

/** 結果の ID。sessionId から決定的に作る(再検索で行の key が変わらないように) */
export const toResultId = (sessionId: string): string => `session:${sessionId}`;

export const limitResults =
  (count?: number) =>
  <T>(items: T[]): T[] =>
    count ? items.slice(0, count) : items;
