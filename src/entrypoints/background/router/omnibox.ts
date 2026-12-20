/**
 * アドレスバーの `z` キーワード（#338）
 *
 * `z` と空白を打つと zen-search の検索に切り替わり、タブ・ブックマーク・履歴
 * （とキーワード検索・スキームなしの URL の行）を候補に出す。サジェストは問い合わせない
 * （ローカルだけ。打った文字は外に出ない）。
 *
 * - 一番上の結果は既定の候補（Enter でそのまま開くもの）にし、残りを候補の一覧に出す
 * - 候補を選んだときは content（URL）が、打っただけのときは打った文字が onInputEntered に来る
 * - タブの結果はポップアップと同じく、開き方にかかわらずそのタブへ切り替える
 */

import type { Kind, Result } from "@/services/result/types";
import { isTabResult } from "@/services/result/types";
import type { SearchEngineValue } from "@/services/storage/types";
import type {
  DirectSearchRequest,
  Suggestion,
} from "@/services/suggestion/types";
import type {
  CreateTabRequest,
  OpenDisposition,
  UpdateTabRequest,
} from "@/services/tab/types";

/** アドレスバーに出す候補の数（既定の候補の下に並ぶ数） */
export const OMNIBOX_SUGGESTION_COUNT = 6;

/** 候補に使うカテゴリ。開く先の無い行（計算・コマンド・コピー）と最近閉じたタブは出さない */
export const OMNIBOX_CATEGORIES: Kind[] = [
  "Action.OpenUrl",
  "Tab",
  "Bookmark",
  "History",
  // Chrome のページ（chrome://settings など）。一覧は拡張の中にあり、通信しない
  "ChromePage",
];

// 結果をソースごとに数件ずつ取る（Fuse の並べ替えの後で候補の数に絞る）
const OMNIBOX_QUERY_COUNT = 24;

/**
 * 候補の説明に入れる文字を XML として安全にする
 *
 * description は XML として読まれる（`<url>`・`<dim>`・`<match>` が使える）ので、
 * `& < > " '` を文字参照にし、制御文字は空白にする（そのままだと Chrome が候補を捨てる）。
 */
export function escapeOmniboxXml(text: string): string {
  return (
    text
      // biome-ignore lint/suspicious/noControlCharactersInRegex: 制御文字を取り除くため
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;")
  );
}

/**
 * 結果一件を候補の説明にする
 * @param result - 結果
 * @param switchToTabLabel - タブの結果の前に付ける言葉（翻訳済み。例 "Switch to Tab"）
 */
export function describeResult(
  result: Result<Kind>,
  switchToTabLabel: string,
): string {
  const title = escapeOmniboxXml(result.title || result.url);
  const url = escapeOmniboxXml(result.url);
  const head = isTabResult(result)
    ? `<dim>${escapeOmniboxXml(switchToTabLabel)}:</dim> `
    : "";
  // 題名が URL そのもの（スキームなしの URL の行など）のときは URL を重ねない
  return result.title && result.title !== result.url
    ? `${head}${title} - <url>${url}</url>`
    : `${head}<url>${url}</url>`;
}

/**
 * 候補に出せる結果だけにする（開く先が http(s)・file などの URL のもの。重ねない）
 */
export function toOmniboxResults(results: Result<Kind>[]): Result<Kind>[] {
  const seen = new Set<string>();
  return results.filter((r) => {
    if (!r.url || seen.has(r.url)) return false;
    seen.add(r.url);
    return true;
  });
}

/**
 * http(s) の絶対 URL ならそのまま返す。そうでなければ null
 */
export function toHttpUrl(text: string): string | null {
  if (/\s/.test(text)) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? text : null;
  } catch {
    return null;
  }
}

/**
 * Chrome の開き方を、タブのサービスの開き方にする
 */
export function toOpenDisposition(
  disposition: `${chrome.omnibox.OnInputEnteredDisposition}`,
): OpenDisposition {
  switch (disposition) {
    case "newForegroundTab":
      return "foreground";
    case "newBackgroundTab":
      return "background";
    default:
      return "currentTab";
  }
}

