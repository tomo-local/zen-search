import ClockIcon from "@heroicons/react/16/solid/ClockIcon";
import PlusIcon from "@heroicons/react/16/solid/PlusIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { History } from "@/services/history";
import type { Highlights } from "@/services/result/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import HighlightedText from "@/shared/components/HighlightedText/HighlightedText";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { displayDomain } from "@/shared/utils/url";

type HistoryData = Pick<History["data"], "id" | "title" | "url" | "favIconUrl">;

export type HistoryItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: HistoryData;
    /** 検索語と一致した範囲（太字にする） */
    highlights?: Highlights;
  };
};

const HistoryItem: React.FC<HistoryItemProps> = ({
  optionId,
  onClick,
  onMiddleClick,
  selected,
  item,
}) => {
  const { t } = useTranslation();
  const domain = displayDomain(item.data.url);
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
          <ClockIcon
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
      className={clsx(
        defaultClassName.bg,
        defaultClassName.border,
        defaultClassName.hover,
      )}
      onClick={onClick}
      onMiddleClick={onMiddleClick}
      selected={selected}
      optionId={optionId}
      LeftContent={LeftIcon}
      RightContent={RightContent}
    >
      <div className="flex items-baseline gap-2 min-w-0 w-full">
        <div className="min-w-0 text-sm truncate whitespace-nowrap">
          <HighlightedText
            text={item.data.title || item.data.url || ""}
            ranges={item.highlights?.title}
          />
        </div>
        {item.data.title && domain && (
          <div className={defaultClassName.subLabel}>
            <HighlightedText text={domain} ranges={item.highlights?.subtitle} />
          </div>
        )}
      </div>
    </ButtonItem>
  );
};

export default HistoryItem;
