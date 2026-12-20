/**
 * Usage Service Helper - 内部ユーティリティ関数
 * このファイルはサービス内部でのみ使用します。index.ts から再エクスポートしないでください。
 */

import type { UsageEntry } from "./types";

/** chrome.storage.local に記録を置くキー（sync には置かない） */
export const USAGE_STORAGE_KEY = "selectionHistory";

/** 残す記録の上限。超えたら古いものから消す */
export const MAX_USAGE_ENTRIES = 500;

const isUsageEntry = (value: unknown): value is UsageEntry => {
  if (typeof value !== "object" || value === null) return false;
  const v = value as { url?: unknown; at?: unknown };
  return (
    typeof v.url === "string" &&
    v.url !== "" &&
    typeof v.at === "number" &&
    Number.isFinite(v.at)
  );
};

/**
 * 保存されていた値から、形の正しい記録だけを取り出す
 * @param value - chrome.storage.local から読んだ値
 * @returns 記録（壊れた値は捨てる）
 */
export const parseEntries = (value: unknown): UsageEntry[] =>
  Array.isArray(value) ? value.filter(isUsageEntry) : [];

/**
 * 記録を末尾に足し、上限を超えた分を古いものから消す
 * @param entries - 今の記録（古い順）
 * @param entry - 足す記録
 * @param max - 残す上限
 * @returns 新しい記録（古い順）
 */
export const appendEntry = (
  entries: UsageEntry[],
  entry: UsageEntry,
  max: number = MAX_USAGE_ENTRIES,
): UsageEntry[] => {
  const next = [...entries, entry];
  return next.length > max ? next.slice(next.length - max) : next;
};
