/**
 * Session Service Types - 最近閉じたタブ・ウィンドウの型定義
 */

/** 閉じたものの種類 */
export type SessionEntryKind = "tab" | "window";

export interface SessionData {
  /** chrome.sessions.restore に渡す ID */
  sessionId: string;
  kind: SessionEntryKind;
  title: string;
  url: string;
  favIconUrl?: string;
  /** 閉じた時刻(エポック秒) */
  lastModified: number;
  /** ウィンドウのときに含まれていたタブの数。タブのときは 1 */
  tabCount: number;
}

export interface Session {
  /** sessionId から作る決定的な ID */
  id: string;
  type: "Session";
  title: string;
  url: string;
  data: SessionData;
}

export interface QuerySessionsRequest {
  option?: QuerySessionsOption;
}

export interface QuerySessionsOption {
  count?: number;
}

export interface RestoreSessionRequest {
  /** 開き直すタブ・ウィンドウの id。省くと最後に閉じたものを開き直す */
  sessionId?: string;
}
