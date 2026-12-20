import ArrowTopRightOnSquareIcon from "@heroicons/react/16/solid/ArrowTopRightOnSquareIcon";
import GlobeAltIcon from "@heroicons/react/16/solid/GlobeAltIcon";
import clsx from "clsx";
import type React from "react";
import { useMemo } from "react";
import type { Action } from "@/services/action/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { displayDomain } from "@/shared/utils/url";

type OpenUrlData = Pick<Action<"Action.OpenUrl">["data"], "url" | "label">;

export type OpenUrlItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: OpenUrlData;
  };
};

const OpenUrlItem: React.FC<OpenUrlItemProps> = ({
  optionId,
  item,
  selected,
  onClick,
  onMiddleClick,
}) => {
  const { t } = useTranslation();
  const domain = displayDomain(item.data.url);
  const LeftIcon = useMemo(
    () => (
      <SquareIcon>
        <GlobeAltIcon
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
          {t("actions.openUrl")}
        </span>
        <SquareIcon className={clsx(selected && defaultClassName.icon.bg)}>
          <ArrowTopRightOnSquareIcon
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
      {/* キーワード検索の行（#333）は説明を出し、開く先のドメインを薄く添える */}
      <div className="flex items-baseline gap-2 min-w-0 w-full">
        <div className="min-w-0 text-sm truncate whitespace-nowrap">
          {item.data.label ?? item.data.url}
        </div>
        {item.data.label && domain && (
          <div className={defaultClassName.subLabel}>{domain}</div>
        )}
      </div>
    </ButtonItem>
  );
};

export default OpenUrlItem;
