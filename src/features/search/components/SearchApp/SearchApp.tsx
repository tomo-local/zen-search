import "@/assets/global.css";
import MagnifyingGlassIcon from "@heroicons/react/16/solid/MagnifyingGlassIcon";
import clsx from "clsx";
import type React from "react";
import { useCallback, useId, useMemo } from "react";
import Badge from "@/features/search/components/Badge/Badge";
import ResultFooter from "@/features/search/components/ResultFooter/ResultFooter";
import ResultList, {
  resultOptionId,
} from "@/features/search/components/ResultList/ResultList";
import SearchInput, {
  commonClassName as searchInputClassName,
} from "@/features/search/components/SearchInput/SearchInput";
import SquareBadge from "@/features/search/components/SquareBadge/SquareBadge";
import useControlTab from "@/features/search/hooks/useControlTab";
import useSearch from "@/features/search/hooks/useSearch";
import useSearchKeyboard from "@/features/search/hooks/useSearchKeyboard";
import { isListNavigationKey } from "@/features/search/hooks/useSearchKeyboard/helper";
import useSearchResults from "@/features/search/hooks/useSearchResults";
import useSearchShortcut from "@/features/search/hooks/useSearchShortcut";
import useSelectResult from "@/features/search/hooks/useSelectResult";
import useEmacsBindingsEnabled from "@/features/settings/hooks/useEmacsBindingsEnabled";
import useSearchEngines from "@/features/settings/hooks/useSearchEngines";
import useSuggestionsEnabled from "@/features/settings/hooks/useSuggestionsEnabled";
import type { Result } from "@/services/result/types";
import Layout, {
  commonClassName as layoutClassName,
} from "@/shared/components/Layout/Layout";
import { useTranslation } from "@/shared/hooks/useTranslation";

export type SearchAppProps = {
  onClose?: () => void;
  variant?: "popup" | "sidepanel";
};

