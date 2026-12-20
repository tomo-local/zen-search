import BookmarkIcon from "@heroicons/react/16/solid/BookmarkIcon";
import PlusIcon from "@heroicons/react/24/outline/PlusIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { Bookmark } from "@/services/bookmark/types";
import type { Highlights } from "@/services/result/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import HighlightedText from "@/shared/components/HighlightedText/HighlightedText";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { displayDomain } from "@/shared/utils/url";

type BookmarkData = Pick<
  Bookmark["data"],
  "id" | "title" | "url" | "favIconUrl"
>;

export type BookmarkItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: BookmarkData;
    /** 検索語と一致した範囲（太字にする） */
    highlights?: Highlights;
  };
};

const BookmarkItem: React.FC<BookmarkItemProps> = ({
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
          <BookmarkIcon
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
      onClick={onClick}
      onMiddleClick={onMiddleClick}
      selected={selected}
      optionId={optionId}
      LeftContent={LeftIcon}
      RightContent={RightContent}
      className={clsx(
        defaultClassName.bg,
        defaultClassName.border,
        defaultClassName.hover,
      )}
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

export default BookmarkItem;
