/**
 * Window Service - 開いているウィンドウの一覧（chrome.windows は権限が要らない）
 */

import { convertWindow } from "./converter";
import { limitResults } from "./helper";
import type { WindowService } from "./interface";
import { logger, toError, WindowServiceError } from "./internal";
import type * as Type from "./types";

const queryWindows = async ({
  option,
}: Type.QueryWindowsRequest): Promise<Type.Window[]> => {
  try {
    const [windows, current] = await Promise.all([
      chrome.windows.getAll({ populate: true, windowTypes: ["normal"] }),
      // service worker には「今のウィンドウ」がないため、最後に使ったウィンドウを今のウィンドウとする
      chrome.windows
        .getLastFocused({ windowTypes: ["normal"] })
        .catch(() => undefined),
    ]);

    // 番号は作った順（ID の小さい順）。並べ替えても同じウィンドウは同じ番号になる
    const results = [...windows]
      .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
      .map((window, i) => convertWindow(window, i + 1, current?.id))
      .filter((window): window is Type.Window => window !== null)
      // 最近使った順。今のウィンドウは切り替える先ではないので最後に置く
      .sort((a, b) =>
        a.data.current !== b.data.current
          ? a.data.current
            ? 1
            : -1
          : b.data.lastAccessed - a.data.lastAccessed,
      );

    logger.info(`Queried windows: ${results.length} found`, {
      payload: { option },
      count: results.length,
    });

    return limitResults(option?.count)(results);
  } catch (error) {
    logger.error("Failed to query windows:", error, { payload: { option } });
    throw new WindowServiceError("Failed to query windows", toError(error));
  }
};

export const createWindowService = (): WindowService => ({
  query: queryWindows,
});

/** Windowサービスのシングルトンインスタンス。 */
export const windowService = createWindowService();
