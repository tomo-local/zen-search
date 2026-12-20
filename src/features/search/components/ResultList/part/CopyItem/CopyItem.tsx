import DocumentDuplicateIcon from "@heroicons/react/16/solid/DocumentDuplicateIcon";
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

type CopyData = Pick<Action<"Action.Copy">["data"], "label" | "value">;

export type CopyItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: CopyData;
  };
};

/** 値をコピーする行（Action.Copy）。説明と値を並べる */
const CopyItem: React.FC<CopyItemProps> = ({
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
        <DocumentDuplicateIcon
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
          {t("actions.copy")}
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
        <div className="text-xs whitespace-nowrap text-gray-500 dark:text-gray-400">
          {item.data.label}
        </div>
        <div className="min-w-0 flex-1 truncate text-sm font-mono">
          {item.data.value}
        </div>
      </div>
    </ButtonItem>
  );
};

export default CopyItem;
