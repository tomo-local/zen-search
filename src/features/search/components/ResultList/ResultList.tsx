import React from "react";
import type { Kind, Result } from "@/services/result";
import { isTabResult } from "@/services/result/types";
import ErrorItem from "../ErrorItem/ErrorItem";
import NotFoundItem from "../NotFoundItem/NotFoundItem";
import ItemComponent from "./part/ResultItem/ResultItem";

/** Props for the ResultList component. */
export interface ResultListProps {
  items: Result<Kind>[];
  selectedIndex?: number;
  /** 行のクリック・中クリック。開き方は呼び出し元がイベントの修飾キーから決める */
  onClick?: (item: Result<Kind>, event: React.MouseEvent) => void;
  /** タブ行の × ボタンが押されたとき */
  onCloseTab?: (item: Result<"Tab">, index: number) => void;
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
      onClick,
      onCloseTab,
      selectedIndex,
      errorMessage,
      onRetry,
      className,
      listClassName = "max-h-56",
    },
    ref,
  ) => {
    const hasItems = items.length > 0;

    return (
      <div className={`pt-3 pb-2 dark:bg-gray-800 ${className ?? ""}`}>
        <ul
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
                onClick={(event) => onClick?.(item, event)}
                onMiddleClick={(event) => onClick?.(item, event)}
                selected={index === selectedIndex}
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
      </div>
    );
  },
);

ResultList.displayName = "ResultList";

export default ResultList;
