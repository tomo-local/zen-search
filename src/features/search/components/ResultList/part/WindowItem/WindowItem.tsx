import ArrowLongRightIcon from "@heroicons/react/16/solid/ArrowLongRightIcon";
import WindowIcon from "@heroicons/react/16/solid/WindowIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { Highlights } from "@/services/result/types";
import type { Window } from "@/services/window/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import HighlightedText from "@/shared/components/HighlightedText/HighlightedText";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";

type WindowData = Pick<Window["data"], "number" | "current" | "favIconUrl">;

export type WindowItemProps = Pick<
  ButtonItemProps,
  "onClick" | "selected" | "optionId"
> & {
  item: {
    /** ウィンドウの名前（「GitHub ほか12タブ」） */
    title: string;
    data: WindowData;
    /** 検索語と一致した範囲（太字にする） */
    highlights?: Highlights;
  };
};

const WindowItem: React.FC<WindowItemProps> = ({
  optionId,
  onClick,
  selected,
  item,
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
        <span className={defaultClassName.actionLabel}>
          {item.data.current ? t("windows.current") : t("windows.switchTo")}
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
    [item.data.current, selected, t],
  );

  return (
    <ButtonItem
      className={clsx(
        defaultClassName.bg,
        defaultClassName.border,
        defaultClassName.hover,
      )}
      onClick={onClick}
      selected={selected}
      optionId={optionId}
      LeftContent={LeftIcon}
      RightContent={RightContent}
    >
      <div className="min-w-0 w-full">
        <div className="text-sm truncate whitespace-nowrap">
          <span
            className={clsx(
              "mr-1.5 text-xs opacity-70",
              defaultClassName.selectedSecondary,
            )}
          >
            {t("windows.number", [String(item.data.number)])}
          </span>
          <HighlightedText text={item.title} ranges={item.highlights?.title} />
        </div>
      </div>
    </ButtonItem>
  );
};

export default WindowItem;
