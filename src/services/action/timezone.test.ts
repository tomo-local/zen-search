import { describe, expect, it } from "vitest";
import {
  convertTimeZone,
  formatInstant,
  fromWallTime,
  isKnownTimeZone,
  parseClock,
  resolveTimeZone,
} from "./timezone";

// 冬(米国は標準時)と夏(米国・英国は夏時間)の、UTC の正午
const WINTER_NOON_UTC = Date.UTC(2026, 11, 21, 12, 0);
const SUMMER_NOON_UTC = Date.UTC(2026, 6, 1, 12, 0);

describe("resolveTimeZone", () => {
  it.each([
    ["JST", "Asia/Tokyo", "JST"],
    ["jst", "Asia/Tokyo", "JST"],
    ["PDT", "America/Los_Angeles", "PST"],
    ["tokyo", "Asia/Tokyo", "Tokyo"],
    ["new york", "America/New_York", "New York"],
    ["New   York", "America/New_York", "New York"],
    ["NYC", "America/New_York", "New York"],
    ["london", "Europe/London", "London"],
    ["GMT", "UTC", "UTC"],
    ["Europe/Paris", "Europe/Paris", "Europe/Paris"],
    ["asia/tokyo", "Asia/Tokyo", "Asia/Tokyo"],
  ])("resolves %j to %s", (name, timeZone, label) => {
    expect(resolveTimeZone(name)).toEqual({ timeZone, label });
  });

  it.each(["atlantis", "inch", "cm", "hours", "Mars/Olympus", "", "in"])(
    "does not know %j",
    (name) => {
      expect(resolveTimeZone(name)).toBeNull();
      expect(isKnownTimeZone(name)).toBe(false);
    },
  );
});

describe("parseClock", () => {
  it.each([
    ["now", "now"],
    ["NOW", "now"],
    ["10", { hour: 10, minute: 0 }],
    ["0:05", { hour: 0, minute: 5 }],
    ["23:59", { hour: 23, minute: 59 }],
    ["3pm", { hour: 15, minute: 0 }],
    ["3:30 PM", { hour: 15, minute: 30 }],
    ["12am", { hour: 0, minute: 0 }],
    ["12pm", { hour: 12, minute: 0 }],
  ])("reads %j", (time, expected) => {
    expect(parseClock(time)).toEqual(expected);
  });

  it.each(["24", "25:00", "10:60", "0am", "13pm", "noon", "1:5"])(
    "rejects %j",
    (time) => {
      expect(parseClock(time)).toBeNull();
    },
  );
});

describe("fromWallTime", () => {
  it("converts a wall time in a zone to the instant", () => {
    expect(
      fromWallTime(
        { year: 2026, month: 12, day: 21, hour: 15, minute: 0 },
        "Asia/Tokyo",
      ),
    ).toBe(Date.UTC(2026, 11, 21, 6, 0));
  });

  it("uses daylight saving time in summer", () => {
    expect(
      fromWallTime(
        { year: 2026, month: 7, day: 1, hour: 9, minute: 0 },
        "America/New_York",
      ),
    ).toBe(Date.UTC(2026, 6, 1, 13, 0));
  });

  it("handles the day daylight saving time starts", () => {
    // 2026-03-08 の米国東部は 2 時に 3 時へ進む。10 時は夏時間(UTC-4)
    expect(
      fromWallTime(
        { year: 2026, month: 3, day: 8, hour: 10, minute: 0 },
        "America/New_York",
      ),
    ).toBe(Date.UTC(2026, 2, 8, 14, 0));
  });
});

describe("formatInstant", () => {
  it("formats the date, time and UTC offset in the zone", () => {
    expect(formatInstant(WINTER_NOON_UTC, "Asia/Tokyo")).toBe(
      "2026-12-21 21:00 GMT+9",
    );
    expect(formatInstant(WINTER_NOON_UTC, "UTC", true)).toBe(
      "2026-12-21 12:00:00 GMT",
    );
    expect(formatInstant(WINTER_NOON_UTC, "Asia/Kolkata")).toBe(
      "2026-12-21 17:30 GMT+5:30",
    );
  });
});

describe("convertTimeZone", () => {
  const winter = { now: WINTER_NOON_UTC, localTimeZone: "Asia/Tokyo" };
  const summer = { now: SUMMER_NOON_UTC, localTimeZone: "Asia/Tokyo" };

  it("converts 3pm JST to Pacific time on the same day in Tokyo", () => {
    expect(
      convertTimeZone({ time: "3pm", from: "JST", to: "PST" }, winter),
    ).toEqual({ label: "PST", value: "2026-12-20 22:00 GMT-8" });
  });

  it("applies daylight saving time even when the standard abbreviation is typed", () => {
    expect(
      convertTimeZone({ time: "3pm", from: "JST", to: "PST" }, summer),
    ).toEqual({ label: "PST", value: "2026-06-30 23:00 GMT-7" });
  });

  it("converts between multi-word cities", () => {
    expect(
      convertTimeZone({ time: "10:00", from: "tokyo", to: "new york" }, winter),
    ).toEqual({ label: "New York", value: "2026-12-20 20:00 GMT-5" });
    expect(
      convertTimeZone({ time: "10:00", from: "tokyo", to: "new york" }, summer),
    ).toEqual({ label: "New York", value: "2026-06-30 21:00 GMT-4" });
  });

  it("shows the current time in the target zone for now", () => {
    expect(
      convertTimeZone({ time: "now", from: null, to: "london" }, winter),
    ).toEqual({ label: "London", value: "2026-12-21 12:00 GMT" });
    expect(
      convertTimeZone({ time: "now", from: null, to: "london" }, summer),
    ).toEqual({ label: "London", value: "2026-07-01 13:00 GMT+1" });
  });

  it("uses the local time zone when the source is omitted", () => {
    expect(
      convertTimeZone({ time: "9am", from: null, to: "UTC" }, winter),
    ).toEqual({ label: "UTC", value: "2026-12-21 00:00 GMT" });
  });

  it("returns null for an unknown zone or an invalid time", () => {
    expect(
      convertTimeZone({ time: "10", from: "JST", to: "atlantis" }, winter),
    ).toBeNull();
    expect(
      convertTimeZone({ time: "10", from: "atlantis", to: "JST" }, winter),
    ).toBeNull();
    expect(
      convertTimeZone({ time: "25", from: "JST", to: "PST" }, winter),
    ).toBeNull();
  });
});
