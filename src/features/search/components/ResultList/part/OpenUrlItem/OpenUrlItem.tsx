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

type OpenUrlData = Pick<Action<"Action.OpenUrl">["data"], "url">;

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
      <div className="min-w-0 w-full">
        <div className="text-sm truncate whitespace-nowrap">
          {item.data.url}
        </div>
      </div>
    </ButtonItem>
  );
};

export default OpenUrlItem;
