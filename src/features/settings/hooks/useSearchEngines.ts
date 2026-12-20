import { useCallback, useSyncExternalStore } from "react";
import { runtimeService } from "@/services/runtime";
import { isStorageChangedMessage } from "@/services/runtime/types";
import {
  getDefaultSearchEngines,
  isValidSearchEngines,
  type SearchEngineValue,
  SyncStorageKey,
} from "@/services/storage";
import { persistOptimistically } from "@/shared/utils/optimistic";

/**
 * useSyncExternalStore パターン用のモジュールレベル状態。
 * コンポーネントの再マウントをまたいでサブスクリプション状態を保持するために
 * 意図的にモジュールスコープに置く。
 */
const listeners = new Set<() => void>();

/** useSyncExternalStore パターン用のモジュールレベル状態（上記 listeners と同様）。 */
let snapshot: SearchEngineValue[] = [];

const notify = () => {
  for (const listener of listeners) {
    listener();
  }
};

const isSameAsSnapshot = (engines: SearchEngineValue[]) =>
  snapshot === engines ||
  (snapshot.length === engines.length &&
    snapshot.every((e, i) => e === engines[i]));

const updateSnapshot = (engines: SearchEngineValue[]) => {
  if (isSameAsSnapshot(engines)) return;
  snapshot = [...engines];
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => snapshot;

const hydrateSearchEngines = async () => {
  try {
    const stored = await runtimeService.getSearchEngines();
    updateSnapshot(stored);
  } catch (error) {
    console.error("Failed to hydrate searchEngines", error);
    updateSnapshot(getDefaultSearchEngines());
  }
};

// バックグラウンドからの STORAGE_CHANGED 通知でスナップショットを更新
const handleStorageChanged = (message: unknown) => {
  if (
    isStorageChangedMessage(message) &&
    message.key === SyncStorageKey.SearchEngines
  ) {
    updateSnapshot(
      isValidSearchEngines(message.value)
        ? message.value
        : getDefaultSearchEngines(),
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

void hydrateSearchEngines();

/**
 * 有効な検索エンジン一覧を取得し、トグル操作を提供するフック。
 * Chrome Storage と同期し、変更は即座に UI へ反映される。
 */
export default function useSearchEngines() {
  const searchEngines = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );

  const setSearchEngines = useCallback((engines: SearchEngineValue[]) => {
    if (engines.length === 0) return;
    void persistOptimistically(engines, snapshot, {
      persist: runtimeService.setSearchEngines,
      update: updateSnapshot,
      isCurrent: isSameAsSnapshot,
      onError: (error) =>
        console.error("Failed to persist searchEngines", error),
    });
  }, []);

  const toggleSearchEngine = useCallback(
    (engine: SearchEngineValue) => {
      const next = searchEngines.includes(engine)
        ? searchEngines.filter((e) => e !== engine)
        : [...searchEngines, engine];
      if (next.length === 0) return; // 最低1つは有効
      setSearchEngines(next);
    },
    [searchEngines, setSearchEngines],
  );

  return { searchEngines, toggleSearchEngine };
}
