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

export const defaultClassName = {
  base: "flex items-center justify-between w-full px-4 py-2 text-left rounded-lg",
  bg: "dark:bg-gray-800 bg-gray-50",
  border: "border-sky-500",
  selected: "dark:bg-sky-600 bg-sky-400 dark:text-gray-300 text-gray-100",
  hover:
    "hover:dark:bg-sky-700 hover:bg-sky-300 hover:opacity-80 hover:cursor-pointer",
  icon: {
    bg: "dark:bg-sky-200 bg-sky-50",
    text: "dark:text-gray-300",
    selected: "dark:text-sky-500 text-sky-400",
    size: "size-5",
  },
  text: "dark:text-gray-300 text-xs font-medium",
  actionLabel: "text-xs opacity-50 whitespace-nowrap",
  /** タイトルの右に薄く添える補足（ドメインなど） */
  subLabel: "flex-none max-w-[40%] truncate text-xs opacity-50",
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
        className={clsx(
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
