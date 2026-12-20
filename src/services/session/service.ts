/**
 * Session Service - 最近閉じたタブ・ウィンドウの検索と復元
 */

import { convertSession } from "./converter";
import { limitResults } from "./helper";
import type { SessionService } from "./interface";
import { logger, SessionServiceError, toError } from "./internal";
import type * as Type from "./types";

const querySessions = async ({
  option,
}: Type.QuerySessionsRequest): Promise<Type.Session[]> => {
  try {
    // maxResults を省くと上限(MAX_SESSION_RESULTS = 25)まで返る
    const response = await chrome.sessions.getRecentlyClosed();

    const sessions = response
      .map(convertSession)
      .filter((session): session is Type.Session => session !== null)
      .sort((a, b) => b.data.lastModified - a.data.lastModified);

    logger.info(`Queried sessions: ${sessions.length} found`, {
      payload: { option },
      count: sessions.length,
    });

    return limitResults(option?.count)(sessions);
  } catch (error) {
    logger.error("Failed to query sessions:", error, { payload: { option } });
    throw new SessionServiceError("Failed to query sessions", toError(error));
  }
};

const restoreSession = async ({
  sessionId,
}: Type.RestoreSessionRequest): Promise<void> => {
  try {
    logger.info(`Restoring session with ID: ${sessionId}`);
    await chrome.sessions.restore(sessionId);
  } catch (error) {
    logger.error("Failed to restore session:", error, {
      payload: { sessionId },
    });
    throw new SessionServiceError("Failed to restore session", toError(error));
  }
};

export const createSessionService = (): SessionService => ({
  query: querySessions,
  restore: restoreSession,
});

/** Sessionサービスのシングルトンインスタンス。 */
export const sessionService = createSessionService();
