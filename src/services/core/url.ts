/**
 * URL - 同じページかどうかを比べるための URL の正規化
 */

/**
 * 同じページを指す URL を同じ文字列にする。
 *
 * - フラグメント（`#...`）を外す
 * - パスの末尾のスラッシュを外す（`https://a.com/x/` と `https://a.com/x` を同じにする）
 * - ホスト名の大文字・小文字やポートの既定値は URL の解析でそろう
 * - クエリは残す（`?id=1` と `?id=2` は別のページ）
 *
 * 解析できない URL はそのまま返す。
 * @param url - 正規化する URL
 * @returns 正規化した URL
 */
export const normalizeUrl = (url: string): string => {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  // data: や javascript: などは origin が "null" になるので、フラグメントだけ外す
  if (parsed.origin === "null") {
    parsed.hash = "";
    return parsed.href;
  }
  const path = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${path}${parsed.search}`;
};
