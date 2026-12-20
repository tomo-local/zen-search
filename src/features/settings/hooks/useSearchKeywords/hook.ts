import { useCallback, useSyncExternalStore } from "react";
import { runtimeService } from "@/services/runtime";
import { isStorageChangedMessage } from "@/services/runtime/types";
import {
  getDefaultSearchKeywords,
  isValidSearchKeywords,
  type SearchKeywordValue,
  SyncStorageKey,
} from "@/services/storage";
import { persistOptimistically } from "@/shared/utils/optimistic";

/**
 * useSyncExternalStore パターン用のモジュールレベル状態。
 * コンポーネントの再マウントをまたいでサブスクリプション状態を保持するために
 * 意図的にモジュールスコープに置く。
 */
const listeners = new Set<() => void>();

/** 読み込むまでは null（一覧を出さない。既定の一覧を一瞬見せない） */
let snapshot: SearchKeywordValue[] | null = null;

const notify = () => {
  for (const listener of listeners) {
    listener();
  }
};

const isSame = (a: SearchKeywordValue, b: SearchKeywordValue) =>
  a.keyword === b.keyword && a.name === b.name && a.url === b.url;

const isSameAsSnapshot = (keywords: SearchKeywordValue[]) =>
  snapshot === keywords ||
  (snapshot !== null &&
    snapshot.length === keywords.length &&
    snapshot.every((k, i) => {
      const other = keywords[i];
      return other !== undefined && isSame(k, other);
    }));

const updateSnapshot = (keywords: SearchKeywordValue[]) => {
  if (isSameAsSnapshot(keywords)) return;
  snapshot = keywords.map((k) => ({ ...k }));
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => snapshot;

const hydrateSearchKeywords = async () => {
  try {
    updateSnapshot(await runtimeService.getSearchKeywords());
  } catch (error) {
    console.error("Failed to hydrate searchKeywords", error);
    updateSnapshot(getDefaultSearchKeywords());
  }
};

// バックグラウンドからの STORAGE_CHANGED 通知でスナップショットを更新
// （値が消されたときは既定の一覧に戻る。空の一覧は空のまま）
const handleStorageChanged = (message: unknown) => {
  if (
    isStorageChangedMessage(message) &&
    message.key === SyncStorageKey.SearchKeywords
  ) {
    updateSnapshot(
      isValidSearchKeywords(message.value)
        ? message.value
        : getDefaultSearchKeywords(),
    );
  }
};

chrome.runtime.onMessage.addListener(handleStorageChanged);

// HMRでモジュールが再評価される際にリスナーを削除してリークを防ぐ
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    chrome.runtime.onMessage.removeListener(handleStorageChanged);
  });
}

void hydrateSearchKeywords();

/**
 * キーワード検索の一覧（#333）を読み、保存する関数を返すフック。
 * 表示を先に変え、保存に失敗したら元に戻す（persistOptimistically）。
 * @returns keywords - 一覧（読み込むまでは null）、save - 保存して成功したら true
 */
export default function useSearchKeywords() {
  const keywords = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const save = useCallback(
    (next: SearchKeywordValue[]): Promise<boolean> =>
      persistOptimistically(next, snapshot ?? [], {
        persist: runtimeService.setSearchKeywords,
        update: updateSnapshot,
        isCurrent: isSameAsSnapshot,
        onError: (error) =>
          console.error("Failed to persist searchKeywords", error),
      }),
    [],
  );

  return { keywords, save };
}
