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

type CopyData = Pick<
  Action<"Action.Copy">["data"],
  "label" | "value" | "swatch"
>;

export type CopyItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: CopyData;
  };
};

/** 値をコピーする行（Action.Copy）。説明と値を並べる。色の変換の行は左に色の見本を出す */
const CopyItem: React.FC<CopyItemProps> = ({
  optionId,
  item,
  selected,
  onClick,
  onMiddleClick,
}) => {
  const { t } = useTranslation();
  const swatch = item.data.swatch;
  const LeftIcon = useMemo(
    () => (
      <SquareIcon>
        {swatch ? (
          <span
            data-testid="color-swatch"
            aria-hidden="true"
            className={clsx(
              defaultClassName.icon.size,
              "block rounded border border-gray-300 dark:border-gray-600",
            )}
            style={{ backgroundColor: swatch }}
          />
        ) : (
          <DocumentDuplicateIcon
            className={clsx(
              defaultClassName.icon.size,
              defaultClassName.icon.text,
            )}
          />
        )}
      </SquareIcon>
    ),
    [swatch],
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
        <div
          className={clsx(
            "text-xs whitespace-nowrap text-gray-500 dark:text-gray-400",
            // 選択中の行の上では行の文字の色を薄くして使う（#355）
            "group-data-selected/row:text-current",
            defaultClassName.selectedSecondary,
          )}
        >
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
