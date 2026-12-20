import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runtimeService } from "./service";
import { MessageType } from "./types";

const sendMessage = vi.fn();

const stubChrome = (inIncognitoContext: boolean) =>
  vi.stubGlobal("chrome", {
    runtime: { sendMessage },
    extension: { inIncognitoContext },
  });

describe("runtimeService.recordUsage", () => {
  beforeEach(() => {
    sendMessage.mockResolvedValue({
      type: MessageType.RECORD_USAGE,
      result: true,
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    sendMessage.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends the URL to the background", async () => {
    stubChrome(false);

    await runtimeService.recordUsage({ url: "https://a.test/" });

    expect(sendMessage).toHaveBeenCalledWith({
      type: MessageType.RECORD_USAGE,
      url: "https://a.test/",
    });
  });

  it("sends nothing in an incognito context", async () => {
    stubChrome(true);

    await runtimeService.recordUsage({ url: "https://a.test/" });

    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("sends nothing for an incognito tab", async () => {
    stubChrome(false);

    await runtimeService.recordUsage({
      url: "https://a.test/",
      incognito: true,
    });

    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("does not throw when sending fails", async () => {
    stubChrome(false);
    sendMessage.mockRejectedValue(new Error("no receiver"));

    await expect(
      runtimeService.recordUsage({ url: "https://a.test/" }),
    ).resolves.toBeUndefined();
  });
});

describe("runtimeService.clearUsage", () => {
  afterEach(() => {
    sendMessage.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("resolves when the background cleared the records", async () => {
    stubChrome(false);
    sendMessage.mockResolvedValue({
      type: MessageType.CLEAR_USAGE,
      result: true,
    });

    await expect(runtimeService.clearUsage()).resolves.toBeUndefined();
    expect(sendMessage).toHaveBeenCalledWith({ type: MessageType.CLEAR_USAGE });
  });

  it("throws when the background failed to clear", async () => {
    stubChrome(false);
    sendMessage.mockResolvedValue({
      type: MessageType.CLEAR_USAGE,
      result: false,
    });

    await expect(runtimeService.clearUsage()).rejects.toThrow();
  });
});

describe("runtimeService setters", () => {
  const setters = [
    {
      name: "setTheme",
      type: MessageType.SET_THEME,
      call: () => runtimeService.setTheme("dark"),
      message: { type: MessageType.SET_THEME, theme: "dark" },
    },
    {
      name: "setViewMode",
      type: MessageType.SET_VIEW_MODE,
      call: () => runtimeService.setViewMode("sidepanel"),
      message: { type: MessageType.SET_VIEW_MODE, viewMode: "sidepanel" },
    },
    {
      name: "setSearchEngines",
      type: MessageType.SET_SEARCH_ENGINES,
      call: () => runtimeService.setSearchEngines(["google"]),
      message: { type: MessageType.SET_SEARCH_ENGINES, engines: ["google"] },
    },
    {
      name: "setSearchKeywords",
      type: MessageType.SET_SEARCH_KEYWORDS,
      call: () =>
        runtimeService.setSearchKeywords([
          { keyword: "gh", name: "GitHub", url: "https://github.com/?q=%s" },
        ]),
      message: {
        type: MessageType.SET_SEARCH_KEYWORDS,
        keywords: [
          { keyword: "gh", name: "GitHub", url: "https://github.com/?q=%s" },
        ],
      },
    },
    {
      name: "setSuggestionsEnabled",
      type: MessageType.SET_SUGGESTIONS_ENABLED,
      call: () => runtimeService.setSuggestionsEnabled(false),
      message: { type: MessageType.SET_SUGGESTIONS_ENABLED, enabled: false },
    },
    {
      name: "setEmacsBindingsEnabled",
      type: MessageType.SET_EMACS_BINDINGS_ENABLED,
      call: () => runtimeService.setEmacsBindingsEnabled(true),
      message: { type: MessageType.SET_EMACS_BINDINGS_ENABLED, enabled: true },
    },
  ];

  beforeEach(() => {
    stubChrome(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    sendMessage.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe.each(setters)("$name", ({ type, call, message }) => {
    it("resolves when the background saved the value", async () => {
      sendMessage.mockResolvedValue({ type, result: true });

      await expect(call()).resolves.toBeUndefined();
      expect(sendMessage).toHaveBeenCalledWith(message);
    });

    it("rejects when the background failed to save", async () => {
      sendMessage.mockResolvedValue({ type, result: false });

      await expect(call()).rejects.toThrow();
    });

    it("rejects when the background sent no response", async () => {
      sendMessage.mockResolvedValue(undefined);

      await expect(call()).rejects.toThrow();
    });

    it("rejects when sending the message fails", async () => {
      sendMessage.mockRejectedValue(new Error("no receiver"));

      await expect(call()).rejects.toThrow();
    });
  });
});

describe("runtimeService.runCommand", () => {
  beforeEach(() => {
    stubChrome(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    sendMessage.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends the command id to the background", async () => {
    sendMessage.mockResolvedValue({
      type: MessageType.RUN_COMMAND,
      result: true,
    });

    await runtimeService.runCommand({ commandId: "openShortcutSettings" });

    expect(sendMessage).toHaveBeenCalledWith({
      type: MessageType.RUN_COMMAND,
      commandId: "openShortcutSettings",
    });
  });

  it("sends the target tab ids with a tab command", async () => {
    sendMessage.mockResolvedValue({
      type: MessageType.RUN_COMMAND,
      result: true,
    });

    await runtimeService.runCommand({ commandId: "pin-tab", tabIds: [3, 4] });

    expect(sendMessage).toHaveBeenCalledWith({
      type: MessageType.RUN_COMMAND,
      commandId: "pin-tab",
      tabIds: [3, 4],
    });
  });

  it("rejects when the background replies with false", async () => {
    sendMessage.mockResolvedValue({
      type: MessageType.RUN_COMMAND,
      result: false,
    });

    await expect(
      runtimeService.runCommand({ commandId: "missing" }),
    ).rejects.toThrow("Failed to run command");
  });

  it("rejects when the message cannot be sent", async () => {
    sendMessage.mockRejectedValue(new Error("disconnected"));

    await expect(
      runtimeService.runCommand({ commandId: "openShortcutSettings" }),
    ).rejects.toThrow("Failed to run command");
  });
});
