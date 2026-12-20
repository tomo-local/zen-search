import type React from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { isImeComposing } from "@/shared/utils/keyboard";

export interface SearchInputProps {
  className?: string;
  value: string;
  leftContent?: React.ReactNode;
  rightContent?: React.ReactNode;

  /** 結果の listbox の DOM id（aria-controls） */
  listboxId?: string;
  /** 結果の listbox が表示する行を持っているか（aria-expanded） */
  expanded?: boolean;
  /** 選択中の行の DOM id（aria-activedescendant） */
  activeDescendantId?: string;

  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onFocus?: (event: React.FocusEvent<HTMLInputElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
  onCompositionStart: (e: React.CompositionEvent<HTMLInputElement>) => void;
  onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;

  // MEMO: カスタムイベントを追加
  onArrowUpDownKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onEscapeKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onTabKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onEnterKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onBackspaceKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onDeleteKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

export const commonClassName = {
  bg: "bg-gray-50 dark:bg-gray-800",
  text: "text-gray-700 dark:text-gray-200",
  border: "border-2 border-solid border-sky-500",
  icon: {
    text: "text-gray-700 dark:text-gray-200",
    size: "size-6",
  },
  badge: {
    text: "bg-sky-500",
    bg: "bg-gray-500",
  },
  right: {
    text: "font-bold text-gray-700 dark:text-gray-400",
  },
};

export default function SearchInput({
  className,
  value,
  leftContent,
  rightContent,
  listboxId,
  expanded = false,
  activeDescendantId,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  onCompositionStart,
  onCompositionEnd,
  onArrowUpDownKeyDown,
  onEscapeKeyDown,
  onTabKeyDown,
  onEnterKeyDown,
  onBackspaceKeyDown,
  onDeleteKeyDown,
}: SearchInputProps) {
  const { t } = useTranslation();

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    // IME の変換中は Escape(変換の取り消し)・Tab を IME に任せる。preventDefault もしない
    if (
      (e.key === "Escape" || e.key === "Tab") &&
      isImeComposing(e.nativeEvent)
    ) {
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      onEscapeKeyDown?.(e);
      return;
    }

    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      onArrowUpDownKeyDown?.(e);
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      onTabKeyDown?.(e);
      return;
    }

    if (e.key === "Enter") {
      onEnterKeyDown?.(e);
      return;
    }

    if (e.key === "Backspace") {
      onBackspaceKeyDown?.(e);
      return;
    }

    if (e.key === "Delete") {
      onDeleteKeyDown?.(e);
      // 処理されなかったときは通常のキー操作に回す
      if (e.defaultPrevented) return;
    }

    onKeyDown?.(e);
  }

  return (
    <div className="flex items-center">
      {leftContent && (
        <div className="flex items-center min-w-8">{leftContent}</div>
      )}
      <input
        type="text"
        role="combobox"
        aria-label={t("ui.searchLabel")}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listboxId}
        aria-activedescendant={expanded ? activeDescendantId : undefined}
        value={value}
        placeholder={t("ui.searchPlaceholder")}
        className={`grow px-3 py-2 text-lg rounded-md focus:outline-none ${className}`}
        autoFocus
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={onChange}
        onCompositionStart={onCompositionStart}
        onCompositionEnd={onCompositionEnd}
        onKeyDown={handleKeyDown}
      />
      {rightContent && (
        <div className="flex items-center min-w-8">{rightContent}</div>
      )}
    </div>
  );
}
