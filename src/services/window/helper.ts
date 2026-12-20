/**
 * Window Service Helper - 内部ユーティリティ関数
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

/** 結果の ID。ウィンドウの ID から決定的に作る（再検索で行の key が変わらないように） */
export const toResultId = (windowId: number): string => `window-${windowId}`;

export const limitResults =
  (count?: number) =>
  <T>(items: T[]): T[] =>
    count ? items.slice(0, count) : items;
