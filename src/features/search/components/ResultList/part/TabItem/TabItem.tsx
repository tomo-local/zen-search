import ArrowLongRightIcon from "@heroicons/react/16/solid/ArrowLongRightIcon";
import WindowIcon from "@heroicons/react/16/solid/WindowIcon";
import XMarkIcon from "@heroicons/react/16/solid/XMarkIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { Tab } from "@/services/tab/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";

/** タブを閉じるキー（isCloseTabKey と同じ）。aria-keyshortcuts の書式 */
const CLOSE_TAB_KEY_SHORTCUT = "Shift+Delete";

type TabData = Pick<
  Tab["data"],
  "id" | "title" | "url" | "favIconUrl" | "windowNumber"
>;

export type TabItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: TabData;
  };
  /** タブを閉じる。渡されたときだけ × ボタンを出す */
  onCloseTab?: () => void;
  /**
   * 「Shift+Delete でタブを閉じる」の説明を持つ要素の id。
   * × ボタンは支援技術から隠すので、閉じられる行（onCloseTab あり）ではこれで閉じ方を伝える
   */
  closeTabHintId?: string;
};

const TabItem: React.FC<TabItemProps> = ({
  optionId,
  item,
  onClick,
  onMiddleClick,
  selected,
  onCloseTab,
  closeTabHintId,
}) => {
  const { t } = useTranslation();
  const LeftIcon = useMemo(
    () => (
      <SquareIcon>
        {item.data.favIconUrl ? (
          <img
            src={item.data.favIconUrl}
            alt=""
            className={clsx(
              defaultClassName.icon.size,
              defaultClassName.icon.text,
            )}
          />
        ) : (
          <WindowIcon
            className={clsx(
              defaultClassName.icon.size,
              defaultClassName.icon.text,
            )}
          />
        )}
      </SquareIcon>
    ),
    [item.data.favIconUrl],
  );

  const RightContent = useMemo(
    () => (
      <div className="flex items-center gap-1.5">
        {/* ウィンドウが2つ以上あるときだけ、どのウィンドウのタブかを出す */}
        {item.data.windowNumber !== undefined && (
          <span className="shrink-0 whitespace-nowrap text-xs opacity-70">
            {t("windows.number", [String(item.data.windowNumber)])}
          </span>
        )}
        <span className={defaultClassName.actionLabel}>
          {t("actions.switchToTab")}
        </span>
        <SquareIcon className={clsx(selected && defaultClassName.icon.bg)}>
          <ArrowLongRightIcon
            className={clsx(
              defaultClassName.icon.size,
              selected && defaultClassName.icon.selected,
            )}
          />
        </SquareIcon>
      </div>
    ),
    [item.data.windowNumber, selected, t],
  );

  const CloseButton = useMemo(
    () =>
      onCloseTab ? (
        <button
          type="button"
          // 行は入力欄の aria-activedescendant で辿るので、× は Tab の順に入れない（Shift+Delete で閉じられる）
          tabIndex={-1}
          aria-label={t("actions.closeTab")}
          title={`${t("actions.closeTab")} (Shift+Delete)`}
          className={clsx(
            "flex items-center justify-center rounded-md size-7 hover:cursor-pointer",
            "hover:bg-gray-200 hover:text-gray-800 dark:hover:bg-gray-600 dark:hover:text-gray-100",
            // ホバー中か選択中の行だけ見せる（キーボードでは Shift+Delete で閉じる）
            selected
              ? "opacity-100 text-gray-100 dark:text-gray-300"
              : "opacity-0 group-hover:opacity-100 text-gray-500 dark:text-gray-300",
          )}
          // クリックで入力欄からフォーカスを奪わない（キー操作を続けられるように）
          onMouseDown={(e) => e.preventDefault()}
          onClick={onCloseTab}
        >
          <XMarkIcon className={defaultClassName.icon.size} />
        </button>
      ) : undefined,
    [onCloseTab, selected, t],
  );

  return (
    <ButtonItem
      className={clsx(
        defaultClassName.bg,
        defaultClassName.border,
        defaultClassName.hover,
      )}
      onClick={onClick}
      onMiddleClick={onMiddleClick}
      selected={selected}
      optionId={optionId}
      keyShortcuts={onCloseTab ? CLOSE_TAB_KEY_SHORTCUT : undefined}
      describedById={onCloseTab ? closeTabHintId : undefined}
      LeftContent={LeftIcon}
      RightContent={RightContent}
      Accessory={CloseButton}
    >
      <div className="min-w-0 w-full">
        <div className="text-sm truncate whitespace-nowrap">
          {item.data.title}
        </div>
      </div>
    </ButtonItem>
  );
};

export default TabItem;