export default function SearchApp({
  onClose = () => window.close(),
  variant = "popup",
}: SearchAppProps) {
  const { t } = useTranslation();

  const {
    state: { query, type, suggestion, categories },
    debouncedQuery,
    isComposing,
    setQuery,
    updateType,
    updateCategory,
    reset,
    setIsComposing,
  } = useSearch();

  const { searchEngines } = useSearchEngines();
  const { suggestionsEnabled } = useSuggestionsEnabled();
  const { emacsBindingsEnabled } = useEmacsBindingsEnabled();

  const {
    results,
    loading: resultsLoading,
    error: resultsError,
    retry,
    removeTabResult,
  } = useSearchResults({
    query: debouncedQuery,
    categories,
    searchEngines,
    suggestionsEnabled,
  });

  const { removeTab } = useControlTab();

  // 検索に失敗したときだけ再試行を渡す（Enter と エラーの行で検索をやり直す）
  const handleRetry = useMemo(
    () =>
      resultsError
        ? () => {
            void retry();
          }
        : undefined,
    [resultsError, retry],
  );

  const { handleSelect, copied } = useSelectResult({ onClose });

  const handleTab = useCallback(() => {
    if (!suggestion) return;
    updateType(suggestion);
    updateCategory(suggestion);
  }, [suggestion, updateType, updateCategory]);

  const handleBackspace = useCallback(() => {
    if (query || (type !== "All" && query)) {
      return;
    }
    reset();
  }, [query, type, reset]);

  // 閉じた行を結果から即時に除く。ポップアップは閉じない（選択位置は useSearchKeyboard が保つ）
  const handleCloseTab = useCallback(
    (result: Result<"Tab">) => {
      removeTabResult(result.data.id);
      removeTab(result.data.id);
    },
    [removeTabResult, removeTab],
  );

  const {
    selectedIndex,
    listRef,
    resetSelectedIndex,
    handleNavigationKey,
    handleEnterKey: handleEnter,
    handleClick: handleResultClick,
    handleTabKey: handleTab_,
    handleBackspaceKey: handleBackspace_,
    handleCloseTabKey,
    handleCloseTab: handleCloseTabFromList,
    handleEscapeKey: handleEscape,
  } = useSearchKeyboard(
    {
      results,
      isComposing,
      onSelect: handleSelect,
      onTab: handleTab,
      onBackspace: handleBackspace,
      onCloseTab: handleCloseTab,
      onEscape: onClose,
      onRetry: handleRetry,
    },
    {
      enableVimBindings: false,
      enableEmacsBindings: emacsBindingsEnabled,
    },
  );

  const { isShortcutPressed } = useSearchShortcut();

  const handleShortcutKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (isShortcutPressed(e)) {
        e.preventDefault();
        onClose();
      }
    },
    [isShortcutPressed, onClose],
  );

  // 矢印キー以外で一覧の選択を動かすキー（PageUp/PageDown・Ctrl+N/P）を回す
  const handleOtherKey = useCallback(
    (e: React.KeyboardEvent) => {
      handleShortcutKey(e);
      if (e.defaultPrevented) return;
      if (isListNavigationKey(e)) handleNavigationKey(e);
    },
    [handleShortcutKey, handleNavigationKey],
  );

  const isSidepanel = variant === "sidepanel";

  // スクリーンリーダー向けに、入力欄（combobox）と結果（listbox）を結ぶ
  const listboxId = useId();
  // エラーの行を出している間は listbox ではないので、閉じている扱いにする
  const listboxExpanded = results.length > 0 && !resultsError;
  const activeResult = results[selectedIndex];
  const activeDescendantId = activeResult
    ? resultOptionId(activeResult.id)
    : undefined;

  return (
    <Layout className={isSidepanel ? "w-full h-screen" : "w-[700px]"}>
      <div
        className={clsx(
          layoutClassName.bg,
          layoutClassName.text,
          layoutClassName.p,
          !isSidepanel && layoutClassName.space,
          !isSidepanel && layoutClassName.border,
          !isSidepanel && layoutClassName.shadow,
          isSidepanel && "flex flex-col h-full overflow-hidden gap-2",
        )}
      >
        <SearchInput
          className={clsx(searchInputClassName.text, searchInputClassName.bg)}
          value={query}
          listboxId={listboxId}
          expanded={listboxExpanded}
          activeDescendantId={activeDescendantId}
          leftContent={
            type === "All" ? (
              <MagnifyingGlassIcon
                className={clsx(
                  searchInputClassName.icon.text,
                  searchInputClassName.icon.size,
                )}
              />
            ) : (
              <Badge className={searchInputClassName.badge.text} label={type} />
            )
          }
          rightContent={
            suggestion ? (
              <div className="flex items-center space-x-1">
                <div>{t("actions.changeTo")}</div>
                <div className={searchInputClassName.right.text}>
                  {suggestion}
                </div>
                <SquareBadge
                  className={clsx("ml-1", searchInputClassName.badge.bg)}
                >
                  {t("searchTypes.tab")}
                </SquareBadge>
              </div>
            ) : null
          }
          onChange={(e) => {
            setQuery(e.target.value);
            resetSelectedIndex();
          }}
          onKeyDown={handleOtherKey}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onArrowUpDownKeyDown={handleNavigationKey}
          onEnterKeyDown={handleEnter}
          onTabKeyDown={handleTab_}
          onEscapeKeyDown={handleEscape}
          onBackspaceKeyDown={handleBackspace_}
          onDeleteKeyDown={handleCloseTabKey}
        />
        <div className="border-t border-gray-700 border-solid" />
        <ResultList
          ref={listRef}
          id={listboxId}
          label={t("ui.resultsLabel")}
          items={results}
          onClick={handleResultClick}
          onCloseTab={handleCloseTabFromList}
          selectedIndex={selectedIndex}
          errorMessage={resultsError ? t(resultsError.messageKey) : undefined}
          onRetry={handleRetry}
          className={isSidepanel ? "flex-1 min-h-0 flex flex-col" : undefined}
          listClassName={isSidepanel ? "flex-1 overflow-y-auto" : "max-h-56"}
        />
        <div className="border-t border-gray-700 border-solid" />
        <ResultFooter
          count={results.length}
          loading={resultsLoading}
          notice={copied ? t("ui.copied") : undefined}
        />
      </div>
    </Layout>
  );
}