export interface OmniboxDependencies {
  /** ローカルの検索（resultService.query の scope "local"） */
  queryLocal: (query: string) => Promise<Result<Kind>[]>;
  /** 有効な検索エンジン（結果が無いときの直接検索に使う） */
  getSearchEngines: () => Promise<SearchEngineValue[]>;
  /** 直接検索の行を作る（ネットワークに出ない） */
  directSearch: (request: DirectSearchRequest) => Suggestion[];
  createTab: (request: CreateTabRequest) => Promise<void>;
  updateTab: (request: UpdateTabRequest) => Promise<void>;
  setDefaultSuggestion: (description: string) => void;
  /** 翻訳した言葉 */
  t: {
    switchToTab: () => string;
    /** 結果が無いときの既定の候補（`%s` は Chrome が打った文字に置き換える） */
    noResults: () => string;
  };
  logError: (message: string, error: unknown) => void;
}

/**
 * アドレスバーの `z` キーワードのイベントを受ける関数を作る
 */
export function createOmniboxHandlers(deps: OmniboxDependencies) {
  // 最後に出した候補（content → 結果）。候補を選んだときに、どの結果か引く
  let shown = new Map<string, Result<Kind>>();
  // 古い問い合わせの答えで候補を上書きしないための番号
  let sequence = 0;

  const search = async (text: string): Promise<Result<Kind>[]> =>
    toOmniboxResults(await deps.queryLocal(text.trim()));

  const open = async (
    result: Result<Kind>,
    disposition: OpenDisposition,
  ): Promise<void> => {
    if (isTabResult(result)) {
      await deps.updateTab({
        tabId: result.data.id,
        windowId: result.data.windowId,
      });
      return;
    }
    await deps.createTab({ url: result.url, disposition });
  };

  const onInputChanged = async (
    text: string,
    suggest: (suggestions: chrome.omnibox.SuggestResult[]) => void,
  ): Promise<void> => {
    const current = ++sequence;
    if (!text.trim()) {
      shown = new Map();
      deps.setDefaultSuggestion(deps.t.noResults());
      suggest([]);
      return;
    }
    try {
      const results = await search(text);
      if (current !== sequence) return;
      const [top, ...rest] = results;
      const listed = rest.slice(0, OMNIBOX_SUGGESTION_COUNT);
      shown = new Map(
        [top, ...listed]
          .filter((r): r is Result<Kind> => r !== undefined)
          .map((r) => [r.url, r]),
      );
      const switchToTab = deps.t.switchToTab();
      deps.setDefaultSuggestion(
        top ? describeResult(top, switchToTab) : deps.t.noResults(),
      );
      suggest(
        listed.map((r) => ({
          content: r.url,
          description: describeResult(r, switchToTab),
        })),
      );
    } catch (error) {
      deps.logError("Failed to build omnibox suggestions", error);
    }
  };

  const onInputEntered = async (
    text: string,
    disposition: `${chrome.omnibox.OnInputEnteredDisposition}`,
  ): Promise<void> => {
    const openDisposition = toOpenDisposition(disposition);
    try {
      // 候補を選んだ（content の URL が来た）
      const picked = shown.get(text);
      if (picked) {
        await open(picked, openDisposition);
        return;
      }
      if (!text.trim()) return;
      // http(s) の URL そのものは開く（候補を出した後に service worker が止まって
      // shown が空になっても、選んだ候補の URL を検索してしまわないように。`z https://…` も同じ）
      const url = toHttpUrl(text.trim());
      if (url) {
        await deps.createTab({ url, disposition: openDisposition });
        return;
      }
      // 打っただけで Enter: 既定の候補（一番上の結果）を開く。取り直して今の文字に合わせる
      const [top] = await search(text);
      if (top) {
        await open(top, openDisposition);
        return;
      }
      // 何も見つからないときは、選んだ検索エンジンで検索するページを開く（ネットワークには出ない）
      const [engine] = await deps.getSearchEngines();
      const [direct] = engine
        ? deps.directSearch({ query: text.trim(), searchEngines: [engine] })
        : [];
      if (direct) {
        await deps.createTab({ url: direct.url, disposition: openDisposition });
      }
    } catch (error) {
      deps.logError("Failed to open the omnibox selection", error);
    }
  };

  return { onInputChanged, onInputEntered };
}

/**
 * 結果のサービスに渡すローカルの検索の条件
 */
export const omniboxFilters = (query: string) => ({
  query,
  count: OMNIBOX_QUERY_COUNT,
  categories: OMNIBOX_CATEGORIES,
  scope: "local" as const,
});
