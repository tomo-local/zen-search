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
