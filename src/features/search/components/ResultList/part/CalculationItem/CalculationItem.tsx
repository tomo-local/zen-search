import CalculatorIcon from "@heroicons/react/16/solid/CalculatorIcon";
import ClipboardDocumentIcon from "@heroicons/react/24/outline/ClipboardDocumentIcon";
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

type CalculationData = Pick<
  Action<"Action.Calculation">["data"],
  "expression" | "result" | "url"
>;

export type CalculationItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: CalculationData;
  };
};

const CalculationItem: React.FC<CalculationItemProps> = ({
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
        <CalculatorIcon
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
          {t("actions.copyResult")}
        </span>
        <SquareIcon className={clsx(selected && defaultClassName.icon.bg)}>
          <ClipboardDocumentIcon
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
      <div className="flex w-full min-w-0 items-center gap-2 overflow-hidden">
        <div className="min-w-0 flex-1 truncate text-sm">
          {item.data.expression}
        </div>
        <div className="text-sm whitespace-nowrap">=</div>
        <div className="text-base whitespace-nowrap">{item.data.result}</div>
      </div>
    </ButtonItem>
  );
};

export default CalculationItem;
