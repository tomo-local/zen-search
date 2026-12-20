import { defineConfig } from "wxt";
import tailwindcss from "@tailwindcss/vite";

// See https://wxt.dev/api/config.html
export default defineConfig({
  webExt: {
    disabled: true,
  },
  browser: "chrome",
  modules: ["@wxt-dev/module-react", "@wxt-dev/auto-icons", "@wxt-dev/i18n/module"],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  srcDir: "src",
  outDir: "dist",
  manifest: {
    // Product name: not translated, so it stays a literal instead of __MSG_*__
    name: "Zen Search",
    default_locale: "en",
    current_locale: "en",
    description: "__MSG_manifest_description__",
    version: "1.8.4",
    permissions: ["tabs", "history", "activeTab", "bookmarks", "storage", "sidePanel", "sessions", "favicon"],
    host_permissions: [
      "https://www.google.com/complete/*",
      "https://api.bing.com/*",
      "https://ac.duckduckgo.com/*",
      "https://search.brave.com/api/*",
      "https://ac.ecosia.org/*",
      "https://search.yahoo.co.jp/sugg/*",
    ],
    minimum_chrome_version: "116",
    // アドレスバーで `z` と空白を打つと zen-search の検索になる（#338）。権限は要らない
    omnibox: { keyword: "z" },
    commands: {
      OPEN_POPUP: {
        suggested_key: {
          default: "Ctrl+T",
          mac: "Command+T",
        },
        description: "__MSG_manifest_commandOpenPopup__",
      },
    },
  },
});
