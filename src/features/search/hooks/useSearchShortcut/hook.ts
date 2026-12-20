/**
 * useSearchShortcut - ショートカット管理を行うhook
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageType } from "@/services/runtime/types";
import { CUSTOM_SHORTCUTS_STORAGE_KEY, DEFAULT_OPTIONS } from "./constants";
import {
  areKeysEqual,
  detectConflicts,
  detectPlatform,
  getKeysFromEvent,
  isHelpShortcut,
  loadCustomShortcuts,
  normalizeChromeShortcut,
  saveCustomShortcuts,
  shouldCloseHelpOnKey,
  shouldHandleHelpKey,
} from "./helper";
import type {
  Platform,
  Shortcut,
  ShortcutConflict,
  UseSearchShortcutOptions,
  UseSearchShortcutReturn,
} from "./types";

/**
 * ショートカット管理を行うhook
 *
 * @description
 * このhookは以下の機能を提供します：
 * - Chrome拡張機能のショートカット取得
 * - カスタムショートカット登録・管理
 * - ショートカットのコンフリクト検出
 * - プラットフォーム別のキーマッピング
 * - ショートカットヘルプ表示
 * - ショートカット判定ロジックの簡略化
 *
 * @param options - オプション設定
 * @returns ショートカット情報と操作関数
 *
 * @example
 * ```tsx
 * const {
 *   openPopupShortcut,
 *   isShortcutPressed,
 *   showHelp,
 *   toggleHelp,
 * } = useSearchShortcut({
 *   enableCustomShortcuts: true,
 * });
 * ```
 */
export default function useSearchShortcut(
  options: UseSearchShortcutOptions = {},
): UseSearchShortcutReturn {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const [rawShortcut, setRawShortcut] = useState<string | undefined>(undefined);
  const [openPopupShortcut, setOpenPopupShortcut] = useState<string[]>([]);
  const [customShortcuts, setCustomShortcuts] = useState<Shortcut[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  // window のキー監視から最新の表示状態を読むための参照
  const showHelpRef = useRef(showHelp);
  showHelpRef.current = showHelp;

  // プラットフォーム検出
  const platform = useMemo<Platform>(() => detectPlatform(), []);

  // Chromeコマンドからショートカットを取得
  useEffect(() => {
    const fetchShortcut = async () => {
      try {
        const commands = await chrome.commands.getAll();
        const command = commands.find(
          (cmd) => cmd.name === MessageType.OPEN_POPUP,
        );

        if (command?.shortcut) {
          setRawShortcut(command.shortcut);
          const normalized = normalizeChromeShortcut(command.shortcut);
          setOpenPopupShortcut(normalized);
        }
      } catch (error) {
        console.error("Failed to fetch shortcut:", error);
      }
    };

    fetchShortcut();
  }, []);

  // カスタムショートカットを読み込み
  useEffect(() => {
    if (!opts.enableCustomShortcuts) return;

    const loadShortcuts = async () => {
      const shortcuts = await loadCustomShortcuts(CUSTOM_SHORTCUTS_STORAGE_KEY);
      setCustomShortcuts(shortcuts);
    };

    loadShortcuts();
  }, [opts.enableCustomShortcuts]);

  /**
   * ショートカットが押されたかチェック
   */
  const isShortcutPressed = useCallback(
    (e: React.KeyboardEvent): boolean => {
      if (openPopupShortcut.length === 0) return false;

      const pressedKeys = getKeysFromEvent(e);
      return areKeysEqual(pressedKeys, openPopupShortcut);
    },
    [openPopupShortcut],
  );

  /**
   * カスタムショートカットを追加
   */
  const addCustomShortcut = useCallback(
    async (shortcut: Shortcut) => {
      if (!opts.enableCustomShortcuts) {
        console.warn("Custom shortcuts are disabled");
        return;
      }

      setCustomShortcuts((prev) => {
        const newShortcuts = [...prev, shortcut];
        saveCustomShortcuts(CUSTOM_SHORTCUTS_STORAGE_KEY, newShortcuts);
        return newShortcuts;
      });
    },
    [opts.enableCustomShortcuts],
  );

  /**
   * カスタムショートカットを削除
   */
  const removeCustomShortcut = useCallback(
    async (action: string) => {
      if (!opts.enableCustomShortcuts) {
        console.warn("Custom shortcuts are disabled");
        return;
      }

      setCustomShortcuts((prev) => {
        const newShortcuts = prev.filter((s) => s.action !== action);
        saveCustomShortcuts(CUSTOM_SHORTCUTS_STORAGE_KEY, newShortcuts);
        return newShortcuts;
      });
    },
    [opts.enableCustomShortcuts],
  );

  /**
   * コンフリクト検出
   */
  const conflicts = useMemo<ShortcutConflict[]>(() => {
    if (!opts.enableConflictDetection) return [];

    // ポップアップショートカットをShortcut形式に変換
    const popupShortcut: Shortcut = {
      key:
        openPopupShortcut.find(
          (k) => !["control", "alt", "meta", "shift"].includes(k),
        ) || "",
      ctrl: openPopupShortcut.includes("control"),
      alt: openPopupShortcut.includes("alt"),
      meta: openPopupShortcut.includes("meta"),
      shift: openPopupShortcut.includes("shift"),
      action: "open_popup",
      description: "ポップアップを開く",
    };

    const allShortcuts = [popupShortcut, ...customShortcuts];
    return detectConflicts(allShortcuts);
  }, [opts.enableConflictDetection, openPopupShortcut, customShortcuts]);

  /**
   * ヘルプ表示をトグル
   */
  const toggleHelp = useCallback(() => {
    setShowHelp((prev) => !prev);
  }, []);

  /**
   * ヘルプを閉じる
   */
  const closeHelp = useCallback(() => {
    setShowHelp(false);
  }, []);

  // ヘルプの開閉キーの監視
  // - `?`: 入力欄で打った文字は入力させるため、入力欄の外だけ
  // - Ctrl+/: 入力欄にフォーカスがあっても使える
  // - Escape: ヘルプ表示中はヘルプだけ閉じる。preventDefault しないと Chrome がポップアップを閉じる
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldCloseHelpOnKey(e, showHelpRef.current)) {
        e.preventDefault();
        closeHelp();
        return;
      }
      if (shouldHandleHelpKey(e, opts.helpKey) || isHelpShortcut(e)) {
        e.preventDefault();
        toggleHelp();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [opts.helpKey, toggleHelp, closeHelp]);

  return {
    openPopupShortcut,
    rawShortcut,
    platform,
    isShortcutPressed,
    addCustomShortcut,
    removeCustomShortcut,
    customShortcuts,
    conflicts,
    showHelp,
    toggleHelp,
    closeHelp,
  };
}
