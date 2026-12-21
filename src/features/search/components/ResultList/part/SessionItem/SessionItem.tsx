import ArrowUturnLeftIcon from "@heroicons/react/16/solid/ArrowUturnLeftIcon";
import WindowIcon from "@heroicons/react/16/solid/WindowIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { Highlights } from "@/services/result/types";
import type { Session } from "@/services/session/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import HighlightedText from "@/shared/components/HighlightedText/HighlightedText";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";

type SessionData = Pick<
  Session["data"],
  "sessionId" | "kind" | "title" | "favIconUrl" | "tabCount"
>;

export type SessionItemProps = Pick<
  ButtonItemProps,
  "onClick" | "selected" | "optionId"
> & {
  item: {
    data: SessionData;
    /** 検索語と一致した範囲（太字にする） */
    highlights?: Highlights;
  };
};

const SessionItem: React.FC<SessionItemProps> = ({
  optionId,
  onClick,
  selected,
  item,
}) => {
  const { t } = useTranslation();
  const isWindow = item.data.kind === "window";

  const LeftIcon = useMemo(
    () => (
      <SquareIcon>
        {item.data.favIconUrl && !isWindow ? (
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
    [item.data.favIconUrl, isWindow],
  );

  const RightContent = useMemo(
    () => (
      <div className="flex items-center gap-1.5">
        <span className={defaultClassName.actionLabel}>
          {isWindow ? t("actions.restoreWindow") : t("actions.restoreTab")}
        </span>
        <SquareIcon className={clsx(selected && defaultClassName.icon.bg)}>
          <ArrowUturnLeftIcon
            className={clsx(
              defaultClassName.icon.size,
              selected && defaultClassName.icon.selected,
            )}
          />
        </SquareIcon>
      </div>
    ),
    [isWindow, selected, t],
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
          {isWindow && (
            <span
              className={clsx(
                "mr-1.5 text-xs opacity-70",
                defaultClassName.selectedSecondary,
              )}
            >
              {t("session.windowTabs", item.data.tabCount)}
            </span>
          )}
          <HighlightedText
            text={item.data.title}
            ranges={item.highlights?.title}
          />
        </div>
      </div>
    </ButtonItem>
  );
};

export default SessionItem;
