/**
 * useSearchResults関連のユーティリティ関数
 */

import type { Kind, Result, ResultScope } from "@/services/result";
import {
  isActionResult,
  isCopyResult,
  isTabResult,
} from "@/services/result/types";
import {
  type InvalidateCacheKind,
  MessageType,
} from "@/services/runtime/types";
import type { SearchEngineValue } from "@/services/storage/types";
import { ERROR_CODES, ERROR_MESSAGE_KEYS } from "./constants";
import type {
  CacheEntry,
  ResultError,
  ResultErrorCode,
  ResultPart,
} from "./types";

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
      m.kind === "Session" ||
      m.kind === "Usage" ||
      m.kind === "Keyword")
  );
}

/**
 * 変更の種類から、結果が変わるカテゴリを求める
 *
 * 選んだ記録（"Usage"）はタブ・ブックマーク・履歴の並びに効くので、その三つを返す。
 * キーワード検索の設定（"Keyword"）は先頭の Action.OpenUrl の行に効く。
 * @param kind - 変更の種類
 * @returns 結果が変わるカテゴリ
 */
export function kindsAffectedBy(kind: InvalidateCacheKind): Kind[] {
  switch (kind) {
    case "Usage":
      return ["Tab", "Bookmark", "History"];
    // ウィンドウの一覧はタブから作るので、タブが変われば一緒に取り直す
    case "Tab":
      return ["Tab", "Window"];
    // キーワード検索の行は Action.OpenUrl の行として先頭に出る
    case "Keyword":
      return ["Action.OpenUrl"];
    default:
      return [kind];
  }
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
  kind: InvalidateCacheKind,
): void {
  const kinds = kindsAffectedBy(kind);
  for (const [key, entry] of cache) {
    if (
      entry.scope === "local" &&
      entry.categories?.some((c) => kinds.includes(c))
    ) {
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

/** 今の検索で受け取った範囲から決めた、表示する内容 */
export type ResultPartsView =
  | { status: "pending" }
  | { status: "failed" }
  | { status: "show"; results: Result<Kind>[]; done: boolean };

/**
 * 今の検索で受け取った範囲ごとの結果から、表示する内容を決める
 *
 * - 別の検索（古いクエリなど）の結果は使わない
 * - ローカルを問い合わせるときは、ローカルが届いた時点で表示する（サジェストは後から足す）
 * - ローカルを問い合わせないときは、サジェストが届くのを待つ
 * - 先に表示する側が失敗したら failed。サジェストだけの失敗ではローカルの結果を出したままにする
 * @param searchKey - 今の検索（generateCacheKey）
 * @param wantLocal - ローカルを問い合わせるか
 * @param wantSuggestion - サジェストを問い合わせるか
 * @param local - 受け取ったローカルの結果
 * @param suggestion - 受け取ったサジェストの結果
 * @returns 表示する内容。done は両方そろったか
 */
export function resolveResultParts(
  searchKey: string,
  wantLocal: boolean,
  wantSuggestion: boolean,
  local: ResultPart | null,
  suggestion: ResultPart | null,
): ResultPartsView {
  const pick = (want: boolean, part: ResultPart | null) =>
    !want ? null : part?.key === searchKey ? part : undefined;
  const localPart = pick(wantLocal, local);
  const suggestionPart = pick(wantSuggestion, suggestion);

  const first = wantLocal ? localPart : suggestionPart;
  if (first === undefined) return { status: "pending" };
  if (first?.status === "failed") return { status: "failed" };

  return {
    status: "show",
    results: mergeResultParts(
      localPart?.status === "done" ? localPart.data : [],
      suggestionPart?.status === "done" ? suggestionPart.data : [],
    ),
    done: localPart !== undefined && suggestionPart !== undefined,
  };
}

/**
 * 結果をキャッシュしてよいか。同じ入力でも値が毎回変わる行（`uuid`・`unix`・
 * `now in london` のコピーの行）を含むときは、打ち直すたびに作り直すのでキャッシュしない
 * @param results - 取得した結果
 * @returns キャッシュしてよければ true
 */
export function isCacheable(results: Result<Kind>[]): boolean {
  return !results.some((r) => isCopyResult(r) && r.data.volatile);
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

/**
 * 取得の失敗を UI に出すエラーに変換する
 *
 * メッセージは翻訳キーで返し、表示する側で翻訳する。
 * @param err - 取得で投げられたもの
 * @returns エラー情報
 */
export function toResultError(err: unknown): ResultError {
  const message = err instanceof Error ? err.message : String(err);
  const code: ResultErrorCode =
    message === "TIMEOUT"
      ? ERROR_CODES.TIMEOUT
      : message.includes("MAX_RETRIES")
        ? ERROR_CODES.MAX_RETRIES
        : message.includes("network")
          ? ERROR_CODES.NETWORK
          : ERROR_CODES.UNKNOWN;
  return { code, messageKey: ERROR_MESSAGE_KEYS[code], originalError: err };
}

/** 取得に失敗したときの扱い。show: 結果を空にしてエラーを出す / ignore: 今の表示を残す */
export type FailureHandling = "show" | "ignore";

/**
 * 取得に失敗したときの扱いを決める
 *
 * - ユーザーが打った検索の失敗は、前の結果と区別がつくよう結果を空にしてエラーを出す
 * - 裏での再検索（キャッシュ無効化による取り直し）の失敗は、表示中の結果を残し、エラーも出さない
 * - ただし裏での再検索でも、今の検索の結果をまだ一度も出していなければエラーにする
 *   （ユーザーの検索の取得中に取り直しが割り込むと、ユーザーの検索の結果は捨てられるため。
 *   無視すると読み込み中のまま終わらない）
 * @param silent - 裏での再検索か
 * @param shown - 今の検索の結果をすでに表示しているか
 * @returns 扱い
 */
export function getFailureHandling(
  silent: boolean,
  shown: boolean,
): FailureHandling {
  return silent && shown ? "ignore" : "show";
}
