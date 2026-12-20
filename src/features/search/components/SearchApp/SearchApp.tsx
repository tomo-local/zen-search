import "@/assets/global.css";
import FunnelIcon from "@heroicons/react/16/solid/FunnelIcon";
import MagnifyingGlassIcon from "@heroicons/react/16/solid/MagnifyingGlassIcon";
import clsx from "clsx";
import type React from "react";
import { useCallback, useId, useMemo, useRef } from "react";
import Badge from "@/features/search/components/Badge/Badge";
import HelpButton from "@/features/search/components/HelpButton/HelpButton";
import ResultFooter from "@/features/search/components/ResultFooter/ResultFooter";
import ResultList, {
  resultOptionId,
} from "@/features/search/components/ResultList/ResultList";
import SearchInput, {
  commonClassName as searchInputClassName,
} from "@/features/search/components/SearchInput/SearchInput";
import ShortcutHelp from "@/features/search/components/ShortcutHelp/ShortcutHelp";
import SquareBadge from "@/features/search/components/SquareBadge/SquareBadge";
import useControlTab from "@/features/search/hooks/useControlTab";
import useSearch from "@/features/search/hooks/useSearch";
import useSearchKeyboard from "@/features/search/hooks/useSearchKeyboard";
import { isListNavigationKey } from "@/features/search/hooks/useSearchKeyboard/helper";
import useSearchResults from "@/features/search/hooks/useSearchResults";
import useSearchShortcut from "@/features/search/hooks/useSearchShortcut";
import { buildShortcutHelp } from "@/features/search/hooks/useSearchShortcut/helper";
import useSelectResult from "@/features/search/hooks/useSelectResult";
import useEmacsBindingsEnabled from "@/features/settings/hooks/useEmacsBindingsEnabled";
import useSearchEngines from "@/features/settings/hooks/useSearchEngines";
import useSearchKeywords from "@/features/settings/hooks/useSearchKeywords";
import useSuggestionsEnabled from "@/features/settings/hooks/useSuggestionsEnabled";
import { parseQueryIntent } from "@/services/action/intent";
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

  // 登録したキーワード検索。site: の絞り込みの表示を background の解釈にそろえる
  const { keywords: searchKeywords } = useSearchKeywords();
  const keywordNames = useMemo(
    () => (searchKeywords ?? []).map((k) => k.keyword),
    [searchKeywords],
  );

  const {
    state: { query, type, suggestion, categories },
    debouncedQuery,
    siteDomain,
    isComposing,
    setQuery,
    updateType,
    updateCategory,
    reset,
    setIsComposing,
  } = useSearch({ keywords: keywordNames });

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

  const { isShortcutPressed, platform, showHelp, toggleHelp, closeHelp } =
    useSearchShortcut();

  // キー操作の一覧（今の設定で実際に効くキーだけ）
  const helpSections = useMemo(
    () =>
      buildShortcutHelp({
        isMac: platform === "mac",
        emacsBindingsEnabled,
      }).map((section) => ({
        title: t(section.titleKey),
        items: section.items.map((item) => ({
          keys: item.keys,
          description: t(item.descriptionKey),
        })),
      })),
    [platform, emacsBindingsEnabled, t],
  );

  // ヘルプ表示中の Escape はヘルプだけ閉じる（閉じるのは useSearchShortcut の window の監視）
  const handleEscapeKey = useCallback(() => {
    if (showHelp) return;
    onClose();
  }, [showHelp, onClose]);

  // `>` の「設定を開く」は、フッターの設定ボタンを押してメニューを開く
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const openSettings = useCallback(() => {
    settingsButtonRef.current?.click();
  }, []);

  const { handleSelect, copied } = useSelectResult({
    onClose,
    keepOpen: variant === "sidepanel",
    onOpenSettings: openSettings,
  });

  // `>` だけを打ったときは、コマンドの一覧であることと使い方を右に出す
  const intent = useMemo(() => parseQueryIntent(query), [query]);
  const showCommandHint = intent.kind === "command" && intent.query === "";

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
      onEscape: handleEscapeKey,
      onRetry: handleRetry,
    },
    {
      enableVimBindings: false,
      enableEmacsBindings: emacsBindingsEnabled,
    },
  );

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
      if (!showHelp && isListNavigationKey(e)) handleNavigationKey(e);
    },
    [handleShortcutKey, handleNavigationKey, showHelp],
  );

  // ヘルプ表示中は、隠れた一覧を動かしたり開いたりしない
  const whenListVisible = useCallback(
    (handler: (e: React.KeyboardEvent) => void) => (e: React.KeyboardEvent) => {
      if (showHelp) {
        // Tab でフォーカスが検索欄から出ないようにだけしておく（IME の変換中の Tab は SearchInput が先に除く）
        if (e.key === "Tab") e.preventDefault();
        return;
      }
      handler(e);
    },
    [showHelp],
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
            showCommandHint ? (
              <div>{t("ui.commandHint")}</div>
            ) : suggestion ? (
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
            ) : siteDomain ? (
              // site:<ドメイン> で絞っていることを見せる
              <div
                className="flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100 max-w-56"
                title={t("ui.siteFilter", [siteDomain])}
              >
                <FunnelIcon className="size-3 shrink-0" aria-hidden="true" />
                <span className="sr-only">
                  {t("ui.siteFilter", [siteDomain])}
                </span>
                <span className="truncate" aria-hidden="true">
                  {siteDomain}
                </span>
              </div>
            ) : null
          }
          onChange={(e) => {
            setQuery(e.target.value);
            resetSelectedIndex();
            // 打ち始めたら検索に戻る
            closeHelp();
          }}
          onKeyDown={handleOtherKey}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onArrowUpDownKeyDown={whenListVisible(handleNavigationKey)}
          onEnterKeyDown={whenListVisible(handleEnter)}
          onTabKeyDown={whenListVisible(handleTab_)}
          onEscapeKeyDown={handleEscape}
          onBackspaceKeyDown={handleBackspace_}
          onDeleteKeyDown={whenListVisible(handleCloseTabKey)}
        />
        <div className="border-t border-gray-700 border-solid" />
        {showHelp && (
          <ShortcutHelp
            title={t("help.title")}
            closeLabel={t("help.close")}
            sections={helpSections}
            onClose={closeHelp}
            className={isSidepanel ? "flex-1 min-h-0" : undefined}
          />
        )}
        <ResultList
          ref={listRef}
          id={listboxId}
          label={t("ui.resultsLabel")}
          items={results}
          onClick={handleResultClick}
          onCloseTab={handleCloseTabFromList}
          closeTabHint={t("accessibility.closeTabHint")}
          selectedIndex={selectedIndex}
          errorMessage={resultsError ? t(resultsError.messageKey) : undefined}
          onRetry={handleRetry}
          className={
            showHelp
              ? "hidden"
              : isSidepanel
                ? "flex-1 min-h-0 flex flex-col"
                : undefined
          }
          listClassName={isSidepanel ? "flex-1 overflow-y-auto" : "max-h-56"}
        />
        <div className="border-t border-gray-700 border-solid" />
        <ResultFooter
          count={results.length}
          loading={resultsLoading}
          notice={copied ? t("ui.copied") : undefined}
          settingsButtonRef={settingsButtonRef}
          leftContent={
            <HelpButton
              className="dark:text-gray-400"
              label={t("help.open")}
              pressed={showHelp}
              onClick={toggleHelp}
            />
          }
        />
      </div>
    </Layout>
  );
}
