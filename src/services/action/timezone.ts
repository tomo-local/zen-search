/**
 * 時差の換算(#340)
 *
 * - タイムゾーンの略号と都市の一覧は手元に持ち、IANA のタイムゾーンに直す
 * - 換算は Intl.DateTimeFormat だけで行い、外部と通信しない(夏時間も IANA のとおり)
 * - mathjs を読み込まない(intent.ts から使うため)
 */

/** [表示名, IANA のタイムゾーン, 別名...]。表示名と別名は大文字小文字を区別しない */
type ZoneEntry = readonly [string, string, ...string[]];

/**
 * 略号。夏時間のある地域は、標準時の略号でも夏時間の略号でも同じ地域にする
 * (夏に `PST` と打っても、その日の太平洋時間 = PDT で換算する)。
 * 重なる略号は、よく使うほうにした(CST は米国中部、IST はインド)。
 */
const ABBREVIATIONS: readonly ZoneEntry[] = [
  ["UTC", "UTC", "gmt"],
  ["JST", "Asia/Tokyo"],
  ["KST", "Asia/Seoul"],
  ["HKT", "Asia/Hong_Kong"],
  ["SGT", "Asia/Singapore"],
  ["ICT", "Asia/Bangkok"],
  ["WIB", "Asia/Jakarta"],
  ["PHT", "Asia/Manila"],
  ["IST", "Asia/Kolkata"],
  ["MSK", "Europe/Moscow"],
  ["BST", "Europe/London"],
  ["CET", "Europe/Paris", "cest"],
  ["EET", "Europe/Athens", "eest"],
  ["AEST", "Australia/Sydney", "aedt"],
  ["ACST", "Australia/Adelaide", "acdt"],
  ["AWST", "Australia/Perth"],
  ["NZST", "Pacific/Auckland", "nzdt"],
  ["EST", "America/New_York", "edt", "et"],
  ["CST", "America/Chicago", "cdt", "ct"],
  ["MST", "America/Denver", "mdt", "mt"],
  ["PST", "America/Los_Angeles", "pdt", "pt"],
  ["AKST", "America/Anchorage", "akdt"],
  ["HST", "Pacific/Honolulu"],
  ["BRT", "America/Sao_Paulo"],
  ["ART", "America/Argentina/Buenos_Aires"],
];

/** 都市 */
const CITIES: readonly ZoneEntry[] = [
  ["Tokyo", "Asia/Tokyo"],
  ["Osaka", "Asia/Tokyo"],
  ["Seoul", "Asia/Seoul"],
  ["Beijing", "Asia/Shanghai"],
  ["Shanghai", "Asia/Shanghai"],
  ["Hong Kong", "Asia/Hong_Kong"],
  ["Taipei", "Asia/Taipei"],
  ["Singapore", "Asia/Singapore"],
  ["Bangkok", "Asia/Bangkok"],
  ["Ho Chi Minh City", "Asia/Ho_Chi_Minh", "saigon", "hanoi"],
  ["Jakarta", "Asia/Jakarta"],
  ["Manila", "Asia/Manila"],
  ["Kuala Lumpur", "Asia/Kuala_Lumpur"],
  ["Delhi", "Asia/Kolkata", "new delhi", "mumbai", "bangalore", "kolkata"],
  ["Dubai", "Asia/Dubai"],
  ["Istanbul", "Europe/Istanbul"],
  ["Moscow", "Europe/Moscow"],
  ["London", "Europe/London"],
  ["Dublin", "Europe/Dublin"],
  ["Lisbon", "Europe/Lisbon"],
  ["Paris", "Europe/Paris"],
  ["Berlin", "Europe/Berlin"],
  ["Madrid", "Europe/Madrid"],
  ["Rome", "Europe/Rome"],
  ["Amsterdam", "Europe/Amsterdam"],
  ["Brussels", "Europe/Brussels"],
  ["Zurich", "Europe/Zurich"],
  ["Vienna", "Europe/Vienna"],
  ["Stockholm", "Europe/Stockholm"],
  ["Oslo", "Europe/Oslo"],
  ["Copenhagen", "Europe/Copenhagen"],
  ["Helsinki", "Europe/Helsinki"],
  ["Warsaw", "Europe/Warsaw"],
  ["Athens", "Europe/Athens"],
  ["Cairo", "Africa/Cairo"],
  ["Johannesburg", "Africa/Johannesburg"],
  ["Nairobi", "Africa/Nairobi"],
  ["Lagos", "Africa/Lagos"],
  ["Sydney", "Australia/Sydney"],
  ["Melbourne", "Australia/Melbourne"],
  ["Brisbane", "Australia/Brisbane"],
  ["Perth", "Australia/Perth"],
  ["Auckland", "Pacific/Auckland"],
  ["Honolulu", "Pacific/Honolulu", "hawaii"],
  ["Anchorage", "America/Anchorage"],
  ["Los Angeles", "America/Los_Angeles", "la"],
  ["San Francisco", "America/Los_Angeles", "sf"],
  ["Seattle", "America/Los_Angeles"],
  ["Vancouver", "America/Vancouver"],
  ["Denver", "America/Denver"],
  ["Phoenix", "America/Phoenix"],
  ["Chicago", "America/Chicago"],
  ["Dallas", "America/Chicago"],
  ["Mexico City", "America/Mexico_City"],
  ["New York", "America/New_York", "nyc", "ny"],
  ["Boston", "America/New_York"],
  ["Washington", "America/New_York", "washington dc", "dc"],
  ["Toronto", "America/Toronto"],
  ["Sao Paulo", "America/Sao_Paulo", "são paulo"],
  ["Buenos Aires", "America/Argentina/Buenos_Aires"],
];

