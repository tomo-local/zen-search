/**
 * useSearchShortcut関連の定数
 */

import type { UseSearchShortcutOptions } from "./types";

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

/** 修飾キーのリスト */
export const MODIFIER_KEYS = ["ctrl", "alt", "meta", "shift"] as const;

/** カスタムショートカットのストレージキー */
export const CUSTOM_SHORTCUTS_STORAGE_KEY = "zen-search:custom-shortcuts";

/** ヘルプを開くキー（入力欄にフォーカスがあっても使える）: Ctrl+/ */
export const HELP_SHORTCUT_KEY = "/";
