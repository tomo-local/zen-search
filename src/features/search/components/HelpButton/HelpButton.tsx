import QuestionMarkCircleIcon from "@heroicons/react/16/solid/QuestionMarkCircleIcon";
import clsx from "clsx";
import { defaultClassName } from "@/shared/components/ButtonItem/ButtonItem";

export interface HelpButtonProps {
  className?: string;
  /** ボタンの読み上げ名 */
  label: string;
  /** ヘルプを表示中か */
  pressed: boolean;
  onClick: () => void;
}

const HelpButton: React.FC<HelpButtonProps> = ({
  className,
  label,
  pressed,
  onClick,
}) => {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={clsx(
        "flex items-center hover:cursor-pointer hover:bg-gray-400 dark:hover:bg-gray-700 p-1 rounded-md focus:outline-none",
        defaultClassName.bg,
        className,
      )}
      // 検索欄からフォーカスを移さない（閉じたあともすぐ打てるように）
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <QuestionMarkCircleIcon className="size-5" />
    </button>
  );
};

export default HelpButton;
