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
  tabService: Pick<
    TabService,
    | "create"
    | "getWindows"
    | "removeMany"
    | "move"
    | "setPinned"
    | "setMuted"
    | "duplicate"
    | "reload"
    | "createWindowWithTab"
  >;
  bookmarkService: Pick<BookmarkService, "findByUrl" | "add">;
  sessionService: Pick<SessionService, "restore">;
  /** 翻訳する（background の i18n.t）。substitutions は $1・$2 に入る */
  translate: (key: string, substitutions?: string[]) => string;
};

/** コマンドに渡す対象。target が "tabs" のコマンドは tabIds を使う */
export interface CommandArgs {
  tabIds: number[];
}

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
  /**
   * 対象。"tabs" は選んだタブへの操作（操作の一覧 #329 から tabIds 付きで実行する）。
   * "tabs" のコマンドは `>` のコマンドの一覧（search / list）に出さない（対象が無いため）
   */
  target?: "tabs";
  /** 実行する（background で動く）。省いたコマンドは UI が実行する（設定を開く） */
  run?: (deps: CommandServiceDependencies, args: CommandArgs) => Promise<void>;
}

/** UI に渡せるコマンドの情報（実行の関数を除く） */
export type CommandInfo = Pick<Command, "id" | "labelKey">;

export interface RunCommandRequest {
  commandId: string;
  /** 対象のタブ（target が "tabs" のコマンドで使う） */
  tabIds?: number[];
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

/** 選んだタブへの操作の id（操作の一覧 #329 の行と同じ）。UI からも行を作るときに使う */
export const TAB_COMMAND_IDS = {
  pin: "pin-tab",
  unpin: "unpin-tab",
  mute: "mute-tab",
  unmute: "unmute-tab",
  duplicate: "duplicate-tab",
  reload: "reload-tab",
  moveToNewWindow: "move-tab-to-new-window",
  bookmark: "bookmark-tab",
  close: "close-tab",
} as const;

export type TabCommandId =
  (typeof TAB_COMMAND_IDS)[keyof typeof TAB_COMMAND_IDS];
