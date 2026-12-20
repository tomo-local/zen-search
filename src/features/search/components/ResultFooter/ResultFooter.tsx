import type React from "react";
import Footer from "@/features/search/components/Footer/Footer";
import Spinner from "@/features/search/components/Spinner/Spinner";
import SettingsButton from "@/features/settings/components/SettingsButton/SettingsButton";
import { useTranslation } from "@/shared/hooks/useTranslation";

export interface ResultFooterProps {
  className?: string;
  loading: boolean;
  count?: number;
  /** 選んだタブの数。1 以上なら件数の代わりに「N 件選択中」を出す */
  selectedCount?: number;
  /** 件数の代わりに短く見せる知らせ（「コピーしました」など） */
  notice?: string;
  /** 設定ボタンの横に置く部品（ヘルプのボタンなど） */
  leftContent?: React.ReactNode;
  /** 設定のメニューを開くボタン */
  settingsButtonRef?: React.Ref<HTMLButtonElement>;
}

export default function ResultFooter({
  className,
  loading,
  count,
  selectedCount = 0,
  notice,
  leftContent,
  settingsButtonRef,
}: ResultFooterProps) {
  const { t } = useTranslation();
  const left = (
    <div className="flex flex-row items-center space-x-1">
      <SettingsButton
        className="dark:text-gray-400"
        buttonRef={settingsButtonRef}
      />
      {leftContent}
    </div>
  );
  if (notice) {
    return (
      <Footer className={`text-base ${className}`}>
        <div className="flex flex-row items-center justify-between space-x-2">
          {left}
          <p
            role="status"
            className="text-base font-bold text-right text-sky-500 dark:text-sky-400"
          >
            {notice}
          </p>
        </div>
      </Footer>
    );
  }

  if (loading) {
    return (
      <Footer className={`text-base ${className}`}>
        <div className="flex flex-row items-center justify-between space-x-2">
          {left}
          <div className="flex flex-row items-center justify-center space-x-2">
            <p className="text-gray-400 ">{t("ui.loading")}</p>
            <Spinner active={loading} size="xs" />
          </div>
        </div>
      </Footer>
    );
  }

  return (
    <Footer className={`text-base ${className}`}>
      <div className="flex flex-row items-center justify-between space-x-2">
        {left}
        <p className="text-base font-bold text-right dark:text-gray-400">
          {selectedCount > 0
            ? t("ui.selected", selectedCount)
            : t("ui.results", count ?? 0)}
        </p>
      </div>
    </Footer>
  );
}
