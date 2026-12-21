import type React from "react";
import type { TextRange } from "@/services/result/types";

export interface HighlightedTextProps {
  /** 表示する文字 */
  text: string;
  /** 太字にする範囲（検索の側で求めたもの）。無ければそのまま出す */
  ranges?: readonly TextRange[];
}

/**
 * 太字にする部分の見た目。
 * ダークでは太さの差（700 と 500）だけだと目立たないので、文字も白にして一段明るくする（#355）
 */
export const highlightClassName = "font-bold dark:text-white";

/**
 * 文字を、検索語と一致した範囲だけ太字にして出す（#336）
 *
 * 範囲は span で囲むだけなので、読み上げの文字は変わらない。
 * 文字と合わない範囲（文字の外・逆向き・重なり）は使わない。
 */
const HighlightedText: React.FC<HighlightedTextProps> = ({ text, ranges }) => {
  if (!ranges || ranges.length === 0) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let pos = 0;
  for (const { start, end } of ranges) {
    if (start < pos || end <= start || end > text.length) continue;
    if (start > pos) parts.push(text.slice(pos, start));
    parts.push(
      <span key={start} className={highlightClassName}>
        {text.slice(start, end)}
      </span>,
    );
    pos = end;
  }
  if (pos < text.length) parts.push(text.slice(pos));
  return <>{parts}</>;
};

export default HighlightedText;
