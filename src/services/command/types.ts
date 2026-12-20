/**
 * Command Service Types - コマンド関連の型定義
 */

import type { BookmarkService } from "@/services/bookmark/interface";
import type { SessionService } from "@/services/session/interface";
import type { TabService } from "@/services/tab/interface";

/**
 * 設定を開くコマンドの id。設定は検索の画面の中のメニューなので、background ではなく UI が開く
 * （useSelectResult が見る）
 */
export const OPEN_SETTINGS_COMMAND_ID = "open-settings";

/** コマンドを実行するときに使うサービス（テストで差し替える） */
export type CommandServiceDependencies = {
  tabService: Pick<TabService, "create" | "getWindows" | "removeMany" | "move">;
  bookmarkService: Pick<BookmarkService, "findByUrl" | "add">;
  sessionService: Pick<SessionService, "restore">;
  /** 翻訳する（background の i18n.t）。substitutions は $1・$2 に入る */
  translate: (key: string, substitutions?: string[]) => string;
};

/** 行を作るときに調べた、コマンドの今の状態 */
export interface CommandStatus {
  /** 行に出す数（まとめて閉じるタブの数など） */
  count?: number;
  /** 名前を変えるときの翻訳キー（ブックマーク済みなど）。省くと labelKey */
  labelKey?: string;
}

/** コマンドの定義（COMMANDS に並べる） */
export interface Command {
  /** 実行するときの id（Action.Command の commandId） */
  id: string;
  /** 行に出す名前の翻訳キー（src/locales の commands.*） */
  labelKey: string;
  /** 行を作るときに今の状態を調べる。省くと名前だけを出す */
  status?: (deps: CommandServiceDependencies) => Promise<CommandStatus>;
  /** 実行する（background で動く）。省いたコマンドは UI が実行する（設定を開く） */
  run?: (deps: CommandServiceDependencies) => Promise<void>;
}

/** UI に渡せるコマンドの情報（実行の関数を除く） */
export type CommandInfo = Pick<Command, "id" | "labelKey">;

export interface RunCommandRequest {
  commandId: string;
}

export interface SearchCommandsRequest {
  /** `>` の後ろの文字。空なら全部 */
  query: string;
}

/** 検索欄に出すコマンドの行（名前は翻訳済み） */
export interface CommandRow {
  id: string;
  label: string;
}
