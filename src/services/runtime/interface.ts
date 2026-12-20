import type { RunCommandRequest } from "@/services/command/types";
import type {
  Kind,
  QueryResultsRequest,
  Result,
} from "@/services/result/types";
import type { RecordUsageMessageRequest } from "@/services/runtime/types";
import type { RestoreSessionRequest } from "@/services/session/types";
import type {
  SearchEngineValue,
  SearchKeywordValue,
  ThemeValue,
  ViewModeValue,
} from "@/services/storage/types";
import type {
  CreateTabRequest,
  RemoveTabRequest,
  UpdateTabRequest,
} from "@/services/tab/types";

/** IPC bridge between UI and the background service worker. */
export interface RuntimeService {
  /** Opens a new tab via the background. */
  createTab: (request: CreateTabRequest) => Promise<void>;
  /** Activates a tab via the background. */
  updateTab: (request: UpdateTabRequest) => Promise<void>;
  /** Closes a tab via the background. */
  removeTab: (request: RemoveTabRequest) => Promise<void>;
  /** Restores a recently closed tab or window via the background. */
  restoreSession: (request: RestoreSessionRequest) => Promise<void>;
  /** Runs a command (Action.Command row) via the background. Rejects when the background replies with `result: false`. */
  runCommand: (request: RunCommandRequest) => Promise<void>;
  /** Queries all result sources via the background. */
  queryResults: (request: QueryResultsRequest) => Promise<Result<Kind>[]>;
  /** Opens the extension popup or sidepanel. */
  openContent: () => Promise<void>;
  /** Closes the current popup window. */
  closeContent: () => void;
  /**
   * Establishes a persistent port connection to prevent MV3 service worker idle termination.
   * Automatically reconnects if the connection is dropped.
   */
  connectPort: (name: string, onMessage?: (message: unknown) => void) => void;
  /** Reads the persisted theme via the background. */
  getTheme: () => Promise<ThemeValue>;
  /** Persists the theme via the background. */
  setTheme: (theme: ThemeValue) => Promise<void>;
  /** Reads the persisted view mode via the background. */
  getViewMode: () => Promise<ViewModeValue>;
  /** Persists the view mode via the background. */
  setViewMode: (viewMode: ViewModeValue) => Promise<void>;
  /** Reads the persisted search engines via the background. */
  getSearchEngines: () => Promise<SearchEngineValue[]>;
  /** Persists the search engines via the background. */
  setSearchEngines: (engines: SearchEngineValue[]) => Promise<void>;
  /** Reads the keyword searches (#333) via the background. */
  getSearchKeywords: () => Promise<SearchKeywordValue[]>;
  /** Persists the keyword searches via the background. Rejects when the background refuses or fails to save. */
  setSearchKeywords: (keywords: SearchKeywordValue[]) => Promise<void>;
  /** Reads whether online suggestions are enabled via the background. */
  getSuggestionsEnabled: () => Promise<boolean>;
  /** Persists whether online suggestions are enabled via the background. */
  setSuggestionsEnabled: (enabled: boolean) => Promise<void>;
  /** Reads whether Emacs-style Ctrl+N / Ctrl+P navigation is enabled via the background. */
  getEmacsBindingsEnabled: () => Promise<boolean>;
  /** Persists whether Emacs-style Ctrl+N / Ctrl+P navigation is enabled via the background. */
  setEmacsBindingsEnabled: (enabled: boolean) => Promise<void>;
  /**
   * Records a selected result (URL and time) on this device via the background.
   * Does nothing in an incognito context. Never throws: a failed record must not block opening the result.
   */
  recordUsage: (request: RecordUsageMessageRequest) => Promise<void>;
  /** Deletes all selected result records via the background. */
  clearUsage: () => Promise<void>;
}
