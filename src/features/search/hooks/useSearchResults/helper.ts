/**
 * useSearchResults関連のユーティリティ関数
 */

import type { Kind, Result, ResultScope } from "@/services/result";
import { isActionResult, isTabResult } from "@/services/result/types";
import {
  type InvalidateCacheKind,
  MessageType,
} from "@/services/runtime/types";
import type { SearchEngineValue } from "@/services/storage/types";
import type { CacheEntry } from "./types";

/**
 * メッセージが INVALIDATE_CACHE メッセージかどうかを確認する型ガード関数。
 * chrome.runtime.onMessage のコールバック引数を安全にナローイングするために使用する。
 * @param message - 検証するメッセージ
 * @returns INVALIDATE_CACHE メッセージの場合は true
 */
export function isInvalidateCacheMessage(message: unknown): message is {
  type: MessageType.INVALIDATE_CACHE;
  kind: InvalidateCacheKind;
} {
  if (typeof message !== "object" || message === null) return false;
  const m = message as { type?: unknown; kind?: unknown };
  return (
    m.type === MessageType.INVALIDATE_CACHE &&
    (m.kind === "Tab" ||
      m.kind === "Bookmark" ||
      m.kind === "History" ||
      m.kind === "Session")
  );
}

/**
 * キャッシュキーを生成
 * @param query - 検索クエリ
 * @param categories - カテゴリ配列
 * @param searchEngines - 有効な検索エンジン一覧
 * @param suggestionsEnabled - オンラインのサジェスト取得が有効か
 * @returns キャッシュキー
 */
export function generateCacheKey(
  query: string | undefined,
  categories: Kind[],
  searchEngines?: SearchEngineValue[],
  suggestionsEnabled?: boolean,
): string {
  const q = query || "";
  const c = [...categories].sort().join(",");
  const e = searchEngines ? [...searchEngines].sort().join(",") : "";
  const s = suggestionsEnabled === false ? "off" : "on";
  return `${q}::${c}::${e}::${s}`;
}

/**
 * 範囲ごとのキャッシュキーを生成
 *
 * ローカル（タブ・ブックマーク・履歴・計算）は検索エンジンやサジェスト設定に依らないので、
 * それらをキーに含めない。設定を切り替えてもローカルの結果は取り直さない。
 * @param scope - 問い合わせる範囲
 * @param query - 検索クエリ
 * @param categories - カテゴリ配列（範囲に依らず全部）
 * @param searchEngines - 有効な検索エンジン一覧
 * @param suggestionsEnabled - オンラインのサジェスト取得が有効か
 * @returns キャッシュキー
 */
export function generateScopedCacheKey(
  scope: ResultScope,
  query: string | undefined,
  categories: Kind[],
  searchEngines?: SearchEngineValue[],
  suggestionsEnabled?: boolean,
): string {
  const key =
    scope === "local"
      ? generateCacheKey(query, categories)
      : generateCacheKey(query, categories, searchEngines, suggestionsEnabled);
  return `${scope}::${key}`;
}

/**
 * 変更のあった種類を含むローカルのキャッシュだけを消す
 *
 * サジェストのキャッシュはタブ・ブックマーク・履歴の変更に依らないので残す
 * （残さないと、ページを読み込むたびに検索エンジンへ問い合わせ直してしまう）。
 * @param cache - キャッシュ
 * @param kind - 変更のあった種類
 */
export function invalidateLocalCache<T>(
  cache: Map<string, CacheEntry<T>>,
  kind: Kind,
): void {
  for (const [key, entry] of cache) {
    if (entry.scope === "local" && entry.categories?.includes(kind)) {
      cache.delete(key);
    }
  }
}

/**
 * 範囲ごとに受け取った結果を一つの一覧にする
 *
 * - 計算結果はローカル側の先頭に入っているので、そのまま先頭に置く
 * - 残りは Fuse のスコア順に混ぜる。同点はローカルを先にする
 *   （まとめて検索したときもサジェストは最後に足されるため、同じ順になる）
 * - クエリがなくスコアがないときは、ローカルの後ろにサジェストを並べる
 * @param local - ローカルの結果（スコア順）
 * @param suggestions - サジェストの結果（スコア順）
 * @returns 一つにした結果
 */
export function mergeResultParts(
  local: Result<Kind>[],
  suggestions: Result<Kind>[],
): Result<Kind>[] {
  if (suggestions.length === 0) return local;

  const head = local.filter(isActionResult);
  const rest = local.filter((r) => !isActionResult(r));
  const rank = (r: Result<Kind>) => r.score ?? Number.POSITIVE_INFINITY;

  const merged: Result<Kind>[] = [...head];
  let i = 0;
  let j = 0;
  while (i < rest.length && j < suggestions.length) {
    const a = rest[i];
    const b = suggestions[j];
    if (a === undefined || b === undefined) break;
    if (rank(a) <= rank(b)) {
      merged.push(a);
      i++;
    } else {
      merged.push(b);
      j++;
    }
  }
  merged.push(...rest.slice(i), ...suggestions.slice(j));
  return merged;
}

/**
 * キャッシュが有効かチェック
 * @param entry - キャッシュエントリ
 * @param expireMs - 有効期限（ミリ秒）
 * @returns 有効ならtrue
 */
export function isCacheValid<T>(
  entry: CacheEntry<T> | null,
  expireMs: number,
): boolean {
  if (!entry) return false;
  const now = Date.now();
  return now - entry.timestamp < expireMs;
}

/**
 * 遅延処理
 * @param ms - 遅延時間（ミリ秒）
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * タイムアウト付きPromise
 * @param promise - 実行するPromise
 * @param timeoutMs - タイムアウト時間（ミリ秒）
 * @returns タイムアウト付きPromise
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("TIMEOUT")), timeoutMs),
    ),
  ]);
}

/**
 * リトライ付き実行
 * @param fn - 実行する関数
 * @param maxRetries - 最大リトライ回数
 * @param delayMs - リトライ間の待機時間（ミリ秒）
 * @returns 実行結果
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number,
  delayMs: number,
): Promise<T> {
  let lastError: unknown;

  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i < maxRetries) {
        await delay(delayMs);
      }
    }
  }

  throw lastError;
}

/**
 * 閉じたタブを検索結果から取り除く
 *
 * Chrome のタブ id（data.id）で照合する。
 * @param results - 検索結果
 * @param removedTabIds - 閉じたタブの id
 * @returns 閉じたタブを含まない検索結果。何も除かなければ同じ配列を返す
 */
export function excludeRemovedTabs(
  results: Result<Kind>[],
  removedTabIds: ReadonlySet<number>,
): Result<Kind>[] {
  if (removedTabIds.size === 0) return results;
  const isRemoved = (r: Result<Kind>) =>
    isTabResult(r) && removedTabIds.has(r.data.id);
  if (!results.some(isRemoved)) return results;
  return results.filter((r) => !isRemoved(r));
}
