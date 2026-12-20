/**
 * Window Service Types - ブラウザのウィンドウの型定義
 */

export interface WindowData {
  /** chrome.windows の ID */
  id: number;
  /** ウィンドウの前面のタブの ID（切り替えるときに使う） */
  activeTabId: number;
  /** 前面のタブの題名 */
  activeTabTitle: string;
  /** 開いているタブの数 */
  tabCount: number;
  /** 作った順に 1 から振った番号（タブの行の「ウィンドウ 2」と同じ番号） */
  number: number;
  /** 最後に使っていたウィンドウ（今のウィンドウ）か */
  current: boolean;
  /** ウィンドウのタブを最後に使った時刻（エポックミリ秒） */
  lastAccessed: number;
  favIconUrl?: string;
}

export interface Window {
  /** ウィンドウの ID から作る決定的な ID */
  id: string;
  type: "Window";
  /** 前面のタブの題名と、ほかのタブの数（「GitHub ほか12タブ」） */
  title: string;
  /** 前面のタブの URL */
  url: string;
  data: WindowData;
}

export interface QueryWindowsRequest {
  option?: QueryWindowsOption;
}

export interface QueryWindowsOption {
  count?: number;
}
