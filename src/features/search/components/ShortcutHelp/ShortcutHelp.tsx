import XMarkIcon from "@heroicons/react/16/solid/XMarkIcon";
import clsx from "clsx";
import { Fragment } from "react";

export interface ShortcutHelpProps {
  className?: string;
  /** 見出し */
  title: string;
  /** 閉じるボタンの読み上げ名 */
  closeLabel: string;
  /** 翻訳済みのキー操作の一覧 */
  sections: {
    title: string;
    items: { keys: string[]; description: string }[];
  }[];
  onClose: () => void;
}

const ShortcutHelp: React.FC<ShortcutHelpProps> = ({
  className,
  title,
  closeLabel,
  sections,
  onClose,
}) => {
  return (
    <section
      aria-label={title}
      className={clsx(
        "overflow-y-auto rounded-md bg-gray-100 px-3 py-2 dark:bg-gray-900",
        className,
      )}
    >
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-sm font-bold">{title}</h2>
        <button
          type="button"
          aria-label={closeLabel}
          title={closeLabel}
          className="p-1 rounded-md hover:cursor-pointer hover:bg-gray-300 dark:hover:bg-gray-700"
          // 検索欄からフォーカスを移さない
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClose}
        >
          <XMarkIcon className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2">
        {sections.map((section) => (
          <div key={section.title}>
            <h3 className="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
              {section.title}
            </h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 mt-0.5 text-xs">
              {section.items.map((item) => (
                <Fragment key={`${item.keys.join("/")}-${item.description}`}>
                  <dt className="flex flex-wrap items-center gap-1 whitespace-nowrap">
                    {item.keys.map((key) => (
                      <kbd
                        key={key}
                        className="px-1 font-mono border border-gray-400 rounded dark:border-gray-600"
                      >
                        {key}
                      </kbd>
                    ))}
                  </dt>
                  <dd className="text-gray-700 dark:text-gray-300">
                    {item.description}
                  </dd>
                </Fragment>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ShortcutHelp;
