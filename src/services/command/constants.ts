/**
 * Command Service Constants - コマンドの一覧
 *
 * コマンドを足すときは、ここに一件足し、src/locales/{en,ja}.json の commands.* に名前を足す。
 * 実行は background で動くので、Chrome の API はサービス（deps）経由で呼ぶ。
 */

import type { Command } from "./types";

/** 拡張のキーボードショートカットの設定ページ */
export const SHORTCUT_SETTINGS_URL = "chrome://extensions/shortcuts";

export const COMMANDS: readonly Command[] = [
  {
    id: "openShortcutSettings",
    labelKey: "commands.openShortcutSettings",
    run: (deps) => deps.tabService.create({ url: SHORTCUT_SETTINGS_URL }),
  },
];
