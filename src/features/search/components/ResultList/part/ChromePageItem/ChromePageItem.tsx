import Cog6ToothIcon from "@heroicons/react/16/solid/Cog6ToothIcon";
import PlusIcon from "@heroicons/react/24/outline/PlusIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { ChromePage } from "@/services/chromePage/types";
import type { Highlights } from "@/services/result/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import HighlightedText from "@/shared/components/HighlightedText/HighlightedText";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";

type ChromePageData = Pick<ChromePage["data"], "title" | "url">;

export type ChromePageItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: ChromePageData;
    /** 検索語と一致した範囲（太字にする） */
    highlights?: Highlights;
  };
};

/** Chrome の組み込みページ(chrome://…)を開く行 */
const ChromePageItem: React.FC<ChromePageItemProps> = ({
  optionId,
  item,
  selected,
  onClick,
  onMiddleClick,
}) => {
  const { t } = useTranslation();
  const LeftIcon = useMemo(
    () => (
      <SquareIcon>
        <Cog6ToothIcon
          className={clsx(
            defaultClassName.icon.size,
            defaultClassName.icon.text,
          )}
        />
      </SquareIcon>
    ),
    [],
  );

  const RightIcon = useMemo(
    () => (
      <div className="flex items-center gap-1.5">
        <span className={defaultClassName.actionLabel}>
          {t("actions.openTab")}
        </span>
        <SquareIcon className={clsx(selected && defaultClassName.icon.bg)}>
          <PlusIcon
            className={clsx(
              defaultClassName.icon.size,
              selected && defaultClassName.icon.selected,
            )}
          />
        </SquareIcon>
      </div>
    ),
    [selected, t],
  );

  return (
    <ButtonItem
      onClick={onClick}
      onMiddleClick={onMiddleClick}
      selected={selected}
      optionId={optionId}
      LeftContent={LeftIcon}
      RightContent={RightIcon}
      className={clsx(
        defaultClassName.bg,
        defaultClassName.border,
        defaultClassName.hover,
      )}
    >
      <div className="min-w-0 w-full">
        <div className="text-sm truncate whitespace-nowrap">
          <HighlightedText
            text={item.data.title}
            ranges={item.highlights?.title}
          />
        </div>
        <div
          className={clsx(
            "text-xs truncate whitespace-nowrap opacity-60",
            defaultClassName.selectedSecondary,
          )}
        >
          <HighlightedText
            text={item.data.url}
            ranges={item.highlights?.subtitle}
          />
        </div>
      </div>
    </ButtonItem>
  );
};

export default ChromePageItem;
