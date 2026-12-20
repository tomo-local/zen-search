import "@/assets/global.css";
import FunnelIcon from "@heroicons/react/16/solid/FunnelIcon";
import MagnifyingGlassIcon from "@heroicons/react/16/solid/MagnifyingGlassIcon";
import clsx from "clsx";
import type React from "react";
import { useCallback, useEffect, useId, useMemo, useRef } from "react";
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
import {
  isCloseTabKey,
  isListNavigationKey,
} from "@/features/search/hooks/useSearchKeyboard/helper";
import useSearchResults from "@/features/search/hooks/useSearchResults";
import useSearchShortcut from "@/features/search/hooks/useSearchShortcut";
import { buildShortcutHelp } from "@/features/search/hooks/useSearchShortcut/helper";
import useSelectResult from "@/features/search/hooks/useSelectResult";
import useTabActionMenu, {
  copyFormatOf,
  copyTextOf,
  isActionMenuKey,
} from "@/features/search/hooks/useTabActionMenu";
import useTabSelection, {
  indexAfterRemovingRows,
  selectionStepOf,
} from "@/features/search/hooks/useTabSelection";
import useEmacsBindingsEnabled from "@/features/settings/hooks/useEmacsBindingsEnabled";
import useSearchEngines from "@/features/settings/hooks/useSearchEngines";
import useSearchKeywords from "@/features/settings/hooks/useSearchKeywords";
import useSuggestionsEnabled from "@/features/settings/hooks/useSuggestionsEnabled";
import { parseQueryIntent } from "@/services/action/intent";
import { isTabResult, type Kind, type Result } from "@/services/result/types";
import type { OpenDisposition } from "@/services/tab/types";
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

  // `>` の「設定を開く」は、フッターの設定ボタンを押してメニューを開く
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const openSettings = useCallback(() => {
    settingsButtonRef.current?.click();
  }, []);

  const { handleSelect, copyText, copied } = useSelectResult({
    onClose,
    keepOpen: variant === "sidepanel",
    onOpenSettings: openSettings,
  });

  // `>` だけを打ったときは、コマンドの一覧であることと使い方を右に出す
  const intent = useMemo(() => parseQueryIntent(query), [query]);
  const showCommandHint = intent.kind === "command" && intent.query === "";

  // 複数のタブの選択（Shift+↑/↓ #331）と、選んだタブへの操作の一覧（Cmd/Ctrl+K #329）
  const tabSelection = useTabSelection(results);
  const actionMenu = useTabActionMenu(results);
  // 操作の一覧を開いている間は、結果の代わりに操作の行を出す
  const displayed: Result<Kind>[] = actionMenu.isOpen
    ? actionMenu.rows
    : results;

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

  // Escape は、ヘルプ → 操作の一覧 → タブの選択 → ポップアップの順に閉じる。
  // 一覧を閉じるときに選択位置を戻すため、useSearchKeyboard より後で決めた処理を参照で呼ぶ
  const escapeRef = useRef<() => void>(() => {});
  const handleEscapeKey = useCallback(() => escapeRef.current(), []);
  const setSelectedIndexRef = useRef<(index: number) => void>(() => {});

  // 操作の一覧の行を選んだら、実行してから結果に戻る（ポップアップは今まで通り閉じる）
  const { close: closeMenu, isOpen: menuOpen } = actionMenu;
  const { clear: clearTabSelection } = tabSelection;
  const handleSelectDisplayed = useCallback(
    (result: Result<Kind>, disposition: OpenDisposition) => {
      handleSelect(result, disposition);
      if (!menuOpen) return;
      // サイドパネルは開いたままなので、一覧を開く前の行に戻す
      const returnIndex = closeMenu();
      if (returnIndex !== null) setSelectedIndexRef.current(returnIndex);
      clearTabSelection();
    },
    [handleSelect, menuOpen, closeMenu, clearTabSelection],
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
    setSelectedIndex,
  } = useSearchKeyboard(
    {
      results: displayed,
      isComposing,
      onSelect: handleSelectDisplayed,
      // 操作の一覧では、種類の切り替え・再試行はしない
      onTab: menuOpen ? undefined : handleTab,
      onBackspace: handleBackspace,
      onCloseTab: menuOpen ? undefined : handleCloseTab,
      onEscape: handleEscapeKey,
      onRetry: menuOpen ? undefined : handleRetry,
    },
    {
      enableVimBindings: false,
      enableEmacsBindings: emacsBindingsEnabled,
    },
  );

  setSelectedIndexRef.current = setSelectedIndex;
  // ヘルプ表示中の Escape はヘルプだけ閉じる（閉じるのは useSearchShortcut の window の監視）
  escapeRef.current = () => {
    if (showHelp) return;
    const returnIndex = closeMenu();
    if (returnIndex !== null) {
      setSelectedIndex(returnIndex);
      return;
    }
    if (tabSelection.selectedTabs.length > 0) {
      clearTabSelection();
      return;
    }
    onClose();
  };

  // 検索語・種類が変わったら、タブの選択を外し、操作の一覧を閉じる
  // biome-ignore lint/correctness/useExhaustiveDependencies: query と type が変わったときだけ動かす
  useEffect(() => {
    clearTabSelection();
    closeMenu();
  }, [query, type]);

  /** 操作の一覧を開く（選んだタブがあればそのすべて、なければカーソルのタブ） */
  const openActionMenu = useCallback((): boolean => {
    const cursor = results[selectedIndex];
    const targets =
      tabSelection.selectedTabs.length > 0
        ? tabSelection.selectedTabs
        : cursor && isTabResult(cursor)
          ? [cursor]
          : [];
    if (targets.length === 0) return false;
    actionMenu.open(
      targets.map((tab) => tab.data.id),
      selectedIndex,
    );
    setSelectedIndex(0);
    return true;
  }, [
    results,
    selectedIndex,
    tabSelection.selectedTabs,
    actionMenu,
    setSelectedIndex,
  ]);

  // Cmd/Ctrl+K（操作の一覧）・Cmd/Ctrl+C（URL）・Cmd/Ctrl+Shift+C（Markdown のリンク）
  const handleSelectionKey = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (showHelp || isComposing || e.nativeEvent.isComposing) return;
      const isMac = platform === "mac";

      // Cmd/Ctrl+K はブラウザのアドレスバーへの移動などに取られないよう、何もしないときも止める
      if (isActionMenuKey(e, isMac)) {
        e.preventDefault();
        if (e.repeat) return;
        if (menuOpen) {
          const returnIndex = closeMenu();
          if (returnIndex !== null) setSelectedIndex(returnIndex);
          return;
        }
        openActionMenu();
        return;
      }

      const format = copyFormatOf(e, isMac);
      if (!format) return;
      // Cmd/Ctrl+C は、検索欄で文字を選んでいるときはふつうのコピーに任せる
      const input = e.currentTarget;
      if (format === "url" && input.selectionStart !== input.selectionEnd) {
        return;
      }
      // ここから先はコピーのキーとして扱う（Cmd/Ctrl+Shift+C が開発者ツールを開かないように止める）
      e.preventDefault();
      if (menuOpen) return;
      const cursor = results[selectedIndex];
      const pages =
        tabSelection.selectedTabs.length > 0
          ? tabSelection.selectedTabs
          : cursor
            ? [cursor]
            : [];
      const text = copyTextOf(pages, format);
      if (text === null) return;
      // ユーザーの操作の中で（await より前に）コピーする
      copyText(text);
    },
    [
      showHelp,
      isComposing,
      platform,
      menuOpen,
      closeMenu,
      setSelectedIndex,
      openActionMenu,
      results,
      selectedIndex,
      tabSelection.selectedTabs,
      copyText,
    ],
  );

  // ↑/↓。Shift 付きはタブを選ぶ範囲を広げる。Shift なしは範囲の始まりを外してふつうに動かす
  const { extend: extendTabSelection, release: releaseTabAnchor } =
    tabSelection;
  const handleArrowKey = useCallback(
    (e: React.KeyboardEvent) => {
      const step = selectionStepOf(e);
      if (step === null) {
        releaseTabAnchor();
        handleNavigationKey(e);
        return;
      }
      e.preventDefault();
      // 操作の一覧の中・IME の変換中では選ばない
      if (menuOpen || isComposing || e.nativeEvent.isComposing) return;
      setSelectedIndex(extendTabSelection(selectedIndex, step));
    },
    [
      releaseTabAnchor,
      handleNavigationKey,
      menuOpen,
      isComposing,
      extendTabSelection,
      selectedIndex,
      setSelectedIndex,
    ],
  );

  // Shift+Delete。タブを複数選んでいれば、選んだすべてを閉じる
  const handleDeleteKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (menuOpen) return;
      const selected = tabSelection.selectedTabs;
      if (selected.length === 0 || !isCloseTabKey(e) || isComposing) {
        handleCloseTabKey(e);
        return;
      }
      e.preventDefault();
      const ids = new Set(selected.map((tab) => tab.data.id));
      const removedIndices = results.flatMap((r, i) =>
        isTabResult(r) && ids.has(r.data.id) ? [i] : [],
      );
      setSelectedIndex(
        indexAfterRemovingRows(
          selectedIndex,
          removedIndices,
          results.length - removedIndices.length,
        ),
      );
      for (const id of ids) {
        removeTabResult(id);
        removeTab(id);
      }
      clearTabSelection();
    },
    [
      menuOpen,
      tabSelection.selectedTabs,
      isComposing,
      handleCloseTabKey,
      results,
      selectedIndex,
      setSelectedIndex,
      removeTabResult,
      removeTab,
      clearTabSelection,
    ],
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
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      handleShortcutKey(e);
      if (e.defaultPrevented) return;
      handleSelectionKey(e);
      if (e.defaultPrevented) return;
      if (!showHelp && isListNavigationKey(e)) {
        releaseTabAnchor();
        handleNavigationKey(e);
      }
    },
    [
      handleShortcutKey,
      handleSelectionKey,
      handleNavigationKey,
      releaseTabAnchor,
      showHelp,
    ],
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
  const listboxExpanded = displayed.length > 0 && (menuOpen || !resultsError);
  const activeResult = displayed[selectedIndex];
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
          onArrowUpDownKeyDown={whenListVisible(handleArrowKey)}
          onEnterKeyDown={whenListVisible(handleEnter)}
          onTabKeyDown={whenListVisible(handleTab_)}
          onEscapeKeyDown={handleEscape}
          onBackspaceKeyDown={handleBackspace_}
          onDeleteKeyDown={whenListVisible(handleDeleteKey)}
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
          label={menuOpen ? t("ui.tabActionsLabel") : t("ui.resultsLabel")}
          items={displayed}
          markedTabIds={menuOpen ? undefined : tabSelection.markedIds}
          onClick={handleResultClick}
          onCloseTab={handleCloseTabFromList}
          closeTabHint={t("accessibility.closeTabHint")}
          selectedIndex={selectedIndex}
          errorMessage={
            resultsError && !menuOpen ? t(resultsError.messageKey) : undefined
          }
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
          count={displayed.length}
          selectedCount={
            menuOpen
              ? actionMenu.targets.length
              : tabSelection.selectedTabs.length
          }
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
