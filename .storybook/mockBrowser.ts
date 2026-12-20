// Storybook は拡張機能の外で動くので、コンポーネントが使う chrome API を最小限だけ用意する。
// preview.ts の先頭で読み込み、stories より先に実行させる。
import messages from "../src/locales/en.json";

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
      const callback = args.at(-1);
      if (typeof callback === "function") callback(undefined);
      return Promise.resolve(undefined);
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
