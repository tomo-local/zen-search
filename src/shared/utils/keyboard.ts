/**
 * キーボードイベント関連のユーティリティ
 */

/**
 * IME で変換中のキー入力か判定する
 *
 * 変換中のキー入力は IME のもの(Escape は変換の取り消し、Tab・Enter は候補の操作)なので、
 * アプリ側では処理も preventDefault もしない。
 * isComposing が false でも keyCode 229 なら変換中として扱う
 * (一部の環境では compositionend のあとに変換を確定したキーの keydown が届く)。
 * @param event - キーボードイベント(React の場合は e.nativeEvent を渡す)
 * @returns 変換中なら true
 */
export function isImeComposing(
  event: Pick<KeyboardEvent, "isComposing" | "keyCode">,
): boolean {
  return event.isComposing || event.keyCode === 229;
}
