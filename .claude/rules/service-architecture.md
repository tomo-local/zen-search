# Service Architecture

## Service Access Architecture

### Intended Architecture (migration target)

UI (popup / sidepanel / features) must reference **only the `runtime` service**. All other services must be called exclusively from the background service worker.

```
[UI: popup / sidepanel / features]
        │
        │ only runtime service
        ▼
[runtime service]  ──(chrome.runtime.sendMessage)──▶  [background]
                                                            │
                                          ┌─────────────────┼──────────────────┐
                                          ▼                 ▼                  ▼
                                      content           storage     result / tab / bookmark
                                                                    history / suggestion / action
```

- **Type-only imports** (`import type { ... }`) from any service are allowed in UI — they are erased at build time and carry no runtime dependency.
- **Runtime calls** (instantiating or calling service methods) must not appear in UI code except via `runtimeService`.

### Current State (as of 2026-12)

The migration is done: UI code calls no service other than `runtimeService`.

| Service   | Used from UI | Note                                                                                                       |
| --------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| `runtime` | ✅ correct   | `runtimeService` in the search / settings / theme hooks and `popup/main.tsx`, `sidepanel/main.tsx`         |
| `storage` | ✅ correct   | Only pure helpers and types (`SyncStorageKey`, `getDefault*`, `isValid*`); reads/writes go through runtime |
| `result`  | ✅ correct   | Only types and pure type guards (`isTabResult`, `isActionResult`)                                          |
| others    | ✅ type-only | `content`, `tab`, `bookmark`, `history`, `suggestion`, `action`, `session`, `usage`, `command`, `window`, `chromePage` (types or not imported) |

Do not add direct service calls to UI code — route through `runtime` instead.

---

## Service Layers

Services in `src/services/` fall into three layers:

| Layer              | Services                                                                    | Characteristics                                           |
| ------------------ | --------------------------------------------------------------------------- | --------------------------------------------------------- |
| **Application**    | `result`, `command`, `action` (future)                                      | Orchestrate multiple services; no direct Chrome API calls |
| **Infrastructure** | `tab`, `bookmark`, `history`, `suggestion`, `storage`, `content`, `runtime` | Wrap Chrome APIs or external systems; no business logic   |
| **Domain**         | `action` (current)                                                          | Pure logic; no Chrome API or network dependency           |

`action` is currently a Domain service (pure mathjs logic). As more action types are added, it will evolve into an Application service with sub-handlers, similar to `result`.

## Service Roles

Each service in `src/services/` has a single, well-defined responsibility. Follow the patterns below when implementing or extending services.

### result

**Interface:** `src/services/result/interface.ts`

**Role:** Application orchestrator. Aggregates results from all source services in parallel and applies fuzzy search.

