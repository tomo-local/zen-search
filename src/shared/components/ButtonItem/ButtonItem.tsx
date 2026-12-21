import clsx from "clsx";

export interface ButtonItemProps {
  className?: string | undefined;
  disabled?: boolean;
  onClick?: (event: React.MouseEvent) => void;
  /**
   * 中クリック。渡したときだけ受け付ける（`click` は中クリックで発火しないため別に受ける）。
   * 渡したときは、押してもボタンにフォーカスを移さない（中ボタンの自動スクロールも止まる）。
   */
  onMiddleClick?: (event: React.MouseEvent) => void;
  children: React.ReactNode;
  LeftContent?: React.ReactNode;
  RightContent?: React.ReactNode;
  /**
   * 行の右端に重ねて置く操作（× ボタンなど）。
   * `<button>` の中にボタンを入れられないため、行のボタンの外（兄弟）に描画する。
   * 親の `<li>` に `group` が付くので、`group-hover:` で表示を切り替えられる。
   */
  Accessory?: React.ReactNode;
  selected?: boolean;
  /**
   * 渡したときは listbox の行（option）として描画する。
   * 行のボタンに `role="option"`・この id・`aria-selected` を付け、`<li>` は `role="none"` にする。
   * Accessory は option の外の操作になるため、支援技術からは隠す（キー操作の代わりがある前提）。
   */
  optionId?: string;
  /** option の行に付けるキー操作（`aria-keyshortcuts`）。optionId があるときだけ使う */
  keyShortcuts?: string;
  /** option の行の説明を持つ要素の id（`aria-describedby`）。optionId があるときだけ使う */
  describedById?: string;
}

/**
 * 選択中の行の上で、薄くした補足の文字を濃くする（#355）。
 * 行のボタンに付く `group/row`・`data-selected` を見る。
 * ライトの選択中の行で 5.6:1（gray-900 の 80% を sky-400 の上に。50% のままだと 2.9:1）
 */
const selectedSecondary = "group-data-selected/row:opacity-80";

export const defaultClassName = {
  base: "flex items-center justify-between w-full px-4 py-2 text-left rounded-lg",
  bg: "dark:bg-gray-800 bg-gray-50",
  border: "border-sky-500",
  // ライトの水色（sky-400）の上は白い文字では 2.2:1 にしかならないので、濃い文字にする。
  // ダークは背景を sky-800 に濃くして gray-100 の文字にする（題名 6.8:1・補足 5.0:1）（#355）。
  // text の dark:text-gray-300 に勝つよう、data-selected を重ねて詳細度を上げる
  selected:
    "dark:bg-sky-800 bg-sky-400 dark:data-selected:text-gray-100 text-gray-900",
  hover:
    "hover:dark:bg-sky-700 hover:bg-sky-300 hover:opacity-80 hover:cursor-pointer",
  icon: {
    bg: "dark:bg-sky-200 bg-sky-50",
    text: "dark:text-gray-300",
    // 選択中の行の右端のアイコン。四角の背景に対して 3:1 以上にする（#355）
    selected: "dark:text-sky-700 text-sky-600",
    size: "size-5",
  },
  text: "dark:text-gray-300 text-xs font-medium",
  /** 薄くした補足の文字を、選択中の行の上では濃くする（#355） */
  selectedSecondary,
  actionLabel: `text-xs opacity-50 whitespace-nowrap ${selectedSecondary}`,
  /** タイトルの右に薄く添える補足（ドメインなど） */
  subLabel: `flex-none max-w-[40%] truncate text-xs opacity-50 ${selectedSecondary}`,
  accessory: {
    /** Accessory を重ねる位置 */
    position: "absolute right-2 top-1/2 -translate-y-1/2",
    /** Accessory と重ならないよう、行のボタンの右側を空ける */
    padding: "pr-11",
  },
};

const ButtonItem: React.FC<ButtonItemProps> = (props) => {
  const isOption = props.optionId !== undefined;
  return (
    <li
      role={isOption ? "none" : undefined}
      className={clsx(
        "list-none snap-start",
        props.Accessory && "relative group",
      )}
    >
      <button
        type="button"
        // フォーカスは入力欄に置いたまま aria-activedescendant で行を指すので、行は Tab で辿らせない
        {...(isOption && {
          role: "option",
          id: props.optionId,
          "aria-selected": Boolean(props.selected),
          tabIndex: -1,
          "aria-keyshortcuts": props.keyShortcuts,
          "aria-describedby": props.describedById,
        })}
        disabled={props.disabled}
        // 選択中の行の中の色を group-data-selected/row: で切り替えられるようにする
        data-selected={props.selected || undefined}
        className={clsx(
          "group/row",
          defaultClassName.base,
          defaultClassName.text,
          props.selected && defaultClassName.selected,
          props.Accessory && defaultClassName.accessory.padding,
          props.className,
        )}
        onClick={props.onClick}
        // クリックで入力欄からフォーカスを奪わない（裏で開いたあともキー操作を続けられるように）。
        // 中ボタンの自動スクロールもこれで止まる
        onMouseDown={
          props.onMiddleClick ? (e) => e.preventDefault() : undefined
        }
        onAuxClick={
          props.onMiddleClick
            ? (e) => {
                if (e.button !== 1) return;
                e.preventDefault();
                props.onMiddleClick?.(e);
              }
            : undefined
        }
      >
        {props.LeftContent && (
          <div className="flex-none">{props.LeftContent}</div>
        )}
        <div className="flex-1 min-w-0">{props.children}</div>
        {props.RightContent && (
          <div className="flex-none ml-3">{props.RightContent}</div>
        )}
      </button>
      {props.Accessory && (
        <div
          className={defaultClassName.accessory.position}
          aria-hidden={isOption || undefined}
        >
          {props.Accessory}
        </div>
      )}
    </li>
  );
};

export default ButtonItem;
