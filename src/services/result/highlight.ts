/**
 * Result Service Highlight - 検索語と一致した範囲を求める（#336）
 *
 * 行の部品は受け取った範囲を太字にするだけなので、ここで行に表示する文字と同じ文字から範囲を求める。
 * 一致は検索語の語ごとに、大文字小文字を区別せずに探す（Fuse のあいまいな一致は太字にしない）。
 */

import { displayDomain } from "@/shared/utils/url";
import type { Highlights, Kind, Result, TextRange } from "./types";

/** 太字にする種類。コマンド・コピー・計算・URL を開く行・サジェストには付けない */
export const HIGHLIGHT_KINDS: readonly Kind[] = [
  "Tab",
  "Bookmark",
  "History",
  "Session",
  "Window",
  "ChromePage",
];

/**
 * 検索語を語に分ける（全角の空白でも分ける）
 * @param query - 検索語（site: のときは残りの語）
 * @returns 空でない語
 */
export const highlightWords = (query: string): string[] =>
  query.split(/[\s　]+/).filter((w) => w.length > 0);

/**
 * 文字の中で語と一致した範囲を、重なり・隣り合いをまとめて前から並べる
 * @param text - 表示する文字
 * @param words - 検索語の語
 * @returns 一致した範囲（無ければ空）
 */
export const findMatchRanges = (
  text: string,
  words: readonly string[],
): TextRange[] => {
  if (!text || words.length === 0) return [];
  const lower = text.toLowerCase();
  // 小文字にすると長さが変わる文字（İ など）があると位置がずれるので、そのときは太字にしない
  if (lower.length !== text.length) return [];
  const ranges: TextRange[] = [];
  for (const word of words) {
    const w = word.toLowerCase();
    if (w.length !== word.length) continue;
    let from = lower.indexOf(w);
    while (from !== -1) {
      ranges.push({ start: from, end: from + w.length });
      from = lower.indexOf(w, from + w.length);
    }
  }
  ranges.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TextRange[] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  return merged;
};

/** 行の部品が題名として出す文字（部品と合わせる） */
export const displayTitleOf = (result: Result<Kind>): string => {
  switch (result.type) {
    case "Bookmark":
    case "History": {
      const data = result.data as { title?: string; url?: string };
      return data.title || data.url || "";
    }
    case "Window":
      return result.title;
    default:
      return (result.data as { title?: string }).title ?? "";
  }
};

/** 行の部品が題名の横・下に出す文字（無ければ空） */
export const displaySubtitleOf = (result: Result<Kind>): string => {
  switch (result.type) {
    case "Bookmark":
    case "History": {
      const data = result.data as { title?: string; url?: string };
      // 題名が無い行は URL を題名にするので、ドメインは出ない
      return data.title ? displayDomain(data.url) : "";
    }
    case "ChromePage":
      return (result.data as { url?: string }).url ?? "";
    default:
      return "";
  }
};

/**
 * 太字にする種類の行に、一致した範囲を付ける（一致が無い行はそのまま）
 * @param results - 結果
 * @param query - 検索語（site: のときは残りの語、キーワード検索のときはキーワードの後ろ）
 * @returns 範囲を付けた結果
 */
export const withHighlights = (
  results: Result<Kind>[],
  query: string,
): Result<Kind>[] => {
  const words = highlightWords(query);
  if (words.length === 0) return results;
  return results.map((result) => {
    if (!HIGHLIGHT_KINDS.includes(result.type)) return result;
    const title = findMatchRanges(displayTitleOf(result), words);
    const subtitle = findMatchRanges(displaySubtitleOf(result), words);
    if (title.length === 0 && subtitle.length === 0) return result;
    const highlights: Highlights = {};
    if (title.length > 0) highlights.title = title;
    if (subtitle.length > 0) highlights.subtitle = subtitle;
    return { ...result, highlights };
  });
};