- Calls Tab / Bookmark / History / Suggestion / Action in parallel via `Promise.allSettled()`
- Distributes the requested count evenly across services
- Prepends action rows at the top: classifies the query once at the start of `query` with `actionService.parseIntent` and builds rows per intent kind in `INTENT_ROWS` (see "Query intent" in `architecture.md`)
- Applies Fuse.js fuzzy search (threshold: 0.4) over title + url fields and attaches the Fuse `score` to each result
- `filters.scope` limits the query to `"local"` (Tab / Bookmark / History / Session / actions) or `"suggestion"`; omitted means both. `categories` is always the full list so per-source counts do not change. The UI queries both scopes separately and merges them by score (`mergeResultParts`), which gives the same order as one query over everything
- Merges duplicate pages (`normalizeUrl` in `services/core/url.ts`: no fragment, no trailing slash, query kept) across Tab / Bookmark / History, keeping Tab > Bookmark > History. Merged after Fuse filtering (only matched rows); the kept rows take the position and score of the group's first (best) row, so the list stays sorted. All tabs are kept; Session / Suggestion / actions (calculation, open URL) are never merged
- Attaches `highlights` (`{ title?, subtitle? }` as `TextRange[]`) last, in `result/highlight.ts` (#336): each word of the effective query (`site:` / keyword intents use their `query`) is matched case-insensitively against the text the row shows (`displayTitleOf` / `displaySubtitleOf`: Bookmark / History domain, ChromePage URL). Only Tab / Bookmark / History / Session / Window / ChromePage rows get it; the row components render it with `HighlightedText` (bold spans, same text for screen readers)
- Home (empty query over all categories, `isHomeQuery`): recent tabs first (up to 5, without the current tab = the active tab of `windowService`'s current window), then pages picked at least twice (`rankFrequentUrls`, resolved to existing Tab / Bookmark / History rows or looked up in history; deleted history is not brought back), then the rest as before. No suggestion fetch. Type-filtered empty searches (Tab, History, Closed, Window …) are unchanged
- When two or more windows are open, Tab rows get `data.windowNumber` (`withWindowNumbers`); the `Window` category lists `windowService.query()` rows. A failed window read only drops the numbers
- Subtracts a usage (frecency) bonus from the score of Tab / Bookmark / History results, using `usageService.getEntries()` (local scope with a query, or home), and re-sorts by score. Scores can become negative. Suggestions get no bonus, so `mergeResultParts` still gives the same order as one query
- `ChromePage` rows (Chrome's own pages) come from the `chromePage` service with their own score (matched on English / Japanese names and aliases), so they skip Fuse and are mixed in by score. They are queried only with a query, or with an empty query when `ChromePage` is the only category (the "Chrome" type). With other sources at most `CHROME_PAGE_MAX_ROWS` (5) rows are shown. `countSources` counts them with the action rows as one source. They are never shown on the home screen (empty query over all categories)
- Do not add Chrome API calls here — delegate to source services

### tab

**Interface:** `src/services/tab/interface.ts`

**Role:** Manage browser tabs (query, create, activate, remove).

- Wraps `chrome.tabs` and `chrome.windows` APIs
- Sorts results by `lastAccessed` descending (most recent first)
- Filters by keyword using AND-logic regex matching against title and URL
- Converts `chrome.tabs.Tab` → `Tab` via `converter.ts`
- For the tab commands (#329): `setPinned`, `setMuted`, `duplicate`, `reload` (each rejects an empty `tabIds`) and `createWindowWithTab({ tabId })` (returns the new window id; `move-tab-to-new-window` then `move`s the rest there). Bulk close uses `removeMany`

### bookmark

**Interface:** `src/services/bookmark/interface.ts`

**Role:** Search and retrieve browser bookmarks.

- Wraps `chrome.bookmarks` APIs
- Recursively flattens the bookmark tree to extract URL-only nodes (excludes folders)
- Returns recent bookmarks (via `getRecent`) when no query is provided
- Attaches favicon via Chrome's `_favicon` API (`getFaviconUrl` in `src/services/core/favicon.ts`); nothing is sent outside the browser

### history

**Interface:** `src/services/history/interface.ts`

**Role:** Search browser history.

- Wraps `chrome.history.search`
- Default max results: 100 items
- Supports time range filtering (`startTime` / `endTime`)
- Attaches favicon using the same `_favicon` helper as bookmark

### suggestion

**Interface:** `src/services/suggestion/interface.ts`

**Role:** Fetch search suggestions from Google Suggest API.

- Calls `https://www.google.com/complete/search?client=chrome&q={query}`
- Parses JSONP response and normalizes to `Suggestion[]`
- Always prepends the original query as the first suggestion
- Returns empty array if query is blank; falls back to original query on fetch failure

### action

**Interface:** `src/services/action/interface.ts`

**Role:** Interpret the query and build the action rows shown at the head of the results. Designed to grow into an orchestrator (similar to `result`) as more action types are added.

- `parseIntent` (`intent.ts`, pure, no mathjs): classifies the query in a fixed order — command, keyword, `site:`, utility / color, time zone, date, calculation, URL, text. Shape checks for calculation and URL live in `detect.ts` (no mathjs) so the UI can import the classifier later. The service's `parseIntent` passes the built-in time zone table (`timezone.ts`)

- `conversionRows(intent)`: `Action.Copy` rows for `utility` / `color` (`utility.ts`) and `timeZone` / `date` (`timezone.ts`, `date.ts`; `Intl` only, no network). Labels are translated here with `i18n.t` (background). Returns `[]` when no value can be produced and never throws. Rows whose value changes for the same input (`uuid`, `unix`, `now in …`) carry `volatile: true`, and the UI does not cache them

- `Action.Calculation`: uses `mathjs` to evaluate the query only when the whole input is a math expression, or a unit conversion of the form `<number> <unit> (to|in) <unit>` (e.g. `10 inch to cm`). A unit conversion is shown only when mathjs returns a Unit; the result is formatted with 6 significant digits (`"25.4 cm"`). Currencies are not supported. The result URL links to `https://www.google.com/search?q={expr}`; id is `calculation-<expr>`
- `Action.OpenUrl`: when the query looks like a URL typed without a scheme (`github.com`, `example.co.jp/path`, `localhost:3000`, IPv4), returns a row that opens it with `https://` added (`http://` for localhost and IPv4). Domains must end in a TLD from `KNOWN_TLDS` (`constants.ts`), which leaves out file extensions such as `js`, `md`, `py`. The search row from suggestions is kept, so both "open" and "search" are shown; id is `open-url-<url>`
- `Action.Command`: `command({ commandId, label })` returns a row that runs a command from the `command` service; id is `command-<commandId>`, `url` is empty
- `Action.Copy`: `copy({ value, label })` returns a row that copies `value`; id is `copy-<label>-<value>`, `url` is empty
- In `result`, action categories count as one source when the count is divided per category
- **Future:** each action type will be extracted to `handlers/` (e.g., `handlers/calculation.ts`, `handlers/conversion.ts`); `service.ts` will become an orchestrator

### chromePage

**Interface:** `src/services/chromePage/interface.ts`

**Role:** Search Chrome's own pages (`chrome://settings`, `chrome://extensions/shortcuts`, …) from the local list `CHROME_PAGES` (`constants.ts`). Domain service: no Chrome API except `chrome.i18n.getUILanguage()` to pick the English or Japanese name.

- `query({ query, option })`: an empty query returns every page in list order; otherwise pages whose name, alias or URL path matches (exact 0, prefix 0.1–0.2, word prefix 0.25, every word 0.3; at least 2 characters; a leading `chrome` / `chrome://` is ignored; katakana and hiragana are the same), closest first
- Pages are opened by the normal `open` plan (`chrome.tabs.create`); every URL in the list was checked to open in Chromium. Add a page only after checking it opens

### command

**Interface:** `src/services/command/interface.ts`

**Role:** Run commands chosen from the search box (background only).

- The registry is `COMMANDS` in `constants.ts` (`{ id, labelKey, status?(deps), target?, run?(deps, { tabIds }) }`); `run` gets the injected services (`tab`, `bookmark`, `session`, `translate`)
- Commands with `target: "tabs"` act on the tabs passed as `tabIds` (action list #329) and are left out of `search()` / `list()`; `bookmark-tab` reads titles / URLs from `getWindows` and skips pages already bookmarked (`findByUrl` / `add`)
- `run({ commandId })` rejects for an unknown id or when the command fails; the router replies `RUN_COMMAND` with `false`
- `list()` returns `{ id, labelKey }` without the run functions

### content

**Interface:** `src/services/content/interface.ts`

**Role:** Open and close the extension popup or sidepanel.

- Calls `chrome.action.openPopup()` to open the popup
- Calls `window.close()` to close the popup
- `chrome.action.openPopup()` **must be called synchronously** (before any `await`) to preserve the user gesture token

### storage

**Interface:** `src/services/storage/interface.ts`

**Role:** Persist user preferences to `chrome.storage.sync`.

- Wraps Chrome storage callbacks in Promises
- Current keys (`SyncStorageKey`):
  - `theme` (`"light" | "dark" | "system"`)
  - `viewMode` (`"popup" | "sidepanel"`)
  - `searchEngines` (`SearchEngineValue[]`, at least one)
  - `suggestionsEnabled` (`boolean`, default `true`)
  - `emacsBindingsEnabled` (`boolean`, default `false`)
- `chrome.storage.local` is not handled here: `selectionHistory` belongs to the `usage` service
- Provides a `subscribe(key, callback)` pattern that returns an unsubscribe function
- To add a new key: add to `SyncStorageKey` enum and `SyncStorage` interface in `types.ts`

### usage

**Interface:** `src/services/usage/interface.ts`

**Role:** Record selected results for ranking (frecency).

- Stores `{ url, at }` (normalized URL, epoch ms) in `chrome.storage.local` under `selectionHistory` — never in `sync`
- Keeps at most 500 entries and drops the oldest first; writes are serialized
- Recorded via `RECORD_USAGE` (UI: `runtimeService.recordUsage`). Nothing is recorded in incognito (`chrome.extension.inIncognitoContext`, incognito tabs, or an incognito last-focused window)
- Cleared via `CLEAR_USAGE` from Settings; the background then broadcasts `INVALIDATE_CACHE` with kind `"Usage"`, which drops the UI's local Tab / Bookmark / History cache entries and re-runs the local query

### runtime

**Interface:** `src/services/runtime/interface.ts`

**Role:** IPC bridge between popup/sidepanel and the background service worker.

- Sends typed messages via `chrome.runtime.sendMessage` using `MessageType` enum
- Wraps errors in `RuntimeServiceError`
- `openContent` falls back to `contentService.open` if message delivery fails; `closeContent` calls `contentService.close` directly
- Setters (`setTheme`, `setViewMode`, `setSearchEngines`, `setSuggestionsEnabled`, `setEmacsBindingsEnabled`) and `clearUsage` / `restoreSession` / `runCommand` reject when the background replies with `result: false`, so callers can roll back
- Add new message types to `MessageType` in `types.ts`, then handle in `background/router/message.ts`
