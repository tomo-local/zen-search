/**
 * Command Service Helper - 内部ユーティリティ関数
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

import type { Command } from "./types";

/**
 * id からコマンドを探す
 * @param commands - コマンドの一覧
 * @param commandId - 探す id
 * @returns 見つかったコマンド。無ければ undefined
 */
export const findCommand = (
  commands: readonly Command[],
  commandId: string,
): Command | undefined => commands.find((c) => c.id === commandId);
