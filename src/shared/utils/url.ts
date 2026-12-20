/**
 * 行に添えて表示するドメインを URL から取り出す。
 * 先頭の `www.` は省く。ホスト名の無い URL(`file://` など)や不正な URL は空文字を返す。
 */
export function displayDomain(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
