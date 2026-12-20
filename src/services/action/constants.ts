/**
 * Action Service Constants
 */

/**
 * スキームなしの入力を URL とみなす TLD。
 *
 * 全部の TLD ではなく、よく使うものだけにする。ファイル名の拡張子と重なるもの
 * （md・py・sh・rs・pl・so・cc・zip・mov など）は、検索語を URL と取り違えやすいので入れない。
 */
export const KNOWN_TLDS: ReadonlySet<string> = new Set([
  // 一般
  "com",
  "net",
  "org",
  "edu",
  "gov",
  "mil",
  "int",
  "info",
  "biz",
  "io",
  "dev",
  "app",
  "ai",
  "co",
  "me",
  "tv",
  "xyz",
  "site",
  "online",
  "tech",
  "cloud",
  "page",
  "blog",
  "news",
  "shop",
  "store",
  "gg",
  "fm",
  "ly",
  "to",
  // 国・地域
  "jp",
  "us",
  "uk",
  "de",
  "fr",
  "it",
  "es",
  "nl",
  "be",
  "ch",
  "at",
  "se",
  "no",
  "fi",
  "dk",
  "ie",
  "eu",
  "ru",
  "cn",
  "kr",
  "tw",
  "hk",
  "sg",
  "in",
  "au",
  "nz",
  "ca",
  "br",
  "mx",
]);
