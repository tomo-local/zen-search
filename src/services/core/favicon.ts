/**
 * Favicon - Chrome の `_favicon` API でサイトのアイコンの URL を作る。
 * アイコンはブラウザのキャッシュから読むので、外部へは何も送らない。
 * キャッシュに無いページは Chrome の既定のアイコン（地球儀）になる。
 */

const FAVICON_SIZE = 32;

/**
 * ページの URL からアイコンの URL を作る。
 * http(s) 以外（chrome://・javascript: など）や壊れた URL は undefined を返し、
 * 呼び出し側の既定のアイコンに任せる。
 */
export const getFaviconUrl = (pageUrl: string): string | undefined => {
  let protocol: string;
  try {
    protocol = new URL(pageUrl).protocol;
  } catch {
    return undefined;
  }
  if (protocol !== "http:" && protocol !== "https:") return undefined;

  const base = chrome.runtime.getURL("/_favicon/");
  return `${base}?pageUrl=${encodeURIComponent(pageUrl)}&size=${FAVICON_SIZE}`;
};
