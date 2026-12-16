// Types for bein-hashmashot (src/core.js).

/** A city in Israel the times can be computed for. */
export type City =
  | 'jerusalem'
  | 'tel-aviv'
  | 'bnei-brak'
  | 'haifa'
  | 'beer-sheva'
  | 'ashdod'
  | 'petah-tikva'
  | 'netanya'
  | 'beit-shemesh'
  | 'modiin-illit'
  | 'elad'
  | 'tiberias'
  | 'safed'
  | 'eilat';

export interface Options {
  /** City the sunset is computed for. Default: 'jerusalem'. */
  city?: City | (string & {});
  /** Exact location in Israel instead of `city`; give both. */
  latitude?: number | string;
  longitude?: number | string;
  /** Minutes before sunset on Friday / a festival eve to close (0-720). Default: 60. */
  closeBeforeSunset?: number | string;
  /** Minutes after sunset on Saturday / the festival to reopen (0-720). Default: 75. */
  openAfterSunset?: number | string;
  /** Also close on the festivals kept in Israel. Default: true. */
  holidays?: boolean | 'true' | 'false';
}

export interface Closure {
  /** When the closure starts, epoch milliseconds. */
  closesAt: number;
  /** When the site opens again, epoch milliseconds. */
  opensAt: number;
  /** The closure includes Shabbat. */
  shabbat: boolean;
  /** Hebrew names of the festivals in the closure, e.g. ['ראש השנה']. */
  festivals: string[];
  /** The closure ends on Saturday night (not after a festival). */
  endsOnShabbat: boolean;
}

export type Status = ({ closed: true } & Closure) | { closed: false; nextClosure: Closure | null };

export interface Texts {
  /** Shown at the bottom of the closed screen. */
  siteName?: string;
  /** Replaces the heading ("שבת שלום", "חג שמח"...). */
  title?: string;
  /** Replaces the line under the heading. */
  message?: string;
  /** false: no web font; a URL: your own font stylesheet. Default: Bona Nova from Google Fonts. */
  fonts?: boolean | string;
}

export const CITIES: Record<City, { name: string; latitude: number; longitude: number }>;
export const DEFAULTS: Required<Pick<Options, 'city' | 'closeBeforeSunset' | 'openAfterSunset' | 'holidays'>>;

/** Is the site closed at `now`? Every time is an absolute instant; time zones never matter. */
export function getStatus(now?: Date | number, options?: Options): Status;

/** Resolves the options once, for checking often. */
export function createGuard(options?: Options): { options: object; status(now?: Date | number): Status };

export function resolveOptions(options?: Options): {
  latitude: number;
  longitude: number;
  closeBeforeSunset: number;
  openAfterSunset: number;
  holidays: boolean;
};

/** Sunset on a UTC calendar day (days since 1970-01-01), epoch milliseconds. */
export function sunsetOnDay(unixDay: number, latitude: number, longitude: number): number;
/** 1 Tishrei of a Hebrew year, as days since 1970-01-01. */
export function roshHashanaDay(hebrewYear: number): number;
/** Hebrew name of the festival on a day (days since 1970-01-01), or null. */
export function festivalOnDay(unixDay: number): string | null;
export function closedDayInfo(unixDay: number, holidays?: boolean): { shabbat: boolean; festival: string | null } | null;

/** "HH:MM" in Israel time. */
export function formatIsraelTime(ms: number): string;
/** "יום ראשון, 13 בספטמבר" in Israel time. */
export function formatIsraelDate(ms: number): string;

export function describeClosure(
  status: Closure,
  texts?: Texts,
): { title: string; message: string; reopenWhen: string; reopenDate: string | null; reopenTime: string; reopen: string };

export const FONT_CSS_URL: string;
export function fontUrl(texts?: Texts): string | null;
/** The closed screen's CSS. */
export const CLOSED_CSS: string;
/** The closed screen's element, as HTML. */
export function renderClosedMarkup(status: Closure, texts?: Texts): string;
/** A complete HTML page for a closed status (served with HTTP 503). */
export function renderClosedPage(status: Closure, texts?: Texts): string;
