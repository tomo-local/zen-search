/**
 * Command Service Types - コマンド関連の型定義
 */

import type { TabService } from "@/services/tab/interface";

/** コマンドを実行するときに使うサービス（テストで差し替える） */
export type CommandServiceDependencies = {
  tabService: Pick<TabService, "create">;
};

/** コマンドの定義（COMMANDS に並べる） */
export interface Command {
  /** 実行するときの id（Action.Command の commandId） */
  id: string;
  /** 行に出す名前の翻訳キー（src/locales の commands.*） */
  labelKey: string;
  /** 実行する（background で動く） */
  run: (deps: CommandServiceDependencies) => Promise<void>;
}

/** UI に渡せるコマンドの情報（実行の関数を除く） */
export type CommandInfo = Pick<Command, "id" | "labelKey">;

export interface RunCommandRequest {
  commandId: string;
}
