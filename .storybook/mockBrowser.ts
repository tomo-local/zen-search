// Storybook は拡張機能の外で動くので、コンポーネントが使う chrome API を最小限だけ用意する。
// preview.ts の先頭で読み込み、stories より先に実行させる。
import messages from "../src/locales/en.json";
import {
  getDefaultSearchEngines,
  getDefaultTheme,
  getDefaultViewMode,
} from "../src/services/storage/helper";

type Nested = { [key: string]: string | Nested };

const flatten = (obj: Nested, prefix: string[] = []): [string, string][] =>
  Object.entries(obj).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[[...prefix, key].join("_"), value] as [string, string]]
      : flatten(value, [...prefix, key]),
  );

const flatMessages = new Map(flatten(messages as Nested));

const createEvent = () => ({
  addListener: () => {},
  removeListener: () => {},
  hasListener: () => false,
});

const store: Record<string, unknown> = {};

const storageArea = {
  get: (
    keys?: string | string[] | null,
    callback?: (items: Record<string, unknown>) => void,
  ) => {
    const names = keys == null ? Object.keys(store) : [keys].flat();
    const items = Object.fromEntries(
      names.filter((name) => name in store).map((name) => [name, store[name]]),
    );
    callback?.(items);
    return Promise.resolve(items);
  },
  set: (items: Record<string, unknown>, callback?: () => void) => {
    Object.assign(store, items);
    callback?.();
    return Promise.resolve();
  },
};

// background の代わりに、設定を読むメッセージへ既定値で応答する。
// 応答の形は background の sendResponse と同じ { type, result }。
const defaultResults: Record<string, () => unknown> = {
  GET_THEME: getDefaultTheme,
  GET_VIEW_MODE: getDefaultViewMode,
  GET_SEARCH_ENGINES: getDefaultSearchEngines,
};

const respond = (message: unknown) => {
  const type =
    typeof message === "object" && message !== null && "type" in message
      ? String((message as { type: unknown }).type)
      : "";
  const result = defaultResults[type];
  return result ? { type, result: result() } : undefined;
};

const mock = {
  i18n: {
    getMessage: (key: string, substitutions?: string | string[]) => {
      const subs = substitutions == null ? [] : [substitutions].flat();
      return (flatMessages.get(key) ?? "").replace(
        /\$(\d)/g,
        (_, index: string) => subs[Number(index) - 1] ?? "",
      );
    },
    getUILanguage: () => "en",
  },
  runtime: {
    id: "storybook",
    lastError: undefined,
    onMessage: createEvent(),
    sendMessage: (...args: unknown[]) => {
      const response = respond(args[0]);
      const callback = args.at(-1);
      if (typeof callback === "function") callback(response);
      return Promise.resolve(response);
    },
  },
  storage: {
    sync: storageArea,
    local: storageArea,
    onChanged: createEvent(),
  },
};

Object.assign(globalThis, {
  chrome: { ...(globalThis as { chrome?: object }).chrome, ...mock },
});
