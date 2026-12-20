import ExclamationTriangleIcon from "@heroicons/react/16/solid/ExclamationTriangleIcon";
import clsx from "clsx";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";

export type ErrorItemProps = Pick<ButtonItemProps, "selected"> & {
  /** 表示するエラーメッセージ（翻訳済み） */
  message: string;
  /** 押したら検索をやり直す */
  onRetry?: () => void;
};

/** 検索に失敗したときに一覧に出す行。押す（または入力欄で Enter）と再試行する */
const ErrorItem: React.FC<ErrorItemProps> = ({
  message,
  onRetry,
  selected = false,
}) => {
  const { t } = useTranslation();
  return (
    <ButtonItem
      className={clsx(
        defaultClassName.bg,
        defaultClassName.border,
        defaultClassName.hover,
      )}
      LeftContent={
        <SquareIcon>
          <ExclamationTriangleIcon
            className={clsx(
              defaultClassName.icon.size,
              defaultClassName.icon.text,
            )}
          />
        </SquareIcon>
      }
      RightContent={
        <span className={defaultClassName.actionLabel}>
          {t("ui.retryHint")}
        </span>
      }
      onClick={() => onRetry?.()}
      // onMiddleClick を渡すと、押しても入力欄からフォーカスを奪わない
      // （再試行で行が消えてもキー操作を続けられるように）
      onMiddleClick={() => onRetry?.()}
      selected={selected}
      disabled={!onRetry}
    >
      <div role="alert" className="w-full text-base">
        {message}
      </div>
    </ButtonItem>
  );
};

export default ErrorItem;
