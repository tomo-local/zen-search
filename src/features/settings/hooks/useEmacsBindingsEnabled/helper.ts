/**
 * useEmacsBindingsEnabled の切り替えの手順（副作用は引数で受け取る純粋な関数）
 */

export interface ToggleEmacsBindingsDeps {
  /** 設定を保存する。失敗したら reject する */
  persist: (enabled: boolean) => Promise<void>;
  /** 表示用のスナップショットを更新する */
  update: (enabled: boolean) => void;
}

/**
 * Emacs 風のキー操作（Ctrl+N / Ctrl+P）の有効・無効を切り替える。
 *
 * 外へ何も送らない設定なので、オン・オフどちらもすぐ表示を変え（楽観更新）、
 * 保存に失敗したら元に戻す。
 *
 * @param current - 今の値
 * @returns 保存に成功したら true
 */
export async function toggleEmacsBindings(
  current: boolean,
  { persist, update }: ToggleEmacsBindingsDeps,
): Promise<boolean> {
  const next = !current;
  update(next);
  try {
    await persist(next);
    return true;
  } catch (error) {
    console.error("Failed to persist emacsBindingsEnabled", error);
    update(current);
    return false;
  }
}
