/**
 * useSearchShortcut関連の定数
 */

import type {
  ShortcutHelpOptions,
  ShortcutHelpSectionDefinition,
  UseSearchShortcutOptions,
} from "./types";

/** デフォルトオプション */
export const DEFAULT_OPTIONS: Required<UseSearchShortcutOptions> = {
  enableCustomShortcuts: false,
  helpKey: "?",
  enableConflictDetection: true,
};

/** キーマップ（記号 → 正規化） */
export const KEY_MAP: Record<string, string> = {
  "⇧": "shift",
  "⌘": "meta",
  "⌃": "control",
  "⌥": "alt",
  "←": "arrowleft",
  "→": "arrowright",
  "↑": "arrowup",
  "↓": "arrowdown",
  " ": "space",
};

/** カスタムショートカットのストレージキー */
export const CUSTOM_SHORTCUTS_STORAGE_KEY = "zen-search:custom-shortcuts";

/** ヘルプを開くキー（入力欄にフォーカスがあっても使える）: Ctrl+/ */
export const HELP_SHORTCUT_KEY = "/";

/** 裏で開く修飾キーは Mac は Cmd、それ以外は Ctrl（getOpenDisposition と同じ） */
const mod = ({ isMac }: ShortcutHelpOptions) => (isMac ? "Cmd" : "Ctrl");

/**
 * キー操作の一覧（ヘルプ）の定義。上から順に表示する。
 *
 * キーを足すときは、該当のまとまりに一行足し、src/locales/{en,ja}.json の help.items.* に説明を足す。
 * 新しいまとまりを足すときは help.sections.* も足す。設定で効かないキーは when で外す。
 */
export const SHORTCUT_HELP: readonly ShortcutHelpSectionDefinition[] = [
  {
    titleKey: "help.sections.navigation",
    items: [
      { keys: ["↑", "↓"], descriptionKey: "help.items.moveSelection" },
      {
        keys: ["Ctrl+N", "Ctrl+P"],
        descriptionKey: "help.items.moveSelection",
        when: (o) => o.emacsBindingsEnabled,
      },
      // Meta+矢印は Mac 以外では Windows キーになり OS に取られるので Mac だけ
      {
        keys: ["Cmd+↑", "Cmd+↓"],
        descriptionKey: "help.items.firstLast",
        when: (o) => o.isMac,
      },
      { keys: ["PageUp", "PageDown"], descriptionKey: "help.items.movePage" },
    ],
  },
  {
    titleKey: "help.sections.open",
    items: [
      { keys: ["Enter"], descriptionKey: "help.items.open" },
      {
        keys: (o) => [`${mod(o)}+Enter`],
        descriptionKey: "help.items.openBackground",
      },
      { keys: ["Shift+Enter"], descriptionKey: "help.items.openNewWindow" },
      { keys: ["Alt+Enter"], descriptionKey: "help.items.openCurrentTab" },
      { keys: ["Enter"], descriptionKey: "help.items.copyCalculation" },
    ],
  },
  {
    titleKey: "help.sections.search",
    items: [
      { keys: ["Tab"], descriptionKey: "help.items.switchType" },
      { keys: ["Backspace"], descriptionKey: "help.items.backToAll" },
      { keys: ["Shift+Delete"], descriptionKey: "help.items.closeTab" },
      { keys: [">"], descriptionKey: "help.items.commandMode" },
      // 失敗する前に知っておけるよう、エラーの有無にかかわらず載せる
      { keys: ["Enter"], descriptionKey: "help.items.retrySearch" },
    ],
  },
  {
    titleKey: "help.sections.actions",
    items: [
      {
        keys: (o) => [`${mod(o)}+K`],
        descriptionKey: "help.items.actionMenu",
      },
      { keys: ["Shift+↑", "Shift+↓"], descriptionKey: "help.items.selectTabs" },
      { keys: ["Esc"], descriptionKey: "help.items.clearSelection" },
      { keys: (o) => [`${mod(o)}+C`], descriptionKey: "help.items.copyUrl" },
      {
        keys: (o) => [`${mod(o)}+Shift+C`],
        descriptionKey: "help.items.copyMarkdown",
      },
    ],
  },
  {
    titleKey: "help.sections.general",
    items: [
      { keys: ["Ctrl+/"], descriptionKey: "help.items.toggleHelp" },
      { keys: ["Esc"], descriptionKey: "help.items.close" },
    ],
  },
];
