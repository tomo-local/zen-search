import "@/assets/global.css";
import MagnifyingGlassIcon from "@heroicons/react/16/solid/MagnifyingGlassIcon";
import clsx from "clsx";
import type React from "react";
import { useCallback } from "react";
import Badge from "@/features/search/components/Badge/Badge";
import ResultFooter from "@/features/search/components/ResultFooter/ResultFooter";
import ResultList from "@/features/search/components/ResultList/ResultList";
import SearchInput, {
  commonClassName as searchInputClassName,
} from "@/features/search/components/SearchInput/SearchInput";
import SquareBadge from "@/features/search/components/SquareBadge/SquareBadge";
import useControlTab from "@/features/search/hooks/useControlTab";
import useSearch from "@/features/search/hooks/useSearch";
import useSearchKeyboard from "@/features/search/hooks/useSearchKeyboard";
import useSearchResults from "@/features/search/hooks/useSearchResults";
import useSearchShortcut from "@/features/search/hooks/useSearchShortcut";
import useSearchEngines from "@/features/settings/hooks/useSearchEngines";
import useSuggestionsEnabled from "@/features/settings/hooks/useSuggestionsEnabled";
import {
  isSessionResult,
  isTabResult,
  type Kind,
  type Result,
} from "@/services/result/types";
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

  const {
    results,
    loading: resultsLoading,
    removeTabResult,
  } = useSearchResults({
    query: debouncedQuery,
    categories,
    searchEngines,
    suggestionsEnabled,
  });

  const { updateTab, createTab, removeTab, restoreSession } = useControlTab();

  const handleSelect = useCallback(
    (result: Result<Kind>) => {
      onClose();

      if (isTabResult(result)) {
        const { id: tabId, windowId } = result.data;
        updateTab(tabId, windowId);
        return;
      }

      // 閉じたタブ・ウィンドウは開き直さず復元する（戻る履歴も戻る）
      if (isSessionResult(result)) {
        restoreSession(result.data.sessionId);
        return;
      }

      if (
        ["Bookmark", "History", "Suggestion", "Action.Calculation"].includes(
          result.type,
        )
      ) {
        createTab(result.url);
        return;
      }
    },
    [onClose, updateTab, createTab, restoreSession],
  );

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
    },
    {
      enableVimBindings: false,
      enableEmacsBindings: false,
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

  const isSidepanel = variant === "sidepanel";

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
          onKeyDown={handleShortcutKey}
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
          items={results}
          onClick={handleSelect}
          onCloseTab={handleCloseTabFromList}
          selectedIndex={selectedIndex}
          className={isSidepanel ? "flex-1 min-h-0 flex flex-col" : undefined}
          listClassName={isSidepanel ? "flex-1 overflow-y-auto" : "max-h-56"}
        />
        <div className="border-t border-gray-700 border-solid" />
        <ResultFooter count={results.length} loading={resultsLoading} />
      </div>
    </Layout>
  );
}
