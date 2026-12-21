import ArrowLongRightIcon from "@heroicons/react/16/solid/ArrowLongRightIcon";
import CheckCircleIcon from "@heroicons/react/16/solid/CheckCircleIcon";
import MapPinIcon from "@heroicons/react/16/solid/MapPinIcon";
import SpeakerWaveIcon from "@heroicons/react/16/solid/SpeakerWaveIcon";
import SpeakerXMarkIcon from "@heroicons/react/16/solid/SpeakerXMarkIcon";
import WindowIcon from "@heroicons/react/16/solid/WindowIcon";
import XMarkIcon from "@heroicons/react/16/solid/XMarkIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { Highlights } from "@/services/result/types";
import type { Tab } from "@/services/tab/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import HighlightedText from "@/shared/components/HighlightedText/HighlightedText";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";

/** タブを閉じるキー（isCloseTabKey と同じ）。aria-keyshortcuts の書式 */
const CLOSE_TAB_KEY_SHORTCUT = "Shift+Delete";

type TabData = Pick<
  Tab["data"],
  "id" | "title" | "url" | "favIconUrl" | "windowNumber"
> &
  Partial<Pick<Tab["data"], "pinned" | "audible" | "mutedInfo">>;

export type TabItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: TabData;
    /** 検索語と一致した範囲（太字にする） */
    highlights?: Highlights;
  };
  /** Shift+↑/↓ で選んだタブの行か（印を付ける） */
  marked?: boolean;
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
  marked = false,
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

  const muted = item.data.mutedInfo?.muted === true;
  const audible = item.data.audible === true;
  // 固定・ミュート・音を出している状態の印（読み上げでは文字で伝える）
  const StateIcons = useMemo(() => {
    const icons: { key: string; label: string; Icon: typeof MapPinIcon }[] = [];
    if (item.data.pinned)
      icons.push({
        key: "pinned",
        label: t("tabState.pinned"),
        Icon: MapPinIcon,
      });
    if (muted)
      icons.push({
        key: "muted",
        label: t("tabState.muted"),
        Icon: SpeakerXMarkIcon,
      });
    else if (audible)
      icons.push({
        key: "audible",
        label: t("tabState.audible"),
        Icon: SpeakerWaveIcon,
      });
    if (icons.length === 0) return null;
    return (
      <span
        className={clsx(
          "flex flex-none items-center gap-1 opacity-70",
          defaultClassName.selectedSecondary,
        )}
      >
        {icons.map(({ key, label, Icon }) => (
          <span key={key} title={label} className="flex items-center">
            <Icon className="size-3.5" aria-hidden="true" />
            <span className="sr-only">{label}</span>
          </span>
        ))}
      </span>
    );
  }, [item.data.pinned, muted, audible, t]);

  const RightContent = useMemo(
    () => (
      <div className="flex items-center gap-1.5">
        {/* 固定・ミュート・音の印は、ウィンドウの番号の隣に並べる */}
        {StateIcons}
        {/* ウィンドウが2つ以上あるときだけ、どのウィンドウのタブかを出す */}
        {item.data.windowNumber !== undefined && (
          <span
            className={clsx(
              "shrink-0 whitespace-nowrap text-xs opacity-70",
              defaultClassName.selectedSecondary,
            )}
          >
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
    [item.data.windowNumber, StateIcons, selected, t],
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
              ? "opacity-100 text-gray-900 dark:text-gray-300"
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
        // 複数選択で選んだ行は枠で示す（カーソルの行の色とは別）
        marked && "ring-2 ring-inset ring-sky-500 dark:ring-sky-400",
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
      <div className="flex items-center min-w-0 w-full gap-1.5">
        {marked && (
          <span className="flex flex-none items-center">
            <CheckCircleIcon
              // 選択中の行の上では水色の印が背景に溶けるので、行の文字の色にする（#355）
              className="size-4 text-sky-500 dark:text-sky-400 group-data-selected/row:text-current"
              aria-hidden="true"
            />
            <span className="sr-only">{t("tabState.marked")}</span>
          </span>
        )}
        <div className="text-sm truncate whitespace-nowrap">
          <HighlightedText
            text={item.data.title ?? ""}
            ranges={item.highlights?.title}
          />
        </div>
      </div>
    </ButtonItem>
  );
};

export default TabItem;
