import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  calculateAction,
  commandAction,
  copyAction,
  openUrlAction,
} from "./service";

describe("calculateAction", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns a calculation row with the converted unit as the result", () => {
    expect(calculateAction({ expression: "10 inch to cm" })).toEqual({
      id: "calculation-10 inch to cm",
      type: "Action.Calculation",
      title: "10 inch to cm = 25.4 cm",
      url: "https://www.google.com/search?q=10%20inch%20to%20cm",
      data: {
        expression: "10 inch to cm",
        result: "25.4 cm",
        url: "https://www.google.com/search?q=10%20inch%20to%20cm",
      },
    });
  });

  it("throws when the unit conversion cannot be evaluated", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => calculateAction({ expression: "5 things to do" })).toThrow();
  });
});

describe("openUrlAction", () => {
  it("returns an open-url row with a deterministic id", () => {
    expect(openUrlAction({ query: " github.com " })).toEqual({
      id: "open-url-https://github.com",
      type: "Action.OpenUrl",
      title: "https://github.com",
      url: "https://github.com",
      data: { input: "github.com", url: "https://github.com" },
    });
  });

  it("uses http for localhost", () => {
    expect(openUrlAction({ query: "localhost:3000" })?.url).toBe(
      "http://localhost:3000",
    );
  });

  it("returns null for a word that only looks like a domain", () => {
    expect(openUrlAction({ query: "node.js" })).toBeNull();
  });
});

describe("commandAction", () => {
  it("returns a command row without a URL and with a deterministic id", () => {
    expect(
      commandAction({ commandId: "openShortcutSettings", label: "Open" }),
    ).toEqual({
      id: "command-openShortcutSettings",
      type: "Action.Command",
      title: "Open",
      url: "",
      data: { commandId: "openShortcutSettings", label: "Open" },
    });
  });
});

describe("copyAction", () => {
  it("returns a copy row without a URL and with a deterministic id", () => {
    expect(copyAction({ value: "aGk=", label: "Base64" })).toEqual({
      id: "copy-Base64-aGk=",
      type: "Action.Copy",
      title: "Base64: aGk=",
      url: "",
      data: { value: "aGk=", label: "Base64" },
    });
  });
});
