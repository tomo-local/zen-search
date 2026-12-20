/**
 * 選んだ結果の記録（よく選ぶ順の並べ替え）に関わる background 側の判断
 */

/**
 * 選んだ結果を記録してよいかを決める。シークレットの中で選んだときは記録しない
 *
 * ポップアップ・サイドパネルからの送信には sender.tab が無いので、
 * いま前面にあるウィンドウ（ポップアップ・サイドパネルの持ち主）がシークレットかも見る。
 */
export async function canRecordUsage(
  incognito: boolean | undefined,
  sender: chrome.runtime.MessageSender,
): Promise<boolean> {
  if (incognito === true || sender.tab?.incognito === true) return false;
  try {
    const window = await chrome.windows.getLastFocused();
    return window.incognito !== true;
  } catch {
    // 確かめられないときは記録しない（漏らすより落とす方を選ぶ）
    return false;
  }
}
