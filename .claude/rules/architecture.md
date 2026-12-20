# Architecture

Chrome extension built with [WXT](https://wxt.dev/) + React 19 + TypeScript + Tailwind CSS v4. Opens a search popup (`Cmd+T` / `Ctrl+T`) to search tabs, bookmarks, history, and browser suggestions.

## Entrypoints (`src/entrypoints/`)

- **`popup/`** — Search UI as extension popup. Renders `<SearchApp onClose={() => window.close()} />`.
- **`sidepanel/`** — Same `SearchApp` as a side panel via `<SearchApp variant="sidepanel" />`. Switched via `ViewModeValue` in storage.
- **`background/`** — Service worker. Handles `OPEN_POPUP` command and message routing via `router/command.ts` and `router/message.ts`.

`SWITCH_VIEW_MODE` must call `chrome.action.openPopup()` **synchronously** (before any `await`) to preserve the user gesture token — see `router/message.ts`.

## Feature layer (`src/features/`)

- **`search/hooks/useSearch`** — Core search state (query, type filter, debounce). Uses `useReducer`.
- **`search/hooks/useSearchResults`** — Fetches results via `QUERY_RESULT` message with cache + retry. Local results (`scope: "local"`) are shown first and suggestions (`scope: "suggestion"`) are merged in when they arrive. Tab / bookmark / history / session change notifications invalidate only the matching local cache and re-run the local query after a debounce.
- **`search/hooks/useSearchKeyboard`** — Arrow key navigation, Enter/Tab/Escape/Backspace handlers.
- **`search/hooks/useSearchShortcut`** — Detects if the registered keyboard shortcut was pressed.
- **`theme/hooks/useTheme`** — Reads/writes theme from storage via `useSyncExternalStore`.
- **`settings/hooks/useViewMode`** — Reads/writes `viewMode` (`"popup"` | `"sidepanel"`) via `useSyncExternalStore`.
- **`settings/hooks/useSearchEngines`**, **`useSuggestionsEnabled`**, **`useEmacsBindingsEnabled`** — Read/write the other settings the same way.
- Setting hooks update the snapshot first and roll it back if saving fails (`useTheme` / `useViewMode` / `useSearchEngines` use `persistOptimistically` in `src/shared/utils/optimistic.ts`; the toggles have their own `helper.ts`). Turning suggestions off is the exception: it waits for the save, so the query is never sent out under the old setting.

## Query intent (how the search box is read)

`parseQueryIntent(query, options)` in `src/services/action/intent.ts` is a pure function (no mathjs, no Chrome API) that decides which feature handles the input. `resultService.query` calls it once at the top through `actionService.parseIntent` (every scope, only when there is a query) and keeps it in `intent`; `INTENT_ROWS` in `src/services/result/service.ts` turns it into head rows (local scope). The first match wins:

| # | Intent `kind` | Input shape | Rows (owner) |
| - | ------------- | ----------- | ------------ |
| 1 | `command` | starts with `>` (`query` = text after it) | command rows only, filtered by `query` (#330); no other source or suggestion is queried |
| 2 | `keyword` | first word is a registered keyword, then a space and text (`gh react`) | keyword search row first, other results as usual (#333) |
| 3 | `site` | contains `site:<domain>` (domain needs a dot; `query` = the rest) | search with tabs / bookmarks / history narrowed to the domain (#335) |
| 4 | `utility` / `color` | first word is `uuid` `b64` `b64d` `urlenc` `urldec` `unix`, or the whole input is `#fff` / `#ff0000` / `rgb(…)` | copy rows first, only when a value can be produced (#341) |
| 5 | `timeZone` | `<time> [<zone>] in/to <zone>`; every zone given is known (`now in london` uses the local zone) | copy row with the converted time (#340); checked **before** unit conversion |
| 5 | `date` | `<date> - <date>` or `<date> +/- <n> [unit]` (`today`, `tomorrow`, `yesterday`, `YYYY-MM-DD`) | copy row with the day count or the date (#340) |
| 6 | `calculation` | whole input is math or `<number> <unit> to/in <unit>` | `Action.Calculation` (unchanged) |
| 7 | `url` | URL without a scheme (`github.com`, `localhost:3000`) | `Action.OpenUrl` (unchanged) |
| 8 | `text` | anything else, including empty input | normal search only |

- Steps 1–5 trim the input and read full-width `＞` / `：` as `>` / `:`. Steps 6–7 only trim, so calculation and URL results are exactly what they were before the classifier.
- A `calculation` intent that fails to evaluate still tries the open-URL row (`192.168.1.1/24` is both shapes).
- `command` returns early at the top of `resultService.query` (`commandRows` → `commandService.search`); its `INTENT_ROWS` entry stays `none`. The suggestion scope returns `[]`, so nothing typed after `>` leaves the browser.
- `keyword` is filled by #333 and `utility` / `color` / `timeZone` / `date` by #340 / #341. `site` adds no head rows (`none` in `INTENT_ROWS`); it narrows the sources instead (see below).
- `site` (#335) adds no head rows: `resultService.query` reads Tab / Bookmark / History / Session without the per-source count (history up to `SITE_HISTORY_MAX_RESULTS`, bookmarks and history searched with `<domain> <rest>`), keeps rows whose host is the domain or a subdomain (`matchesDomain`), then cuts each source to its count. The rest of the words is the Fuse query; with no rest, rows are sorted newest first (`sortByRecency`). Suggestions get the original text with `site:`. Chrome pages are not queried. The UI shows the domain next to the search box (`siteDomain` from `useSearch`, which calls `parseQueryIntent` without keywords)
- `utility` / `color` / `timeZone` / `date` go to `actionService.conversionRows(intent)`, which returns `Action.Copy` rows (empty when no value can be produced, never throws) and translates labels in the background. The normal search always runs too, so `url shortener`, `uuid v4` or `unix philosophy` still shows the usual results. The pure parts are `utility.ts`, `timezone.ts` (abbreviation / city table, `Intl` only, IANA zones for DST) and `date.ts`.
- `actionService.parseIntent` passes the built-in `isKnownTimeZone` (from `timezone.ts`) to `parseQueryIntent`; options given by the caller override it.
- Features that change the sources, not only add head rows (#330 hides the other sources and the suggestion fetch, #335 rewrites the query and narrows tabs / bookmarks / history), branch on `intent` at the top of `resultService.query`, before the source requests.
- The UI may import the classifier only from `@/services/action/intent` (and types from `@/services/action/types`). `@/services/action` re-exports through `service.ts`, which pulls mathjs into the UI bundle.
- `options.keywords` (default `[]`) and `options.isKnownTimeZone` (default in `parseQueryIntent`: nothing is known; `actionService.parseIntent` passes the real table, and caller options such as `keywords` are merged on top) are where #333 and #340 plug in their data. `resultService.query` reads `storageService.getSearchKeywords()` when there is a query, passes the keyword strings to `parseIntent`, and hands the full entries to the `INTENT_ROWS` builders as `keywords`. The `keyword` builder fills the URL with `fillUrlTemplate` (every `%s` → `encodeURIComponent(query)`) and respects the `Action.OpenUrl` category.
- The `closed` / `window` + Tab type switches are a UI concern (`useSearch` / `matchType`) and are not part of the intent. Empty input over all categories is the "home" list (recent tabs, pages picked often), decided by `isHomeQuery` in the result helper, not by the intent.

### Adding a new intent or row

1. Add the variant to `QueryIntent` in `src/services/action/types.ts`, a `match*` step in `intent.ts` at its place in the order, and rows to the table in `intent.test.ts` (including false positives).
2. Add its entry to `INTENT_ROWS` (`src/services/result/service.ts`); the mapped type fails to compile until every kind has one. Each kind is its own entry, so parallel PRs only touch their own line.
3. Build rows with the action service: `actionService.copy({ value, label })` → `Action.Copy`, `actionService.command({ commandId, label })` → `Action.Command`, `actionService.openUrl({ query })` → `Action.OpenUrl` for a URL typed without a scheme, `actionService.openLink({ url, input, label? })` → `Action.OpenUrl` for any URL (the keyword row uses it; `label` is shown instead of the URL, with the domain beside it). `label` is display text: rows are built in the background, so translate there with `i18n.t(key)` from `@/shared/lib/i18n` (`chrome.i18n` works in the service worker).
4. A new row kind needs: a `Kind` in `action/types.ts` (+ `ActionDataMap`), `ResultDataMap` in `result/types.ts`, a row component in `ResultItem`'s `ItemMap`, a `FIXED_PLANS` entry in `useSelectResult/helper.ts` if it does not open a URL, and the kind in `defaultCategories`.

### Commands and copy rows

- **Commands** live in `COMMANDS` (`src/services/command/constants.ts`): `{ id, labelKey, status?(deps), run?(deps) }`, with the label in `src/locales/{en,ja}.json` under `commands.*`. `status` runs when the rows are built and returns a `count` (shown as `commands.withCount`, e.g. "Close duplicate tabs (3)") or another `labelKey` ("already bookmarked"). `commandService.search({ query })` builds the translated rows (windows are read once per search) and keeps those whose label or id contains every word. Which tabs a command touches is decided by pure functions in `command/helper.ts` (pinned tabs are never closed); the current window is the last focused normal window, so the popup / side panel never counts as the current page. A command without `run` is run by the UI: `open-settings` (`OPEN_SETTINGS_COMMAND_ID`) clicks the settings button in the footer instead of going to the background. Selecting an `Action.Command` row calls `runtimeService.runCommand({ commandId })` → `RUN_COMMAND` → `commandService.run`, which replies `false` for an unknown id or a failure. `commandService.list()` returns `{ id, labelKey }` for building rows (translate `labelKey` in the background).
- **Tab commands** (`target: "tabs"`, ids in `TAB_COMMAND_IDS` in `command/types.ts`: `pin-tab`, `unpin-tab`, `mute-tab`, `unmute-tab`, `duplicate-tab`, `reload-tab`, `move-tab-to-new-window`, `bookmark-tab`, `close-tab`) act on `tabIds` passed through `runCommand({ commandId, tabIds })` → `run(deps, { tabIds })`. `search()` and `list()` leave them out (they have no target in the `>` command mode) and `run` rejects them without tab ids.
- **Copy rows** (`Action.Copy`) copy `data.value` like the calculator: `navigator.clipboard.writeText` inside the user gesture (no `clipboardWrite` permission), then the "Copied" notice. They have no URL, so modifier keys and middle click also copy.
- `planSelect`: `Action.Command` → `runCommand` (closes the popup, the side panel stays open), `Action.Copy` → `copy`, `Action.Calculation` → `copy` without modifiers, otherwise open the search page.

## Address bar keyword (`z`, #338)

`omnibox: { keyword: "z" }` in `wxt.config.ts` (no permission, no install warning). `src/entrypoints/background/router/omnibox.ts` holds the logic as `createOmniboxHandlers(deps)` (unit-tested with mocks); `background/index.ts` registers `chrome.omnibox.onInputChanged` / `onInputEntered` synchronously.

- `onInputChanged` runs `resultService.query` with `scope: "local"` and categories `Action.OpenUrl` / `Tab` / `Bookmark` / `History` / `ChromePage` (no suggestion fetch, no network). The top result becomes the default suggestion, the next 6 are listed. Rows without a URL are dropped; titles and URLs are XML-escaped. Answers to an older input are ignored.
- `onInputEntered`: a picked suggestion (its `content` is the URL) opens that result; an absolute http(s) URL that is not remembered (the service worker may have restarted) opens as is; typed text re-runs the query and opens the top result; nothing found → `suggestionService.directSearch` with the first engine. Tab results switch to the tab; others open with the disposition (`currentTab` / `newForegroundTab` → `foreground` / `newBackgroundTab` → `background`). Selections from the address bar are not recorded in the usage history.

## Tab actions, multi-select, copy (#329 / #331 / #339)

- `Cmd/Ctrl+K` on a tab row (or with tabs selected) opens the action list in the results area: `useTabActionMenu` builds `Action.Command` rows (with `data.tabIds`) and `Action.Copy` rows in the UI (`buildTabActionRows`, translated with `t`). `SearchApp` feeds `displayed` (menu rows or results) to `useSearchKeyboard` / `ResultList`. `Esc` or `Cmd/Ctrl+K` returns to the results at the previous row; typing closes it. Picking a row runs it like any command / copy row (the popup closes, the side panel goes back to the results).
- `Shift+↑/↓` selects tab rows (`useTabSelection`, kept by tab id with an anchor; only `Tab` rows: Window / ChromePage / keyword (OpenUrl) and other rows are skipped; no wrap-around). `Esc` clears it, and so does a change of query or type. `Shift+Delete` and the action list act on all selected tabs; the footer shows "N selected".
- `Cmd/Ctrl+C` copies the URL of the selected row (or of all selected tabs, one per line) only when the input has no text selection; `Cmd/Ctrl+Shift+C` copies `[title](url)`. Both use `copyText` from `useSelectResult` (same clipboard flow and notice as copy rows).
- `Esc` order: help → action list → tab selection → close.

## Help (shortcut list)

`SHORTCUT_HELP` in `src/features/search/hooks/useSearchShortcut/constants.ts` lists the sections and keys. To add a key, add one item (`keys` can be a function of `{ isMac }`; `when` hides it when the setting is off) and its `help.items.*` text in both locales. `buildShortcutHelp` drops hidden items and empty sections. Only list keys that work.

## Shared (`src/shared/`)

Cross-feature resources organized by type:

- **`components/`** — Reusable UI primitives (`Layout`, `ButtonItem`, `SquareIcon`)
- **`hooks/`** — Shared hooks (`useTranslation`)
- **`utils/`** — Pure utility functions (`algorithm.ts` — n-gram similarity)
- **`lib/`** — Library wrappers (`i18n.ts`)

## Storage pattern

Current persisted keys (`chrome.storage.sync`, `SyncStorageKey` in `src/services/storage/types.ts`):

| Key                    | Type                  |
| ---------------------- | --------------------- |
| `theme`                | `ThemeValue`          |
| `viewMode`             | `ViewModeValue`       |
| `searchEngines`        | `SearchEngineValue[]` |
| `suggestionsEnabled`   | `boolean`             |
| `emacsBindingsEnabled` | `boolean`             |
| `searchKeywords`       | `SearchKeywordValue[]` (`{ keyword, name, url }`, #333) |

`searchKeywords`: `undefined` or an invalid value falls back to the defaults (`gh` `yt` `w` `npm` `mdn`); an empty array is kept (the user deleted every keyword). `storageService.setSearchKeywords` validates the list (keyword without spaces, unique case-insensitively, name not empty, URL http(s) with `%s`, at most 50) and refuses reserved keywords: `isReservedSearchKeyword` (a `UTILITY_NAMES` word, anything containing `site:`, or starting with `>`), shared with the settings form. Reading only checks the shape, so a word that becomes reserved later does not reset a synced list (that row just never matches). When it changes, the background broadcasts `INVALIDATE_CACHE` with kind `Keyword` so an open popup re-runs the local query.

The selection history for ranking is not a setting: it lives in `chrome.storage.local` under `selectionHistory` (never synced) and is owned by the `usage` service.

To add a new persisted setting:
1. Add a key to `SyncStorageKey` enum in `src/services/storage/types.ts`
2. Add the value type to `SyncStorage` interface
3. `storageService.get/set/subscribe` work automatically for any `SyncStorageKey`

## Message passing

Background ↔ popup uses typed `MessageType` enum (`src/services/runtime/types.ts`). Add new message types there and handle in `src/entrypoints/background/router/message.ts`.

## i18n

Locales in `src/locales/{en,ja}.json`. Access via `useTranslation` hook (wraps `@wxt-dev/i18n`).

## Linting / Formatting

[Biome](https://biomejs.dev/) (not ESLint/Prettier). Config in `biome.json`. Run `pnpm check` to auto-fix.
