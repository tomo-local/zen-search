import { useCallback, useSyncExternalStore } from "react";
import { runtimeService } from "@/services/runtime";
import { isStorageChangedMessage } from "@/services/runtime/types";
import {
  getDefaultSuggestionsEnabled,
  isValidSuggestionsEnabled,
  SyncStorageKey,
} from "@/services/storage";
import { toggleSuggestions } from "./helper";

/**
 * useSyncExternalStore パターン用のモジュールレベル状態。
 * コンポーネントの再マウントをまたいでサブスクリプション状態を保持するために
 * 意図的にモジュールスコープに置く。
 */
const listeners = new Set<() => void>();

/**
 * useSyncExternalStore パターン用のモジュールレベル状態（上記 listeners と同様）。
 * 表示用の値。実際にサジェストを取りに行くかはバックグラウンドが保存値で決める。
 */
let snapshot: boolean = getDefaultSuggestionsEnabled();

/** 保存の途中かどうか。保存中の連打で順番が入れ替わらないように、その間の切り替えは無視する */
let pending = false;

const notify = () => {
  for (const listener of listeners) {
    listener();
  }
};

const updateSnapshot = (enabled: boolean) => {
  if (snapshot === enabled) return;
  snapshot = enabled;
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => snapshot;

const hydrateSuggestionsEnabled = async () => {
  try {
    const stored = await runtimeService.getSuggestionsEnabled();
    updateSnapshot(stored);
  } catch (error) {
    console.error("Failed to hydrate suggestionsEnabled", error);
    updateSnapshot(getDefaultSuggestionsEnabled());
  }
};

// バックグラウンドからの STORAGE_CHANGED 通知でスナップショットを更新
const handleStorageChanged = (message: unknown) => {
  if (
    isStorageChangedMessage(message) &&
    message.key === SyncStorageKey.SuggestionsEnabled
  ) {
    updateSnapshot(
      isValidSuggestionsEnabled(message.value)
        ? message.value
        : getDefaultSuggestionsEnabled(),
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

void hydrateSuggestionsEnabled();

/**
 * オンラインのサジェスト取得の有効・無効を取得し、切り替え操作を提供するフック。
 * Chrome Storage と同期し、変更は即座に UI へ反映される。
 */
export default function useSuggestionsEnabled() {
  const suggestionsEnabled = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );

  const toggleSuggestionsEnabled = useCallback(() => {
    if (pending) return;
    pending = true;
    void toggleSuggestions(snapshot, {
      persist: runtimeService.setSuggestionsEnabled,
      update: updateSnapshot,
    }).finally(() => {
      pending = false;
    });
  }, []);

  return { suggestionsEnabled, toggleSuggestionsEnabled };
}
