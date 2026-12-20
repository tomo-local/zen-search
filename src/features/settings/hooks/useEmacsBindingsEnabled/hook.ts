import { useCallback, useSyncExternalStore } from "react";
import { runtimeService } from "@/services/runtime";
import { isStorageChangedMessage } from "@/services/runtime/types";
import {
  getDefaultEmacsBindingsEnabled,
  isValidEmacsBindingsEnabled,
  SyncStorageKey,
} from "@/services/storage";
import { toggleEmacsBindings } from "./helper";

/**
 * useSyncExternalStore パターン用のモジュールレベル状態。
 * コンポーネントの再マウントをまたいでサブスクリプション状態を保持するために
 * 意図的にモジュールスコープに置く。
 */
const listeners = new Set<() => void>();

/** useSyncExternalStore パターン用のモジュールレベル状態（上記 listeners と同様） */
let snapshot: boolean = getDefaultEmacsBindingsEnabled();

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

const hydrateEmacsBindingsEnabled = async () => {
  try {
    const stored = await runtimeService.getEmacsBindingsEnabled();
    updateSnapshot(stored);
  } catch (error) {
    console.error("Failed to hydrate emacsBindingsEnabled", error);
    updateSnapshot(getDefaultEmacsBindingsEnabled());
  }
};

// バックグラウンドからの STORAGE_CHANGED 通知でスナップショットを更新
const handleStorageChanged = (message: unknown) => {
  if (
    isStorageChangedMessage(message) &&
    message.key === SyncStorageKey.EmacsBindingsEnabled
  ) {
    updateSnapshot(
      isValidEmacsBindingsEnabled(message.value)
        ? message.value
        : getDefaultEmacsBindingsEnabled(),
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

void hydrateEmacsBindingsEnabled();

/**
 * Emacs 風のキー操作（Ctrl+N / Ctrl+P で選択を上下）の有効・無効を取得し、
 * 切り替え操作を提供するフック。Chrome Storage と同期する。
 */
export default function useEmacsBindingsEnabled() {
  const emacsBindingsEnabled = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );

  const toggleEmacsBindingsEnabled = useCallback(() => {
    if (pending) return;
    pending = true;
    void toggleEmacsBindings(snapshot, {
      persist: runtimeService.setEmacsBindingsEnabled,
      update: updateSnapshot,
    }).finally(() => {
      pending = false;
    });
  }, []);

  return { emacsBindingsEnabled, toggleEmacsBindingsEnabled };
}
