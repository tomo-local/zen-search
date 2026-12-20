/**
 * useSuggestionsEnabled の切り替えの手順（副作用は引数で受け取る純粋な関数）
 */

export interface ToggleSuggestionsDeps {
  /** 設定を保存する。失敗したら reject する */
  persist: (enabled: boolean) => Promise<void>;
  /** 表示用のスナップショットを更新する（キャッシュキーが変わり再検索が走る） */
  update: (enabled: boolean) => void;
}

/**
 * サジェスト取得の有効・無効を切り替える。
 *
 * - オフにするとき: 保存の完了を待ってから表示を変える。
 *   先に表示を変えると、保存前の設定（オン）のままバックグラウンドが再検索し、
 *   入力が外部へ送られてしまうため。失敗したら表示はオンのまま。
 * - オンにするとき: すぐ表示を変える（楽観更新）。失敗したら元に戻す。
 *
 * @param current - 今の値
 * @returns 保存に成功したら true
 */
export async function toggleSuggestions(
  current: boolean,
  { persist, update }: ToggleSuggestionsDeps,
): Promise<boolean> {
  const next = !current;

  if (!next) {
    try {
      await persist(false);
    } catch (error) {
      console.error("Failed to persist suggestionsEnabled", error);
      return false;
    }
    update(false);
    return true;
  }

  update(true);
  try {
    await persist(true);
    return true;
  } catch (error) {
    console.error("Failed to persist suggestionsEnabled", error);
    update(current);
    return false;
  }
}
