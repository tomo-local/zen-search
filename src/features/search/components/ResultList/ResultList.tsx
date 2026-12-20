import React from "react";
import type { Kind, Result } from "@/services/result";
import { isTabResult } from "@/services/result/types";
import ErrorItem from "../ErrorItem/ErrorItem";
import NotFoundItem from "../NotFoundItem/NotFoundItem";
import ItemComponent from "./part/ResultItem/ResultItem";

/**
 * 結果の行（option）の DOM id。Result.id は種類の接頭辞付きで一意だが、
 * 候補や計算式の空白などを含み得るため、空白の無い id に一対一で変換する。
 */
export const resultOptionId = (resultId: string): string =>
  `result-${encodeURIComponent(resultId)}`;

/** Props for the ResultList component. */
export interface ResultListProps {
  items: Result<Kind>[];
  /** listbox の DOM id。入力欄の aria-controls から指す */
  id?: string;
  /** listbox のラベル（スクリーンリーダー向け） */
  label?: string;
  selectedIndex?: number;
  /** Shift+↑/↓ で選んだタブの id（行に印を付ける） */
  markedTabIds?: ReadonlySet<number>;
  /** 行のクリック・中クリック。開き方は呼び出し元がイベントの修飾キーから決める */
  onClick?: (item: Result<Kind>, event: React.MouseEvent) => void;
  /** タブ行の × ボタンが押されたとき */
  onCloseTab?: (item: Result<"Tab">, index: number) => void;
  /**
   * タブ行の「Shift+Delete でタブを閉じる」の説明（翻訳済み、スクリーンリーダー向け）。
   * 見えない要素を1つだけ置き、閉じられるタブ行が aria-describedby で共有する
   */
  closeTabHint?: string;
  /** 検索に失敗したときのメッセージ（翻訳済み）。あれば結果の代わりにエラーの行を出す */
  errorMessage?: string;
  /** エラーの行を押したとき（再試行） */
  onRetry?: () => void;
  className?: string;
  listClassName?: string;
}

/** 検索結果のリストを描画するコンポーネント。`forwardRef` で `ul` 要素を公開する。 */
const ResultList = React.forwardRef<HTMLUListElement, ResultListProps>(
  (
    {
      items,
      id,
      label,
      onClick,
      onCloseTab,
      closeTabHint,
      selectedIndex,
      markedTabIds,
      errorMessage,
      onRetry,
      className,
      listClassName = "max-h-56",
    },
    ref,
  ) => {
    const hasItems = items.length > 0;
    // option を並べるときだけ listbox にする。エラーの行・Not found の行は option ではない
    // （エラーの行は role="alert" で読み上げる）
    const isListbox = !errorMessage && hasItems;
    // 閉じられるタブ行があるときだけ説明の要素を置く（id は listbox の id から作る）
    const closeTabHintId =
      isListbox &&
      id &&
      closeTabHint &&
      onCloseTab &&
      items.some((item) => isTabResult(item))
        ? `${id}-close-tab-hint`
        : undefined;

    return (
      <div className={`pt-3 pb-2 dark:bg-gray-800 ${className ?? ""}`}>
        <ul
          id={id}
          role={isListbox ? "listbox" : undefined}
          aria-label={isListbox ? label : undefined}
          className={`pr-3 space-y-1 overflow-x-hidden overflow-y-auto snap-y snap-mandatory ${listClassName}`}
          ref={ref}
        >
          {errorMessage ? (
            <ErrorItem message={errorMessage} onRetry={onRetry} />
          ) : hasItems ? (
            items.map((item, index) => (
              <ItemComponent
                key={item.id}
                item={item}
                index={index}
                optionId={resultOptionId(item.id)}
                closeTabHintId={closeTabHintId}
                onClick={(event) => onClick?.(item, event)}
                onMiddleClick={(event) => onClick?.(item, event)}
                selected={index === selectedIndex}
                marked={
                  isTabResult(item) && markedTabIds?.has(item.data.id) === true
                }
                onCloseTab={
                  onCloseTab && isTabResult(item)
                    ? () => onCloseTab(item, index)
                    : undefined
                }
              />
            ))
          ) : (
            <NotFoundItem selected={false} />
          )}
        </ul>
        {/* listbox の子は option だけにするため、説明の要素は ul の外に置く */}
        {closeTabHintId && (
          <span id={closeTabHintId} className="sr-only">
            {closeTabHint}
          </span>
        )}
      </div>
    );
  },
);

ResultList.displayName = "ResultList";

export default ResultList;
