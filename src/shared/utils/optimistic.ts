export interface PersistOptimisticallyDeps<T> {
  /** 値を保存する。失敗したら reject する */
  persist: (value: T) => Promise<void>;
  /** 表示用のスナップショットを更新する */
  update: (value: T) => void;
  /** 今の表示がまだ value のままか。後から別の値に変わっていたら false */
  isCurrent: (value: T) => boolean;
  /** 保存に失敗したときに呼ぶ（ログ用） */
  onError?: (error: unknown) => void;
}

/**
 * 表示を先に next へ変えてから保存する（楽観更新）。
 * 保存に失敗したら previous へ戻す。ただし、その間に別の値へ変わっていたら
 * （後の操作や他の画面からの変更）戻さない。後の値を古い値で上書きしないため。
 *
 * @returns 保存に成功したら true
 */
export async function persistOptimistically<T>(
  next: T,
  previous: T,
  { persist, update, isCurrent, onError }: PersistOptimisticallyDeps<T>,
): Promise<boolean> {
  update(next);
  try {
    await persist(next);
    return true;
  } catch (error) {
    onError?.(error);
    if (isCurrent(next)) update(previous);
    return false;
  }
}
