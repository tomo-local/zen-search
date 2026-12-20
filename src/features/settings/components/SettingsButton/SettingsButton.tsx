import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import ChevronRightIcon from "@heroicons/react/16/solid/ChevronRightIcon";
import Cog6ToothIcon from "@heroicons/react/16/solid/Cog6ToothIcon";
import CommandLineIcon from "@heroicons/react/16/solid/CommandLineIcon";
import ComputerDesktopIcon from "@heroicons/react/16/solid/ComputerDesktopIcon";
import GlobeAltIcon from "@heroicons/react/16/solid/GlobeAltIcon";
import HashtagIcon from "@heroicons/react/16/solid/HashtagIcon";
import MoonIcon from "@heroicons/react/16/solid/MoonIcon";
import RectangleGroupIcon from "@heroicons/react/16/solid/RectangleGroupIcon";
import SignalIcon from "@heroicons/react/16/solid/SignalIcon";
import SignalSlashIcon from "@heroicons/react/16/solid/SignalSlashIcon";
import Squares2X2Icon from "@heroicons/react/16/solid/Squares2X2Icon";
import SunIcon from "@heroicons/react/16/solid/SunIcon";
import TrashIcon from "@heroicons/react/16/solid/TrashIcon";
import { CheckCircleIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import type React from "react";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import SearchKeywordsPanel from "@/features/settings/components/SearchKeywordsPanel/SearchKeywordsPanel";
import useClearUsage from "@/features/settings/hooks/useClearUsage";
import useEmacsBindingsEnabled from "@/features/settings/hooks/useEmacsBindingsEnabled";
import useSearchEngines from "@/features/settings/hooks/useSearchEngines";
import useSearchKeywords from "@/features/settings/hooks/useSearchKeywords";
import useSuggestionsEnabled from "@/features/settings/hooks/useSuggestionsEnabled";
import useViewMode from "@/features/settings/hooks/useViewMode";
import { ThemeContext } from "@/features/theme/context/ThemeProvider";
import { MessageType } from "@/services/runtime/types";
import type {
  SearchEngineValue,
  ThemeValue,
  ViewModeValue,
} from "@/services/storage/types";
import { defaultClassName } from "@/shared/components/ButtonItem/ButtonItem";
import { useTranslation } from "@/shared/hooks/useTranslation";

export type SettingsButtonProps = {
  className?: string;
  /** メニューを開くボタン（`>` の「設定を開く」がクリックして開く） */
  buttonRef?: React.Ref<HTMLButtonElement>;
};

const ThemeIcon = (props: { theme: ThemeValue; className?: string }) => {
  switch (props.theme) {
    case "light":
      return <SunIcon className={props.className} />;
    case "dark":
      return <MoonIcon className={props.className} />;
    default:
      return <ComputerDesktopIcon className={props.className} />;
  }
};

const ViewModeIcon = (props: { mode: ViewModeValue; className?: string }) => {
  switch (props.mode) {
    case "sidepanel":
      return <RectangleGroupIcon className={props.className} />;
    default:
      return <Squares2X2Icon className={props.className} />;
  }
};

/** 外れたときに callback を呼ぶ（PopoverPanel は閉じると中身を外す） */
const OnUnmount = ({ callback }: { callback: () => void }) => {
  useEffect(() => callback, [callback]);
  return null;
};

export default function SettingsButton(props: SettingsButtonProps) {
  const { t } = useTranslation();
  const { theme, setTheme } = useContext(ThemeContext);
  const { viewMode, setViewMode } = useViewMode();
  const { searchEngines, toggleSearchEngine } = useSearchEngines();
  const { suggestionsEnabled, toggleSuggestionsEnabled } =
    useSuggestionsEnabled();
  const { emacsBindingsEnabled, toggleEmacsBindingsEnabled } =
    useEmacsBindingsEnabled();
  const { status: clearUsageStatus, clearUsage } = useClearUsage();
  const { keywords, save: saveKeywords } = useSearchKeywords();
  // 設定の一覧か、キーワード検索の編集画面か。開くたびに一覧から始める
  // （パネルが閉じて中身が外れたときに一覧へ戻す。Esc・外のクリックで閉じたときも）
  const [view, setView] = useState<"main" | "keywords">("main");
  const resetView = useCallback(() => setView("main"), []);
  // 編集画面から戻ったら「キーワード検索」の行にフォーカスを戻す（戻るボタンは消えるため）
  const keywordsButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef(false);
  useEffect(() => {
    if (view === "main" && returnFocusRef.current) {
      returnFocusRef.current = false;
      keywordsButtonRef.current?.focus();
    }
  }, [view]);

  const handleViewModeChange = useCallback(
    async (value: ViewModeValue) => {
      if (value === viewMode) return;
      setViewMode(value);
      if (value === "sidepanel") {
        const [tab] = await chrome.tabs.query({
          active: true,
          lastFocusedWindow: true,
        });
        if (tab?.id) {
          const opened = await chrome.sidePanel
            .open({ tabId: tab.id })
            .then(() => true)
            .catch((e) => {
              console.error(e);
              return false;
            });
          if (opened) window.close();
        }
      } else {
        // background 経由で openPopup を呼ぶ（ユーザージェスチャーが伝播する）
        chrome.runtime.sendMessage(
          { type: MessageType.SWITCH_VIEW_MODE },
          () => {
            if (chrome.runtime.lastError) {
              console.error(chrome.runtime.lastError.message);
              return;
            }
            window.close();
          },
        );
      }
    },
    [viewMode, setViewMode],
  );

  const themes: { value: ThemeValue; label: string }[] = [
    { value: "light", label: t("theme.light") },
    { value: "dark", label: t("theme.dark") },
    { value: "system", label: t("theme.system") },
  ];

  const modes: { value: ViewModeValue; label: string }[] = [
    { value: "popup", label: t("viewMode.popup") },
    { value: "sidepanel", label: t("viewMode.sidepanel") },
  ];

  const engines: { value: SearchEngineValue; label: string }[] = [
    { value: "google", label: t("searchEngines.google") },
    { value: "bing", label: t("searchEngines.bing") },
    { value: "duckduckgo", label: t("searchEngines.duckduckgo") },
    { value: "brave", label: t("searchEngines.brave") },
    { value: "ecosia", label: t("searchEngines.ecosia") },
    { value: "yahoo_japan", label: t("searchEngines.yahoo_japan") },
    { value: "perplexity", label: t("searchEngines.perplexity") },
  ];

  const itemClassName =
    "flex items-center w-full px-3 py-2 space-x-2 text-gray-800 hover:cursor-pointer hover:bg-gray-400 hover:opacity-80 dark:hover:bg-gray-700 dark:text-gray-300";

  return (
    <Popover>
      <PopoverButton
        ref={props.buttonRef}
        aria-label={t("settings.open")}
        className={clsx(
          "flex items-center hover:cursor-pointer hover:bg-gray-400 dark:hover:bg-gray-700 group relative space-x-2 p-1 rounded-md focus:outline-none",
          defaultClassName.bg,
          props.className,
        )}
      >
        <Cog6ToothIcon className="size-5" />
      </PopoverButton>
      <PopoverPanel
        anchor="top start"
        transition
        className="transition duration-200 ease-in-out bg-white border-2 border-gray-600 rounded-lg shadow-lg focus:outline-none dark:bg-gray-800 [--anchor-gap:--spacing(1)] data-[closed]:opacity-0 data-[closed]:scale-95"
      >
        <OnUnmount callback={resetView} />
        {view === "keywords" ? (
          <SearchKeywordsPanel
            keywords={keywords}
            onSave={saveKeywords}
            onBack={() => {
              returnFocusRef.current = true;
              setView("main");
            }}
          />
        ) : (
          <>
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              {t("settings.theme")}
            </div>
            {themes.map((item) => (
              <button
                type="button"
                disabled={theme === item.value}
                key={item.value}
                className={itemClassName}
                onClick={() => setTheme(item.value)}
              >
                <ThemeIcon theme={item.value} className="size-5" />
                <div className="min-w-16">{item.label}</div>
                {theme === item.value && (
                  <CheckCircleIcon className="flex-none ml-auto size-5" />
                )}
              </button>
            ))}
            <div className="border-t border-gray-200 dark:border-gray-600 my-1" />
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              {t("settings.viewMode")}
            </div>
            {modes.map((item) => (
              <button
                type="button"
                disabled={viewMode === item.value}
                key={item.value}
                className={itemClassName}
                onClick={() => handleViewModeChange(item.value)}
              >
                <ViewModeIcon mode={item.value} className="size-5" />
                <div className="min-w-20">{item.label}</div>
                {viewMode === item.value && (
                  <CheckCircleIcon className="flex-none ml-auto size-5" />
                )}
              </button>
            ))}
            <div className="border-t border-gray-200 dark:border-gray-600 my-1" />
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              {t("settings.searchEngine")}
            </div>
            {engines.map((item) => {
              const enabled = searchEngines.includes(item.value);
              const isLast = enabled && searchEngines.length === 1;
              return (
                <button
                  type="button"
                  disabled={isLast}
                  key={item.value}
                  className={clsx(
                    "flex items-center w-full px-3 py-2 space-x-2 hover:cursor-pointer hover:bg-gray-400 hover:opacity-80 dark:hover:bg-gray-700",
                    enabled
                      ? "text-gray-800 dark:text-gray-300"
                      : "text-gray-400 dark:text-gray-500",
                    isLast && "opacity-50 cursor-not-allowed",
                  )}
                  onClick={() => toggleSearchEngine(item.value)}
                >
                  <GlobeAltIcon className="size-5" />
                  <div className="min-w-24">{item.label}</div>
                  {enabled && (
                    <CheckCircleIcon className="flex-none ml-auto size-5" />
                  )}
                </button>
              );
            })}
            <button
              ref={keywordsButtonRef}
              type="button"
              className={itemClassName}
              onClick={() => setView("keywords")}
            >
              <HashtagIcon className="size-5" />
              <div className="min-w-24">{t("settings.keywords")}</div>
              <span className="flex items-center ml-auto space-x-1 text-xs text-gray-500 dark:text-gray-400">
                {keywords !== null && <span>{keywords.length}</span>}
                <ChevronRightIcon className="flex-none size-4" />
              </span>
            </button>
            <div className="border-t border-gray-200 dark:border-gray-600 my-1" />
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              {t("settings.suggestions")}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={suggestionsEnabled}
              className={clsx(
                "flex items-center w-full px-3 py-2 space-x-2 hover:cursor-pointer hover:bg-gray-400 hover:opacity-80 dark:hover:bg-gray-700",
                suggestionsEnabled
                  ? "text-gray-800 dark:text-gray-300"
                  : "text-gray-400 dark:text-gray-500",
              )}
              onClick={toggleSuggestionsEnabled}
            >
              {suggestionsEnabled ? (
                <SignalIcon className="size-5" />
              ) : (
                <SignalSlashIcon className="size-5" />
              )}
              <div className="min-w-24">{t("settings.fetchSuggestions")}</div>
              {suggestionsEnabled && (
                <CheckCircleIcon className="flex-none ml-auto size-5" />
              )}
            </button>
            <div className="border-t border-gray-200 dark:border-gray-600 my-1" />
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              {t("settings.keyboard")}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={emacsBindingsEnabled}
              className={clsx(
                "flex items-center w-full px-3 py-2 space-x-2 hover:cursor-pointer hover:bg-gray-400 hover:opacity-80 dark:hover:bg-gray-700",
                emacsBindingsEnabled
                  ? "text-gray-800 dark:text-gray-300"
                  : "text-gray-400 dark:text-gray-500",
              )}
              onClick={toggleEmacsBindingsEnabled}
            >
              <CommandLineIcon className="size-5" />
              <div className="min-w-24">{t("settings.emacsBindings")}</div>
              {emacsBindingsEnabled && (
                <CheckCircleIcon className="flex-none ml-auto size-5" />
              )}
            </button>
            <div className="border-t border-gray-200 dark:border-gray-600 my-1" />
            <div className="px-3 py-1 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              {t("settings.usage")}
            </div>
            <button
              type="button"
              disabled={clearUsageStatus === "clearing"}
              title={t("settings.usageNote")}
              className={itemClassName}
              onClick={clearUsage}
            >
              <TrashIcon className="size-5" />
              <div className="min-w-24">{t("settings.clearUsage")}</div>
              {clearUsageStatus === "cleared" && (
                <span className="flex items-center ml-auto space-x-1 text-xs">
                  <CheckCircleIcon className="flex-none size-4" />
                  <span>{t("settings.usageCleared")}</span>
                </span>
              )}
              {clearUsageStatus === "failed" && (
                <span className="ml-auto text-xs text-red-500">
                  {t("settings.usageClearFailed")}
                </span>
              )}
            </button>
            <p className="max-w-60 px-3 pb-2 text-xs text-gray-500 dark:text-gray-400">
              {t("settings.usageNote")}
            </p>
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