type ResolvedZone = { timeZone: string; label: string };

/** 小文字にし、続いた空白を一つにする */
const normalizeName = (name: string): string =>
  name.trim().toLowerCase().replace(/\s+/g, " ");

const ZONE_TABLE: ReadonlyMap<string, ResolvedZone> = new Map(
  [...ABBREVIATIONS, ...CITIES].flatMap(([label, timeZone, ...aliases]) =>
    [label, ...aliases].map(
      (name) => [normalizeName(name), { timeZone, label }] as const,
    ),
  ),
);

/** IANA の名前("Asia/Tokyo")を、Intl が知っていれば正しい綴りで返す */
const resolveIanaName = (name: string): string | null => {
  if (!name.includes("/")) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: name,
    }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
};

/**
 * 入力された名前(略号・都市・IANA の名前)を IANA のタイムゾーンと表示名に直す
 * @param name - 例 "JST"・"new york"・"Europe/London"
 * @returns 知らない名前なら null
 */
export const resolveTimeZone = (name: string): ResolvedZone | null => {
  const entry = ZONE_TABLE.get(normalizeName(name));
  if (entry) return entry;
  const timeZone = resolveIanaName(name.trim());
  return timeZone ? { timeZone, label: timeZone } : null;
};

/** 既知のタイムゾーン・都市か(parseQueryIntent の isKnownTimeZone に渡す) */
export const isKnownTimeZone = (name: string): boolean =>
  resolveTimeZone(name) !== null;

export type Clock = "now" | { hour: number; minute: number };

const CLOCK = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i;

/**
 * 時刻の文字("now"・"10"・"10:30"・"3pm"・"12:15 am")を読む
 * @returns 時刻として読めなければ null(25 時・13pm など)
 */
export const parseClock = (time: string): Clock | null => {
  const text = time.trim().toLowerCase();
  if (text === "now") return "now";
  const match = CLOCK.exec(text);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = match[3];
  if (minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (meridiem === "pm" ? 12 : 0);
  } else if (hour > 23) {
    return null;
  }
  return { hour, minute };
};

type WallTime = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const pad = (n: number, length = 2): string => String(n).padStart(length, "0");

/** その瞬間の、そのタイムゾーンでの日付と時刻 */
export const toWallTime = (instant: number, timeZone: string): WallTime => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
};

/** その瞬間の、そのタイムゾーンの UTC からのずれ(ミリ秒) */
const offsetOf = (instant: number, timeZone: string): number => {
  const wall = toWallTime(instant, timeZone);
  const asUtc = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
  );
  return asUtc - Math.floor(instant / 1000) * 1000;
};

/**
 * そのタイムゾーンの日付と時刻を、瞬間(エポックミリ秒)に直す。
 * 夏時間の切り替えの前後でずれが変わるので、ずれを二度求める。
 */
export const fromWallTime = (
  wall: Omit<WallTime, "second">,
  timeZone: string,
): number => {
  const guess = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
  );
  const first = guess - offsetOf(guess, timeZone);
  return guess - offsetOf(first, timeZone);
};

/** "GMT+9"・"GMT-7"・"GMT"(UTC。ICU によっては "GMT+0" になるので揃える) */
const offsetLabel = (instant: number, timeZone: string): string => {
  const label =
    new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(instant)
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  return label === "GMT+0" ? "GMT" : label;
};

/**
 * 瞬間を、そのタイムゾーンで "2026-12-21 22:00 GMT-8" の形にする
 * @param withSeconds - 秒も出す("2026-12-21 22:00:05 GMT-8")
 */
export const formatInstant = (
  instant: number,
  timeZone: string,
  withSeconds = false,
): string => {
  const w = toWallTime(instant, timeZone);
  const date = `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`;
  const time = `${pad(w.hour)}:${pad(w.minute)}${withSeconds ? `:${pad(w.second)}` : ""}`;
  return `${date} ${time} ${offsetLabel(instant, timeZone)}`;
};

/** この端末のタイムゾーン */
export const getLocalTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

export type TimeZoneConversion = {
  /** 換算先の表示名(例 "PST"・"New York") */
  label: string;
  /** 換算した日時(例 "2026-12-21 22:00 GMT-8") */
  value: string;
};

/**
 * 時刻をほかのタイムゾーンに換算する
 *
 * 時刻だけの入力("3pm JST")は、元のタイムゾーンでの今日の日付として扱う。
 * @param request.time - "now"・"3pm"・"10:00" など
 * @param request.from - 元のタイムゾーン。null ならこの端末のタイムゾーン
 * @param request.to - 換算先のタイムゾーン
 * @param env.now - 今の時刻(エポックミリ秒)
 * @param env.localTimeZone - この端末のタイムゾーン
 * @returns 換算できなければ null
 */
export const convertTimeZone = (
  request: { time: string; from: string | null; to: string },
  env: { now: number; localTimeZone: string },
): TimeZoneConversion | null => {
  const clock = parseClock(request.time);
  const target = resolveTimeZone(request.to);
  const source = request.from
    ? resolveTimeZone(request.from)?.timeZone
    : env.localTimeZone;
  if (!clock || !target || !source) return null;

  let instant = env.now;
  if (clock !== "now") {
    const today = toWallTime(env.now, source);
    instant = fromWallTime({ ...today, ...clock }, source);
  }
  return {
    label: target.label,
    value: formatInstant(instant, target.timeZone),
  };
};
