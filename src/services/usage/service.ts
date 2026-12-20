/**
 * Usage Service - 選んだ結果を端末の中（chrome.storage.local）に記録する
 *
 * よく選ぶ結果を上に並べるのに使う。記録は sync に載せず、この端末の外へは出さない。
 */

import { normalizeUrl } from "@/services/core/url";
import {
  appendEntry,
  MAX_USAGE_ENTRIES,
  parseEntries,
  USAGE_STORAGE_KEY,
} from "./helper";
import type { UsageService } from "./interface";
import { logger, toError, UsageServiceError } from "./internal";
import type * as Type from "./types";

const readEntries = async (): Promise<Type.UsageEntry[]> => {
  const stored = await chrome.storage.local.get(USAGE_STORAGE_KEY);
  return parseEntries(stored[USAGE_STORAGE_KEY]);
};

export const createUsageService = (): UsageService => {
  // 読んで書き戻すあいだに別の記録・消去が割り込まないよう、書き込みを一列に並べる
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
  };

  const getEntries = async (): Promise<Type.UsageEntry[]> => {
    try {
      return await readEntries();
    } catch (error) {
      // 並べ替えの加点が無くなるだけなので、検索は止めない
      logger.warn("Failed to read usage entries", { error: String(error) });
      return [];
    }
  };

  const record = ({ url, at }: Type.RecordUsageRequest): Promise<void> =>
    enqueue(async () => {
      if (!url) return;
      try {
        const entries = await readEntries();
        const next = appendEntry(
          entries,
          { url: normalizeUrl(url), at: at ?? Date.now() },
          MAX_USAGE_ENTRIES,
        );
        await chrome.storage.local.set({ [USAGE_STORAGE_KEY]: next });
      } catch (error) {
        logger.error("Failed to record usage:", error);
        throw new UsageServiceError("Failed to record usage", toError(error));
      }
    });

  const clear = (): Promise<void> =>
    enqueue(async () => {
      try {
        await chrome.storage.local.remove(USAGE_STORAGE_KEY);
      } catch (error) {
        logger.error("Failed to clear usage:", error);
        throw new UsageServiceError("Failed to clear usage", toError(error));
      }
    });

  return { getEntries, record, clear };
};

/** Usageサービスのシングルトンインスタンス。 */
export const usageService = createUsageService();
