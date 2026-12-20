import ChevronLeftIcon from "@heroicons/react/16/solid/ChevronLeftIcon";
import PencilIcon from "@heroicons/react/16/solid/PencilIcon";
import TrashIcon from "@heroicons/react/16/solid/TrashIcon";
import clsx from "clsx";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import {
  applyDraft,
  removeAt,
  type SearchKeywordDraft,
  type SearchKeywordError,
  validateDraft,
} from "@/features/settings/hooks/useSearchKeywords/helper";
import type { SearchKeywordValue } from "@/services/storage/types";
import { useTranslation } from "@/shared/hooks/useTranslation";

export interface SearchKeywordsPanelProps {
  /** 今の一覧。読み込む前は null */
  keywords: SearchKeywordValue[] | null;
  /** 一覧を保存する。成功したら true */
  onSave: (next: SearchKeywordValue[]) => Promise<boolean>;
  /** 設定の一覧に戻る */
  onBack: () => void;
}

const EMPTY_DRAFT: SearchKeywordDraft = { keyword: "", name: "", url: "" };

const inputClassName =
  "min-w-0 px-2 py-1 text-sm rounded border border-gray-300 bg-white text-gray-800 placeholder-gray-400 focus:outline-none focus:border-gray-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200 dark:placeholder-gray-500";

const iconButtonClassName =
  "flex-none p-1 rounded text-gray-500 hover:cursor-pointer hover:bg-gray-300 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200";

/**
 * キーワード検索（#333）の一覧を編集する画面。設定のポップオーバーの中で、
 * 設定の一覧と入れ替えて出す（ポップオーバーの高さを増やさないため、一覧は中でスクロールする）
 */
const SearchKeywordsPanel: React.FC<SearchKeywordsPanelProps> = ({
  keywords,
  onSave,
  onBack,
}) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SearchKeywordDraft>(EMPTY_DRAFT);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [error, setError] = useState<SearchKeywordError | "saveFailed" | null>(
    null,
  );
  const keywordInputRef = useRef<HTMLInputElement>(null);

  // 開いたらすぐ打てるように、キーワードの入力欄にフォーカスする
  useEffect(() => {
    keywordInputRef.current?.focus();
  }, []);

  const list = keywords ?? [];

  const resetForm = () => {
    setDraft(EMPTY_DRAFT);
    setEditingIndex(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = validateDraft(draft, list, editingIndex);
    if (invalid) {
      setError(invalid);
      return;
    }
    const saved = await onSave(applyDraft(list, draft, editingIndex));
    if (!saved) {
      setError("saveFailed");
      return;
    }
    resetForm();
    keywordInputRef.current?.focus();
  };

  const handleEdit = (index: number) => {
    const target = list[index];
    if (!target) return;
    setDraft({ ...target });
    setEditingIndex(index);
    setError(null);
    keywordInputRef.current?.focus();
  };

  const handleDelete = async (index: number) => {
    const saved = await onSave(removeAt(list, index));
    if (!saved) {
      setError("saveFailed");
      return;
    }
    // 書き換えている行を消したときは入力を空に戻す。前の行を消したら位置をずらす
    if (editingIndex === index) resetForm();
    else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
    // 押した削除ボタンは消えるので、フォーカスがページの外へ落ちないよう入力欄へ移す
    keywordInputRef.current?.focus();
  };

  const update =
    (field: keyof SearchKeywordDraft) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setDraft((prev) => ({ ...prev, [field]: e.target.value }));
      setError(null);
    };

  return (
    <div className="w-80 text-gray-800 dark:text-gray-300">
      <div className="flex items-center px-1 py-1 space-x-1">
        <button
          type="button"
          className={iconButtonClassName}
          aria-label={t("keywords.back")}
          onClick={onBack}
        >
          <ChevronLeftIcon className="size-5" />
        </button>
        <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
          {t("settings.keywords")}
        </div>
      </div>
      <p className="px-3 pb-1 text-xs text-gray-500 dark:text-gray-400">
        {t("keywords.hint")}
      </p>
      <ul
        className="max-h-28 overflow-y-auto"
        aria-label={t("settings.keywords")}
      >
        {keywords !== null && list.length === 0 && (
          <li className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
            {t("keywords.empty")}
          </li>
        )}
        {list.map((item, index) => (
          <li
            key={item.keyword}
            title={item.url}
            className={clsx(
              "flex items-center px-3 py-1 space-x-2 text-sm",
              editingIndex === index && "bg-gray-200 dark:bg-gray-700",
            )}
          >
            <code className="flex-none w-12 truncate font-mono text-xs">
              {item.keyword}
            </code>
            <span className="flex-1 min-w-0 truncate">{item.name}</span>
            <button
              type="button"
              className={iconButtonClassName}
              aria-label={t("keywords.edit", [item.keyword])}
              onClick={() => handleEdit(index)}
            >
              <PencilIcon className="size-4" />
            </button>
            <button
              type="button"
              className={iconButtonClassName}
              aria-label={t("keywords.delete", [item.keyword])}
              onClick={() => void handleDelete(index)}
            >
              <TrashIcon className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="px-3 pt-2 pb-2 space-y-1 border-t border-gray-200 dark:border-gray-600"
        onSubmit={(e) => void handleSubmit(e)}
      >
        <div className="flex space-x-1">
          <input
            ref={keywordInputRef}
            className={clsx(inputClassName, "flex-none w-16 font-mono")}
            value={draft.keyword}
            onChange={update("keyword")}
            placeholder={t("keywords.keywordPlaceholder")}
            aria-label={t("keywords.keyword")}
            spellCheck={false}
            autoComplete="off"
          />
          <input
            className={clsx(inputClassName, "flex-1")}
            value={draft.name}
            onChange={update("name")}
            placeholder={t("keywords.namePlaceholder")}
            aria-label={t("keywords.name")}
            autoComplete="off"
          />
        </div>
        <input
          className={clsx(inputClassName, "w-full font-mono text-xs")}
          value={draft.url}
          onChange={update("url")}
          placeholder={t("keywords.urlPlaceholder")}
          aria-label={t("keywords.url")}
          spellCheck={false}
          autoComplete="off"
        />
        <div className="flex items-center space-x-2">
          <p
            className="flex-1 min-w-0 text-xs text-red-500"
            role="alert"
            aria-live="polite"
          >
            {error ? t(`keywords.errors.${error}`) : ""}
          </p>
          {editingIndex !== null && (
            <button
              type="button"
              className="px-2 py-1 text-xs rounded hover:cursor-pointer hover:bg-gray-300 dark:hover:bg-gray-700"
              onClick={resetForm}
            >
              {t("keywords.cancel")}
            </button>
          )}
          <button
            type="submit"
            className="px-2 py-1 text-xs font-semibold rounded bg-gray-700 text-white hover:cursor-pointer hover:bg-gray-600 dark:bg-gray-300 dark:text-gray-900 dark:hover:bg-gray-400"
          >
            {editingIndex === null ? t("keywords.add") : t("keywords.save")}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SearchKeywordsPanel;
