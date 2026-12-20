import { describe, expect, it } from "vitest";
import en from "@/locales/en.json";
import ja from "@/locales/ja.json";
import {
  buildShortcutHelp,
  isEditableTarget,
  isHelpShortcut,
  shouldCloseHelpOnKey,
  shouldHandleHelpKey,
} from "./helper";

// テスト環境は node なので、DOM 要素は判定に使うプロパティだけを持つ物で代用する
const asTarget = (props: Partial<HTMLElement>) =>
  props as unknown as EventTarget;

const keyEvent = (
  overrides: Partial<Parameters<typeof shouldHandleHelpKey>[0]> = {},
) => ({
  key: "?",
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  isComposing: false,
  target: asTarget({ tagName: "BODY", isContentEditable: false }),
  ...overrides,
});

describe("isEditableTarget", () => {
  it.each(["INPUT", "TEXTAREA", "SELECT"])("treats %s as editable", (tag) => {
    expect(
      isEditableTarget(asTarget({ tagName: tag, isContentEditable: false })),
    ).toBe(true);
  });

  it("treats a contenteditable element as editable", () => {
    expect(
      isEditableTarget(asTarget({ tagName: "DIV", isContentEditable: true })),
    ).toBe(true);
  });

  it("does not treat other elements as editable", () => {
    expect(
      isEditableTarget(
        asTarget({ tagName: "BUTTON", isContentEditable: false }),
      ),
    ).toBe(false);
  });

  it("does not treat a missing target as editable", () => {
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe("shouldHandleHelpKey", () => {
  it("handles the help key pressed outside an input", () => {
    expect(shouldHandleHelpKey(keyEvent(), "?")).toBe(true);
  });

  it("ignores the help key typed in the search input so that it can be entered", () => {
    const event = keyEvent({
      target: asTarget({ tagName: "INPUT", isContentEditable: false }),
    });
    expect(shouldHandleHelpKey(event, "?")).toBe(false);
  });

  it("ignores the help key typed in a contenteditable element", () => {
    const event = keyEvent({
      target: asTarget({ tagName: "DIV", isContentEditable: true }),
    });
    expect(shouldHandleHelpKey(event, "?")).toBe(false);
  });

  it("ignores the help key during IME composition", () => {
    expect(shouldHandleHelpKey(keyEvent({ isComposing: true }), "?")).toBe(
      false,
    );
  });

  it.each(["ctrlKey", "metaKey", "altKey"] as const)(
    "ignores the help key pressed with %s",
    (modifier) => {
      expect(shouldHandleHelpKey(keyEvent({ [modifier]: true }), "?")).toBe(
        false,
      );
    },
  );

  it("ignores keys other than the help key", () => {
    expect(shouldHandleHelpKey(keyEvent({ key: "a" }), "?")).toBe(false);
  });
});

describe("isHelpShortcut", () => {
  const helpEvent = (
    overrides: Partial<Parameters<typeof isHelpShortcut>[0]> = {},
  ) => ({
    key: "/",
    ctrlKey: true,
    metaKey: false,
    altKey: false,
    isComposing: false,
    keyCode: 191,
    ...overrides,
  });

  it("matches Ctrl+/", () => {
    expect(isHelpShortcut(helpEvent())).toBe(true);
  });

  it("does not match / without Ctrl so that it can be typed", () => {
    expect(isHelpShortcut(helpEvent({ ctrlKey: false }))).toBe(false);
  });

  it.each(["metaKey", "altKey"] as const)(
    "does not match Ctrl+/ with %s",
    (modifier) => {
      expect(isHelpShortcut(helpEvent({ [modifier]: true }))).toBe(false);
    },
  );

  it("ignores Ctrl+/ during IME composition", () => {
    expect(isHelpShortcut(helpEvent({ isComposing: true }))).toBe(false);
    expect(isHelpShortcut(helpEvent({ keyCode: 229 }))).toBe(false);
  });
});

describe("shouldCloseHelpOnKey", () => {
  const esc = { key: "Escape", isComposing: false, keyCode: 27 };

  it("closes the help on Escape while it is shown", () => {
    expect(shouldCloseHelpOnKey(esc, true)).toBe(true);
  });

  it("leaves Escape alone when the help is hidden so the popup closes as before", () => {
    expect(shouldCloseHelpOnKey(esc, false)).toBe(false);
  });

  it("leaves Escape to the IME while composing", () => {
    expect(shouldCloseHelpOnKey({ ...esc, isComposing: true }, true)).toBe(
      false,
    );
    expect(shouldCloseHelpOnKey({ ...esc, keyCode: 229 }, true)).toBe(false);
  });

  it("ignores other keys", () => {
    expect(shouldCloseHelpOnKey({ ...esc, key: "Enter" }, true)).toBe(false);
  });
});

describe("buildShortcutHelp", () => {
  const allKeys = (options: Parameters<typeof buildShortcutHelp>[0]) =>
    buildShortcutHelp(options).flatMap((section) =>
      section.items.flatMap((item) => item.keys),
    );

  it("lists Ctrl+N / Ctrl+P only when the Emacs setting is on", () => {
    expect(allKeys({ isMac: false, emacsBindingsEnabled: true })).toContain(
      "Ctrl+N",
    );
    expect(
      allKeys({ isMac: false, emacsBindingsEnabled: false }),
    ).not.toContain("Ctrl+N");
  });

  it("uses Cmd for opening in the background on Mac and Ctrl elsewhere", () => {
    expect(allKeys({ isMac: true, emacsBindingsEnabled: false })).toContain(
      "Cmd+Enter",
    );
    expect(allKeys({ isMac: false, emacsBindingsEnabled: false })).toContain(
      "Ctrl+Enter",
    );
  });

  it("lists Cmd+arrow for first/last only on Mac", () => {
    expect(allKeys({ isMac: true, emacsBindingsEnabled: false })).toContain(
      "Cmd+↑",
    );
    expect(
      // Shift+↑ (selecting tabs) is fine everywhere; only Cmd/Ctrl/Meta+arrow is Mac only
      allKeys({ isMac: false, emacsBindingsEnabled: false }).some((key) =>
        /^(Cmd|Ctrl|Meta)\+↑/.test(key),
      ),
    ).toBe(false);
  });

  it("lists the tab action, selection and copy keys with the platform modifier", () => {
    const mac = allKeys({ isMac: true, emacsBindingsEnabled: false });
    const other = allKeys({ isMac: false, emacsBindingsEnabled: false });

    expect(mac).toEqual(
      expect.arrayContaining(["Cmd+K", "Cmd+C", "Cmd+Shift+C", "Shift+↓"]),
    );
    expect(other).toEqual(
      expect.arrayContaining(["Ctrl+K", "Ctrl+C", "Ctrl+Shift+C", "Shift+↓"]),
    );
  });

  it("does not list keys that do nothing", () => {
    const keys = allKeys({ isMac: true, emacsBindingsEnabled: true });
    for (const key of ["j", "k", "Home", "End"]) {
      expect(keys).not.toContain(key);
    }
  });

  it("lists the keys that open the help and close it", () => {
    const keys = allKeys({ isMac: false, emacsBindingsEnabled: false });
    expect(keys).toContain("Ctrl+/");
    expect(keys).toContain("Esc");
  });

  it("always lists Enter to retry a failed search", () => {
    for (const isMac of [true, false]) {
      const items = buildShortcutHelp({
        isMac,
        emacsBindingsEnabled: false,
      }).flatMap((section) => section.items);
      expect(items).toContainEqual({
        keys: ["Enter"],
        descriptionKey: "help.items.retrySearch",
      });
    }
  });

  it("builds the list from extra definitions so new keys are one entry each", () => {
    const sections = buildShortcutHelp(
      { isMac: true, emacsBindingsEnabled: false },
      [
        {
          titleKey: "help.sections.open",
          items: [
            {
              keys: (o) => [o.isMac ? "Cmd+K" : "Ctrl+K"],
              descriptionKey: "a",
            },
            { keys: ["X"], descriptionKey: "b", when: () => false },
          ],
        },
        {
          titleKey: "help.sections.general",
          items: [{ keys: ["Y"], descriptionKey: "c", when: () => false }],
        },
      ],
    );

    expect(sections).toEqual([
      {
        titleKey: "help.sections.open",
        items: [{ keys: ["Cmd+K"], descriptionKey: "a" }],
      },
    ]);
  });

  it.each([
    ["en", en],
    ["ja", ja],
  ])("has every title and description in the %s locale", (_, messages) => {
    const lookup = (key: string) =>
      key
        .split(".")
        .reduce<unknown>(
          (node, part) =>
            node && typeof node === "object"
              ? (node as Record<string, unknown>)[part]
              : undefined,
          messages,
        );
    const sections = buildShortcutHelp({
      isMac: true,
      emacsBindingsEnabled: true,
    });
    const keys = [
      "help.title",
      "help.open",
      "help.close",
      ...sections.map((section) => section.titleKey),
      ...sections.flatMap((section) =>
        section.items.map((item) => item.descriptionKey),
      ),
    ];
    for (const key of keys) {
      expect(typeof lookup(key), key).toBe("string");
    }
  });
});
