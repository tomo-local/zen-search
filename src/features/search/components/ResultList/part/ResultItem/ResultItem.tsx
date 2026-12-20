import type { Kind, Result } from "@/services/result";
import BookmarkItem from "../BookmarkItem/BookmarkItem";
import CalculationItem from "../CalculationItem/CalculationItem";
import ChromePageItem from "../ChromePageItem/ChromePageItem";
import CommandItem from "../CommandItem/CommandItem";
import CopyItem from "../CopyItem/CopyItem";
import HistoryItem from "../HistoryItem/HistoryItem";
import OpenUrlItem from "../OpenUrlItem/OpenUrlItem";
import SessionItem from "../SessionItem/SessionItem";
import SuggestionItem from "../SuggestionItem/SuggestionItem";
import TabItem from "../TabItem/TabItem";
import WindowItem from "../WindowItem/WindowItem";

export type ResultItemProps<T extends Kind> = {
  item: Result<T>;
  index: number;
  onClick: (event: React.MouseEvent) => void;
  /** 中クリック */
  onMiddleClick?: (event: React.MouseEvent) => void;
  selected: boolean;
  /** 複数選択で選んだタブの行か（タブ以外の行では使わない） */
  marked?: boolean;
  /** タブ行を閉じる。タブ以外の行では使わない */
  onCloseTab?: () => void;
  /** listbox の option としての DOM id */
  optionId?: string;
  /** タブ行の「Shift+Delete で閉じる」の説明を持つ要素の id */
  closeTabHintId?: string;
};

const ItemMap: Record<
  Kind,
  React.FC<{
    item: Result<Kind>;
    index: number;
    onClick: (event: React.MouseEvent) => void;
    onMiddleClick?: (event: React.MouseEvent) => void;
    selected: boolean;
    marked?: boolean;
    onCloseTab?: () => void;
    optionId?: string;
    closeTabHintId?: string;
  }>
> = {
  Tab: (props) => <TabItem {...(props as ResultItemProps<"Tab">)} />,
  Bookmark: (props) => (
    <BookmarkItem {...(props as ResultItemProps<"Bookmark">)} />
  ),
  History: (props) => (
    <HistoryItem {...(props as ResultItemProps<"History">)} />
  ),
  Session: (props) => (
    <SessionItem {...(props as ResultItemProps<"Session">)} />
  ),
  Suggestion: (props) => (
    <SuggestionItem {...(props as ResultItemProps<"Suggestion">)} />
  ),
  Window: (props) => <WindowItem {...(props as ResultItemProps<"Window">)} />,
  ChromePage: (props) => (
    <ChromePageItem {...(props as ResultItemProps<"ChromePage">)} />
  ),
  "Action.Calculation": (props) => (
    <CalculationItem {...(props as ResultItemProps<"Action.Calculation">)} />
  ),
  "Action.OpenUrl": (props) => (
    <OpenUrlItem {...(props as ResultItemProps<"Action.OpenUrl">)} />
  ),
  "Action.Command": (props) => (
    <CommandItem {...(props as ResultItemProps<"Action.Command">)} />
  ),
  "Action.Copy": (props) => (
    <CopyItem {...(props as ResultItemProps<"Action.Copy">)} />
  ),
};

const ResultItem: React.FC<ResultItemProps<Kind>> = (props) => {
  const Component = ItemMap[props.item.type];
  return (
    <Component
      item={props.item}
      index={props.index}
      onClick={props.onClick}
      onMiddleClick={props.onMiddleClick}
      selected={props.selected}
      marked={props.marked}
      onCloseTab={props.onCloseTab}
      optionId={props.optionId}
      closeTabHintId={props.closeTabHintId}
    />
  );
};

export default ResultItem;
