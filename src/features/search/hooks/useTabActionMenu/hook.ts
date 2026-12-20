/**
 * useTabActionMenu - 選んだタブへの操作の一覧（Cmd/Ctrl+K #329）を管理するhook
 *
 * 一覧は結果の欄に出す（開いている間は結果の代わりに操作の行を並べる）。
 */

import { useCallback, useMemo, useState } from "react";
import { selectedTabResults } from "@/features/search/hooks/useTabSelection/helper";
import type { Kind, Result } from "@/services/result/types";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { buildTabActionRows } from "./helper";

interface MenuState {
  /** 対象のタブ */
  tabIds: number[];
  /** 閉じたときに戻す、結果の選択位置 */
  returnIndex: number;
}

/**
 * 操作の一覧の状態を返す
 * @param results - 表示中の結果（対象のタブの今の状態を読む）
 * @returns 開いているか、行、対象のタブ、開く・閉じる関数
 */
export default function useTabActionMenu(results: readonly Result<Kind>[]) {
  const { t } = useTranslation();
  const [menu, setMenu] = useState<MenuState | null>(null);

  // 対象のタブが閉じられたら、その分は除く（固定・ミュートの状態も今のものを使う）
  const targets = useMemo(
    () => (menu ? selectedTabResults(menu.tabIds, results) : []),
    [menu, results],
  );
  const rows = useMemo(() => buildTabActionRows(targets, t), [targets, t]);
  // 対象がすべて無くなったら閉じた扱いにする
  const isOpen = menu !== null && rows.length > 0;

  const open = useCallback((tabIds: number[], returnIndex: number) => {
    if (tabIds.length === 0) return;
    setMenu({ tabIds, returnIndex });
  }, []);

  /**
   * 閉じて、戻す選択位置を返す（開いていなければ null）。
   * 対象のタブが無くなって見えなくなった一覧も片付けるが、そのときは Esc を使わせないよう null を返す
   */
  const close = useCallback((): number | null => {
    if (!menu) return null;
    setMenu(null);
    return isOpen ? menu.returnIndex : null;
  }, [menu, isOpen]);

  return { isOpen, rows, targets, open, close };
}
