# Zen Search

[日本語版はこちら](docs/README-ja.md)

[![Version](https://img.shields.io/github/v/release/tomo-local/zen-search)](https://github.com/tomo-local/zen-search/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-install-blue?logo=googlechrome)](https://chromewebstore.google.com/detail/zen-search/cglbkdhmcchklmmhcoekgfmalocmaabl)

> **Find anything in your browser — instantly. Just press `Cmd+T` / `Ctrl+T`.**

![Zen Search demo](docs/assets/demo.gif)

---

## Why Zen Search?

You open 30 tabs, bookmark hundreds of pages, and accumulate months of browser history. When you need something, you end up scrolling through tabs, digging through bookmarks, or typing the same URL from memory.

Zen Search puts everything in one keyboard-driven popup. One shortcut, one search box, everything — tabs, bookmarks, history, and web suggestions — ranked by relevance and ready in milliseconds.

**No mouse required. No extra clicks. Just search.**

---

## Features

- **Unified search** — Tabs, bookmarks, history, and browser suggestions in a single popup, searched in parallel
- **Matches in bold** — The parts of a result's title and domain that match your search words are shown in bold (case-insensitive, word by word) for tabs, bookmarks, history, recently closed tabs, windows and Chrome pages. With `site:github.com react`, only `react` is bolded
- **Keyboard-first** — Open with `Cmd+T` / `Ctrl+T`, navigate with arrow keys, open with `Enter` — never leave the keyboard
- **Choose how to open** — `Cmd+Enter` / `Ctrl+Enter` (or `Cmd`/`Ctrl`+click, middle-click) opens in a background tab and keeps the popup open, `Shift+Enter` opens in a new window, `Alt+Enter` opens in the current tab. Tab results always switch to that tab
- **Close tabs from results** — Press `Shift+Delete` (`fn+Shift+Delete` on a Mac laptop) or click the `×` button to close the selected tab without leaving the search
- **Act on a tab** — Press `Cmd+K` / `Ctrl+K` on a tab result to list what you can do with it: pin / unpin, mute / unmute, duplicate, reload, move to a new window, close, copy the URL or a Markdown link, bookmark. `Esc` goes back to the results. Tab results show a mark when the tab is pinned, muted or playing audio
- **Select several tabs** — Hold `Shift` and press `↑` / `↓` to select tab results (the footer shows how many). `Shift+Delete` then closes all of them, and `Cmd+K` / `Ctrl+K` acts on all of them. `Esc` or changing the search clears the selection
- **Copy links** — `Cmd+C` / `Ctrl+C` copies the URL of the selected result when no text is selected in the search box. `Cmd+Shift+C` / `Ctrl+Shift+C` copies a Markdown link `[title](URL)`. With several tabs selected, each goes on its own line
- **One row per page** — When a page is open in a tab, bookmarked and in your history, it is shown once: the tab wins over the bookmark, and the bookmark over the history entry. URLs that differ only by a trailing slash or a `#fragment` count as the same page; a different query string (`?id=…`) is a different page. Recently closed tabs and web suggestions are not merged
- **Results you pick often come first** — Among results that match about equally well, pages you select often and recently are ranked higher. The record of what you picked (URL and time, up to 500 entries) is kept only on this device in `chrome.storage.local`: it is never synced or sent anywhere, and nothing is recorded in incognito windows. Clear it anytime with "Clear selection history" in Settings
- **Reopen closed tabs** — Type `closed` and press `Tab` to search the tabs and windows you closed recently (up to 25). `Enter` restores them with their back/forward history, unlike reopening from history
- **Switch windows** — With two or more windows open, tab results show which window the tab is in (`Window 2`). Type `window` and press `Tab` to list your windows, named after the active tab and how many other tabs they have (e.g. "GitHub and 12 more tabs"). `Enter` brings the window to the front. Windows are numbered in the order they were opened; the current window is listed last
- **Recent tabs and pages you pick often** — With an empty search box, the list starts with your most recently used tabs (newest first, up to 5, without the tab you are on), then up to 5 pages you have picked at least twice, taken from the selection history on this device. Recent bookmarks and history follow as before. No web suggestions are requested while the box is empty
- **Search one site** — Type `site:github.com react` to search only the tabs, bookmarks and history on `github.com` and its subdomains (`docs.github.com` too). `site:github.com` alone lists that site's pages, newest first. While the filter is on, the domain is shown with a funnel icon at the right of the search box. Web suggestions get your text as typed, `site:` included
- **Open Chrome's own pages** — Type `settings`, `extensions`, `shortcuts`, `downloads`, `history`, `bookmarks`, `passwords`, `clear browsing data`, `flags`, `version` and more to get a row that opens the matching `chrome://` page (Japanese names such as `設定` or `拡張機能` work too). Type `chrome` and press `Tab` to list them all. The list is built into the extension and needs no extra permission
- **Built-in calculator** — Type `2+2` or `(12*8)+4` and get the result inline. Unit conversions such as `10 inch to cm`, `100 kg in lb` or `3 days in hours` work too (currencies are not supported). Press `Enter` on the result to copy the value to the clipboard; add a modifier key (e.g. `Cmd+Enter` / `Ctrl+Enter`) to search the expression instead
- **Keyword search** — Type a keyword, a space and your search, e.g. `gh react`, and the first row searches that site (`Enter`, or a modifier key to open it another way, as with any result). The rest of the results follow, searched with the words after the keyword (`react`), so a bookmark titled "React docs" still shows up. Built in: `gh` GitHub, `yt` YouTube, `w` Wikipedia, `npm` npm, `mdn` MDN. Add, edit or delete keywords under "Keyword search" in Settings: a keyword, a name, and a URL in which `%s` is replaced by your search (URL-encoded). Keywords are case-insensitive, synced with your other settings (`chrome.storage.sync`), and only open a page — Zen Search itself sends nothing
- **Search from the address bar** — Type `z` and a space in Chrome's address bar, then your search: matching tabs, bookmarks, history and Chrome's own pages (and keyword searches such as `z gh react`) appear as suggestions. `Enter` opens the top one, or pick another with the arrow keys; the address bar's own keys for a new tab (such as `Alt+Enter`) work too. Tabs are switched to. Only local results are listed — nothing you type there is sent for web suggestions. When nothing matches, `Enter` searches the web with your first chosen search engine
- **Time zones and dates** — Type `3pm JST in PST`, `10:00 tokyo to new york` or `now in london` to convert a time between time zones, and `2026-12-25 - today` or `today + 30 days` to count days or get a date. Time zones are common abbreviations (`JST`, `PST`, `CET`, …), major cities, or IANA names such as `Europe/Paris`; daylight saving time follows the zone (in summer `PST` is shown as `GMT-7`). A time without a date means today in the source zone, and leaving out the source (`3pm in tokyo`) uses your computer's time zone. Dates are `today`, `tomorrow`, `yesterday` or `YYYY-MM-DD`, and you can add or subtract days, weeks, months or years. Everything is computed in the browser. Press `Enter` to copy the result
- **Developer utilities** — Type `#ff0000` or `rgb(255 0 0)` to get HEX, RGB and HSL with a color swatch; `b64 <text>` / `b64d <text>` to encode / decode Base64 (UTF-8); `urlenc <text>` / `urldec <text>` to URL-encode / decode; `uuid` to generate a UUID; `unix <number>` to turn a Unix time in seconds or milliseconds into a date, and `unix` alone for the current Unix time. The rows appear above your normal results only when they can produce a value, so searches like `url shortener`, `uuid v4` or `unix philosophy` work as before. Press `Enter` on a row to copy its value
- **Open URLs without `https://`** — Type `github.com`, `example.co.jp/path` or `localhost:3000` and the first row opens it directly (`https://` is added; `http://` for `localhost` and IP addresses). Only common top-level domains are recognized, so words like `node.js` are not treated as URLs. The row that searches your text stays below it
- **Commands with `>`** — Type `>` to list commands instead of search results; keep typing to filter them (`>dup`) and press `Enter` to run one. Commands: close duplicate tabs, close the other tabs in this window, close the tabs to the right, sort the tabs of this window by domain, merge all windows into one, reopen the last closed tab, bookmark this page, open settings, and open the keyboard shortcut settings. The close commands show how many tabs they will close (e.g. "Close duplicate tabs (3)") and never close pinned tabs. "Bookmark this page" adds the page you are looking at to "Other bookmarks" and says so when it is already bookmarked. While `>` is typed, nothing else is searched and nothing is sent for suggestions
- **Keyboard shortcut list** — Press `Ctrl+/` (works while typing in the search box) or click the `?` button in the footer to see every key the popup understands. `Esc` closes the list first, then the popup
- **Emacs-style navigation (optional)** — Turn on "Ctrl+N / Ctrl+P to move selection" under Keyboard in Settings (off by default). Ignored while an IME is composing. On Windows and Linux, Chrome reserves `Ctrl+N` for opening a new window and handles it before the extension, so `Ctrl+N` may open a window instead; `Ctrl+P` and the arrow keys still work
- **Side panel mode** — Pin the search panel to your browser sidebar for persistent access. The panel stays open after you pick a result, so you can keep switching tabs
- **Light / dark / system theme** — Matches your OS preference or set it manually
- **Searches in your browser** — Tabs, bookmarks, history and recently closed tabs are searched locally. What you type is sent to your chosen search engine for suggestions. Site icons are read from Chrome's local icon cache and are never fetched from the internet
- **Turn off web suggestions** — Uncheck "Fetch web suggestions" in Settings and what you type is no longer sent for suggestions. The row that searches your typed text with the chosen engine stays, and is sent only when you open it
- **Lightweight** — Minimal footprint; no impact on browsing performance

---

## Install

**Chrome:** [Install from Chrome Web Store](https://chromewebstore.google.com/detail/zen-search/cglbkdhmcchklmmhcoekgfmalocmaabl)

### Usage

1. Press `Cmd+T` (Mac) or `Ctrl+T` (Windows/Linux) to open the search popup
2. Start typing — results appear instantly across all sources
3. Use `↑` / `↓` to navigate, `Enter` to open, `Esc` to close
4. Press `Ctrl+/` to see all keyboard shortcuts

---

## Star this repo

If Zen Search saves you time, a GitHub star helps others find it.

[![GitHub stars](https://img.shields.io/github/stars/tomo-local/zen-search?style=social)](https://github.com/tomo-local/zen-search)

---

## Contributing

Contributions are welcome. Please open an issue or pull request on [GitHub](https://github.com/tomo-local/zen-search).

---

## For Developers

<details>
<summary>Architecture and directory structure</summary>

Built with [WXT](https://wxt.dev/) + React 19 + TypeScript + Tailwind CSS v4.

### Directory Structure

```
src/
  entrypoints/    # Extension entry points
    popup/        # Search UI (main.tsx bootstraps React, App.tsx wires hooks)
    background/   # Service worker (command & message routing, the `z` address bar keyword)
  features/       # Feature-scoped components and hooks by domain
    search/       # Search state, results, keyboard navigation, shortcuts
    theme/        # Theme management (useTheme, ThemeProvider)
    settings/     # Settings (view mode, search engine selection, keyword search, web suggestions on/off, Emacs-style keys, clearing the selection history)
  services/       # Service layer — see docs/services.md for layer design
    result/       # Aggregates results in parallel, fuses with Fuse.js, merges duplicate pages, ranks by usage
    tab/          # Wraps chrome.tabs API
    bookmark/     # Wraps chrome.bookmarks API
    history/      # Wraps chrome.history API
    session/      # Wraps chrome.sessions API (recently closed tabs and windows)
    window/       # Wraps chrome.windows API (open windows, no permission needed)
    chromePage/   # Built-in list of Chrome's own pages (chrome://settings and others) with English and Japanese names
    suggestion/   # Wraps external search suggestion APIs
    command/      # Commands run from `>` (closing, sorting and merging tabs, bookmarking the current page)
    action/       # Query intent, calculator / unit conversion via mathjs, opening URLs typed without a scheme, keyword search rows, time zone / date / developer conversions
    storage/      # Wraps chrome.storage.sync
    usage/        # Records selected results in chrome.storage.local (this device only)
    content/      # Opens/closes the popup via chrome.action.openPopup
    runtime/      # Typed IPC bridge between UI and background
  shared/         # Cross-feature utilities and UI primitives
    components/   # Reusable UI primitives (Layout, ButtonItem, SquareIcon)
    hooks/        # Shared hooks (useTranslation)
    utils/        # Pure utility functions (algorithm helpers)
    lib/          # Library wrappers (i18n)
  locales/        # Locale files (en.json, ja.json)
  assets/         # Global styles
```

### Local Development

1. Clone the repository:
   ```bash
   git clone https://github.com/tomo-local/zen-search.git
   cd zen-search
   ```

2. Install dependencies:
   ```bash
   pnpm install
   ```

3. Start the development server:
   ```bash
   pnpm dev
   ```

4. Load the unpacked extension in your browser.

### Commands

```bash
pnpm dev           # Start dev server (Chrome)
pnpm build         # Build for Chrome
pnpm check         # Biome lint + format (auto-fix)
pnpm compile       # TypeScript type check
pnpm storybook     # Run Storybook on port 6006
```

</details>

---

## License

MIT License — see [LICENSE](LICENSE) for details.
