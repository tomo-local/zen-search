/**
 * ChromePage Service Constants - 手元に持つ Chrome のページの一覧
 *
 * どれも chrome.tabs.create({ url }) で開けることを Chromium で確かめたもの。
 * 足すときは、開けることを確かめてから足す(chrome://kill のような開くと動くページは入れない)。
 */

import type { ChromePageEntry } from "./types";

export const CHROME_PAGES: readonly ChromePageEntry[] = [
  {
    id: "settings",
    url: "chrome://settings",
    name: { en: "Settings", ja: "設定" },
    aliases: ["preferences", "options", "せってい"],
  },
  {
    id: "extensions",
    url: "chrome://extensions",
    name: { en: "Extensions", ja: "拡張機能" },
    aliases: ["addons", "add-ons", "plugins", "アドオン"],
  },
  {
    id: "extensionShortcuts",
    url: "chrome://extensions/shortcuts",
    name: {
      en: "Extension keyboard shortcuts",
      ja: "拡張機能のショートカット",
    },
    aliases: ["shortcuts", "hotkeys", "keybindings", "ショートカット"],
  },
  {
    id: "downloads",
    url: "chrome://downloads",
    name: { en: "Downloads", ja: "ダウンロード" },
    aliases: [],
  },
  {
    id: "history",
    url: "chrome://history",
    name: { en: "History", ja: "履歴" },
    aliases: ["browsing history", "閲覧履歴"],
  },
  {
    id: "bookmarks",
    url: "chrome://bookmarks",
    name: { en: "Bookmark manager", ja: "ブックマーク マネージャ" },
    aliases: ["bookmarks", "ブックマーク", "お気に入り"],
  },
  {
    id: "passwords",
    url: "chrome://password-manager/passwords",
    name: { en: "Password Manager", ja: "パスワード マネージャー" },
    aliases: ["passwords", "パスワード"],
  },
  {
    id: "clearBrowsingData",
    url: "chrome://settings/clearBrowserData",
    name: { en: "Clear browsing data", ja: "閲覧履歴データの削除" },
    aliases: ["clear cache", "clear history", "cookies", "キャッシュ"],
  },
  {
    id: "privacy",
    url: "chrome://settings/privacy",
    name: { en: "Privacy and security", ja: "プライバシーとセキュリティ" },
    aliases: ["security", "セキュリティ"],
  },
  {
    id: "siteSettings",
    url: "chrome://settings/content",
    name: { en: "Site settings", ja: "サイトの設定" },
    aliases: ["permissions", "notifications", "権限", "通知"],
  },
  {
    id: "searchEngines",
    url: "chrome://settings/searchEngines",
    name: { en: "Search engines", ja: "検索エンジン" },
    aliases: ["site search"],
  },
  {
    id: "appearance",
    url: "chrome://settings/appearance",
    name: { en: "Appearance", ja: "デザイン" },
    aliases: ["theme", "font", "テーマ", "フォント"],
  },
  {
    id: "autofill",
    url: "chrome://settings/autofill",
    name: { en: "Autofill", ja: "自動入力" },
    aliases: ["addresses", "payment methods", "住所", "お支払い方法"],
  },
  {
    id: "onStartup",
    url: "chrome://settings/onStartup",
    name: { en: "On startup", ja: "起動時" },
    aliases: ["startup", "home page", "起動"],
  },
  {
    id: "languages",
    url: "chrome://settings/languages",
    name: { en: "Languages", ja: "言語" },
    aliases: ["translate", "spell check", "翻訳"],
  },
  {
    id: "accessibility",
    url: "chrome://settings/accessibility",
    name: { en: "Accessibility", ja: "ユーザー補助機能" },
    aliases: ["a11y", "アクセシビリティ"],
  },
  {
    id: "performance",
    url: "chrome://settings/performance",
    name: { en: "Performance", ja: "パフォーマンス" },
    aliases: ["memory saver", "メモリ"],
  },
  {
    id: "system",
    url: "chrome://settings/system",
    name: { en: "System", ja: "システム" },
    aliases: ["proxy", "hardware acceleration", "プロキシ"],
  },
  {
    id: "resetSettings",
    url: "chrome://settings/reset",
    name: { en: "Reset settings", ja: "設定のリセット" },
    aliases: ["reset", "リセット"],
  },
  {
    id: "about",
    url: "chrome://settings/help",
    name: { en: "About Chrome", ja: "Chrome について" },
    aliases: ["update", "アップデート", "更新"],
  },
  {
    id: "version",
    url: "chrome://version",
    name: { en: "Version", ja: "バージョン情報" },
    aliases: ["バージョン"],
  },
  {
    id: "flags",
    url: "chrome://flags",
    name: { en: "Experiments (flags)", ja: "試験運用版の機能" },
    aliases: ["flags", "experiments", "試験運用"],
  },
  {
    id: "inspect",
    url: "chrome://inspect",
    name: { en: "Inspect devices", ja: "デバイスの検証" },
    aliases: ["devtools", "remote debugging", "リモートデバッグ"],
  },
  {
    id: "netInternals",
    url: "chrome://net-internals",
    name: { en: "Net internals", ja: "ネットワークの内部情報" },
    aliases: ["dns", "clear dns cache"],
  },
  {
    id: "gpu",
    url: "chrome://gpu",
    name: { en: "GPU", ja: "GPU" },
    aliases: ["graphics", "webgl"],
  },
  {
    id: "components",
    url: "chrome://components",
    name: { en: "Components", ja: "コンポーネント" },
    aliases: [],
  },
  {
    id: "policy",
    url: "chrome://policy",
    name: { en: "Policies", ja: "ポリシー" },
    aliases: ["policy"],
  },
  {
    id: "chromeUrls",
    url: "chrome://chrome-urls",
    name: { en: "All Chrome pages", ja: "Chrome のページの一覧" },
    aliases: ["chrome urls", "about"],
  },
];
