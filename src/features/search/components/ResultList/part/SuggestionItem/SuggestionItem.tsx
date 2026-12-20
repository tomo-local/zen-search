import PlusIcon from "@heroicons/react/16/solid/PlusIcon";
import clsx from "clsx";
import { useMemo } from "react";
import bingIcon from "@/assets/engines/bing.png";
import braveIcon from "@/assets/engines/brave.png";
import duckduckgoIcon from "@/assets/engines/duckduckgo.png";
import ecosiaIcon from "@/assets/engines/ecosia.png";
import googleIcon from "@/assets/engines/google.png";
import perplexityIcon from "@/assets/engines/perplexity.png";
import yahooJapanIcon from "@/assets/engines/yahoo_japan.png";
import type { Suggestion } from "@/services/suggestion/types";
import ButtonItem, {
  type ButtonItemProps,
  defaultClassName,
} from "@/shared/components/ButtonItem/ButtonItem";
import SquareIcon from "@/shared/components/SquareIcon/SquareIcon";
import { useTranslation } from "@/shared/hooks/useTranslation";

type SuggestionData = Pick<
  Suggestion["data"],
  "title" | "url" | "type" | "favIconUrl"
>;

// 検索エンジンのアイコンは同梱する（外部へ取りに行かない・訪問歴が無くても出る）
const ENGINE_ICONS: Record<SuggestionData["type"], string> = {
  Google: googleIcon,
  Bing: bingIcon,
  DuckDuckGo: duckduckgoIcon,
  Brave: braveIcon,
  Ecosia: ecosiaIcon,
  "Yahoo Japan": yahooJapanIcon,
  Perplexity: perplexityIcon,
};

export type SuggestionItemProps = Pick<
  ButtonItemProps,
  "onClick" | "onMiddleClick" | "selected" | "optionId"
> & {
  item: {
    data: SuggestionData;
  };
};

const SuggestionItem: React.FC<SuggestionItemProps> = ({
  optionId,
  item,
  onClick,
  onMiddleClick,
  selected,
}) => {
  const { t } = useTranslation();
  const LeftIcon = useMemo(
    () => (
      <SquareIcon>
        <img
          src={item.data.favIconUrl ?? ENGINE_ICONS[item.data.type]}
          alt="favicon"
          className={defaultClassName.icon.size}
        />
      </SquareIcon>
    ),
    [item.data.favIconUrl, item.data.type],
  );

  const RightContent = useMemo(
    () => (
      <div className="flex items-center gap-1.5">
        <span className={defaultClassName.actionLabel}>
          {t("actions.openTab")}
        </span>
        <SquareIcon className={clsx(selected && defaultClassName.icon.bg)}>
          <PlusIcon
            className={clsx(
              defaultClassName.icon.size,
              selected && defaultClassName.icon.selected,
            )}
          />
        </SquareIcon>
      </div>
    ),
    [selected, t],
  );

  return (
    <ButtonItem
      className={clsx(
        defaultClassName.bg,
        defaultClassName.border,
        defaultClassName.hover,
      )}
      onClick={onClick}
      onMiddleClick={onMiddleClick}
      selected={selected}
      optionId={optionId}
      LeftContent={LeftIcon}
      RightContent={RightContent}
    >
      <div className="min-w-0 w-full">
        <div className="text-sm truncate whitespace-nowrap">
          {item.data.title}
        </div>
      </div>
    </ButtonItem>
  );
};

export default SuggestionItem;
