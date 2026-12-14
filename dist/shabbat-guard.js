/*! shabbat-guard v0.1.0 | MIT License */
(function () {
"use strict";
// shabbat-guard core — zero dependencies, runs in browsers, Node, Deno,
// Netlify Edge and Cloudflare Workers.
//
// Every time here is an absolute instant (milliseconds since the Unix epoch).
// Closure windows are computed from the sun at a location in Israel, so the
// visitor's own time zone and the server's time zone never matter.

const DAY_MS = 86400000;
const MINUTE_MS = 60000;

/** Locations in Israel. Pick one with `city`, or pass latitude/longitude. */
const CITIES = {
  jerusalem: { name: 'ירושלים', latitude: 31.7683, longitude: 35.2137 },
  'tel-aviv': { name: 'תל אביב', latitude: 32.0853, longitude: 34.7818 },
  'bnei-brak': { name: 'בני ברק', latitude: 32.0807, longitude: 34.8338 },
  haifa: { name: 'חיפה', latitude: 32.794, longitude: 34.9896 },
  'beer-sheva': { name: 'באר שבע', latitude: 31.2518, longitude: 34.7913 },
  ashdod: { name: 'אשדוד', latitude: 31.8044, longitude: 34.6553 },
  'petah-tikva': { name: 'פתח תקווה', latitude: 32.0871, longitude: 34.8875 },
  netanya: { name: 'נתניה', latitude: 32.3215, longitude: 34.8532 },
  'beit-shemesh': { name: 'בית שמש', latitude: 31.7497, longitude: 34.9881 },
  'modiin-illit': { name: 'מודיעין עילית', latitude: 31.9322, longitude: 35.0424 },
  elad: { name: 'אלעד', latitude: 32.0523, longitude: 34.9512 },
  tiberias: { name: 'טבריה', latitude: 32.7959, longitude: 35.531 },
  safed: { name: 'צפת', latitude: 32.9646, longitude: 35.496 },
  eilat: { name: 'אילת', latitude: 29.5577, longitude: 34.9519 },
};

const DEFAULTS = {
  city: 'jerusalem',
  /** Minutes before Friday's (or the eve of a festival's) sunset to close. */
  closeBeforeSunset: 60,
  /** Minutes after Saturday's (or the festival's) sunset to reopen. */
  openAfterSunset: 75,
  /** Also close on the festivals (one day each, as kept in Israel). */
  holidays: true,
};

function resolveOptions(options = {}) {
  const o = { ...DEFAULTS, ...stripUndefined(options) };
  let latitude = num(o.latitude);
  let longitude = num(o.longitude);
  if (latitude === undefined || longitude === undefined) {
    const city = CITIES[String(o.city).toLowerCase()];
    if (!city) throw new Error(`shabbat-guard: unknown city "${o.city}"`);
    latitude = city.latitude;
    longitude = city.longitude;
  }
  const closeBeforeSunset = num(o.closeBeforeSunset);
  const openAfterSunset = num(o.openAfterSunset);
  if (!(closeBeforeSunset >= 0) || !(openAfterSunset >= 0)) {
    throw new Error('shabbat-guard: closeBeforeSunset and openAfterSunset must be zero or more minutes');
  }
  return {
    latitude,
    longitude,
    closeBeforeSunset,
    openAfterSunset,
    holidays: o.holidays !== false && o.holidays !== 'false',
  };
}

function stripUndefined(obj) {
  const out = {};
  for (const k of Object.keys(obj)) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') out[k] = obj[k];
  return out;
}

function num(v) {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

// ---------------------------------------------------------------------------
// Sunset (sunrise equation, NOAA-style approximation; accurate to ~1 minute)
// ---------------------------------------------------------------------------

const RAD = Math.PI / 180;

/**
 * Sunset on the given UTC calendar day (days since 1970-01-01), as epoch ms.
 * Israel's sunsets fall between 14:30 and 17:00 UTC, so the UTC day and the
 * Israeli civil day are the same day.
 */
function sunsetOnDay(unixDay, latitude, longitude) {
  const n = unixDay - 10957; // days since 2000-01-01 12:00 UTC (J2000)
  const jStar = n - longitude / 360;
  const M = mod(357.5291 + 0.98560028 * jStar, 360);
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const lambda = mod(M + C + 180 + 102.9372, 360);
  const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const sinDelta = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD);
  const cosDelta = Math.cos(Math.asin(sinDelta));
  const cosOmega =
    (Math.sin(-0.833 * RAD) - Math.sin(latitude * RAD) * sinDelta) / (Math.cos(latitude * RAD) * cosDelta);
  const omega = Math.acos(cosOmega) / RAD;
  const jSet = jTransit + omega / 360;
  return Math.round((jSet - 2440587.5) * DAY_MS);
}

function mod(a, b) {
  return ((a % b) + b) % b;
}

// ---------------------------------------------------------------------------
// Hebrew calendar: only what is needed to find the festival days
// ---------------------------------------------------------------------------

const HEBREW_EPOCH_RD = -1373427; // R.D. of 1 Tishrei, year 1
const UNIX_EPOCH_RD = 719163; // R.D. of 1970-01-01

function elapsedDays(year) {
  const months = Math.floor((235 * year - 234) / 19);
  const parts = 12084 + 13753 * months;
  let days = 29 * months + Math.floor(parts / 25920);
  if (mod(3 * (days + 1), 7) < 3) days += 1;
  return days;
}

function yearLengthCorrection(year) {
  const ny0 = elapsedDays(year - 1);
  const ny1 = elapsedDays(year);
  const ny2 = elapsedDays(year + 1);
  if (ny2 - ny1 === 356) return 2;
  if (ny1 - ny0 === 382) return 1;
  return 0;
}

/** 1 Tishrei (Rosh Hashana) of the given Hebrew year, as days since 1970-01-01. */
function roshHashanaDay(hebrewYear) {
  return HEBREW_EPOCH_RD + elapsedDays(hebrewYear) + yearLengthCorrection(hebrewYear) - UNIX_EPOCH_RD;
}

// Festival days kept in Israel, as offsets from Rosh Hashana that falls in the
// same Gregorian year. Nisan to Elul has fixed month lengths (177 days from
// 1 Nisan to 1 Tishrei), so spring festivals are a fixed count of days earlier.
const FESTIVALS = [
  { offset: -163, name: 'פסח' }, // 15 Nisan
  { offset: -157, name: 'שביעי של פסח' }, // 21 Nisan
  { offset: -113, name: 'שבועות' }, // 6 Sivan
  { offset: 0, name: 'ראש השנה' }, // 1 Tishrei
  { offset: 1, name: 'ראש השנה' }, // 2 Tishrei
  { offset: 9, name: 'יום הכיפורים' }, // 10 Tishrei
  { offset: 14, name: 'סוכות' }, // 15 Tishrei
  { offset: 21, name: 'שמיני עצרת' }, // 22 Tishrei
];

const festivalCache = new Map();

function festivalsInGregorianYear(gYear) {
  let map = festivalCache.get(gYear);
  if (!map) {
    const rh = roshHashanaDay(gYear + 3761);
    map = new Map(FESTIVALS.map((f) => [rh + f.offset, f.name]));
    festivalCache.set(gYear, map);
  }
  return map;
}

/** Festival name for a day (days since 1970-01-01), or null. */
function festivalOnDay(unixDay) {
  const gYear = new Date(unixDay * DAY_MS).getUTCFullYear();
  return festivalsInGregorianYear(gYear).get(unixDay) || null;
}

/** What a day is: { shabbat, festival } or null when it is an ordinary day. */
function closedDayInfo(unixDay, holidays = true) {
  const shabbat = mod(unixDay + 4, 7) === 6; // 1970-01-01 was a Thursday
  const festival = holidays ? festivalOnDay(unixDay) : null;
  return shabbat || festival ? { shabbat, festival } : null;
}

// ---------------------------------------------------------------------------
// Closure windows
// ---------------------------------------------------------------------------

function dayWindow(unixDay, o) {
  return {
    start: sunsetOnDay(unixDay - 1, o.latitude, o.longitude) - o.closeBeforeSunset * MINUTE_MS,
    end: sunsetOnDay(unixDay, o.latitude, o.longitude) + o.openAfterSunset * MINUTE_MS,
  };
}

/** The whole closure (consecutive closed days merged) that includes `unixDay`. */
function blockAround(unixDay, o) {
  let first = unixDay;
  let last = unixDay;
  while (closedDayInfo(first - 1, o.holidays)) first--;
  while (closedDayInfo(last + 1, o.holidays)) last++;
  const days = [];
  for (let d = first; d <= last; d++) days.push({ day: d, ...closedDayInfo(d, o.holidays) });
  return {
    closesAt: dayWindow(first, o).start,
    opensAt: dayWindow(last, o).end,
    shabbat: days.some((d) => d.shabbat),
    festivals: [...new Set(days.map((d) => d.festival).filter(Boolean))],
    endsOnShabbat: days[days.length - 1].shabbat,
  };
}

/**
 * Is the site closed right now?
 *
 * @param {Date|number} [now] the instant to check (default: now)
 * @param {object} [options] see DEFAULTS and CITIES
 * @returns {{closed: true, closesAt:number, opensAt:number, shabbat:boolean, festivals:string[], endsOnShabbat:boolean}
 *         | {closed: false, nextClosure: object|null}}
 */
function getStatus(now = Date.now(), options = {}) {
  const o = options.__resolved ? options : resolveOptions(options);
  const t = typeof now === 'number' ? now : now.getTime();
  const today = Math.floor(t / DAY_MS);

  for (let d = today - 1; d <= today + 1; d++) {
    if (!closedDayInfo(d, o.holidays)) continue;
    const w = dayWindow(d, o);
    if (t >= w.start && t < w.end) {
      const block = blockAround(d, o);
      if (t >= block.closesAt && t < block.opensAt) return { closed: true, ...block };
    }
  }

  for (let d = today; d <= today + 400; d++) {
    if (!closedDayInfo(d, o.holidays)) continue;
    const block = blockAround(d, o);
    if (block.closesAt > t) return { closed: false, nextClosure: block };
    d = Math.max(d, Math.floor(block.opensAt / DAY_MS));
  }
  return { closed: false, nextClosure: null };
}

/** Same as getStatus, but resolves options once — use it when checking often. */
function createGuard(options = {}) {
  const o = { ...resolveOptions(options), __resolved: true };
  return { options: o, status: (now) => getStatus(now, o) };
}

// ---------------------------------------------------------------------------
// Hebrew text for the closed page
// ---------------------------------------------------------------------------

const TZ = 'Asia/Jerusalem';

function formatIsraelTime(ms) {
  return new Intl.DateTimeFormat('he-IL', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(
    new Date(ms),
  );
}

function formatIsraelDate(ms) {
  return new Intl.DateTimeFormat('he-IL', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(ms),
  );
}

/** Title and lines of text for a closed status. */
function describeClosure(status, texts = {}) {
  const { shabbat, festivals, endsOnShabbat, opensAt } = status;
  let title;
  if (festivals.includes('יום הכיפורים')) title = 'גמר חתימה טובה';
  else if (festivals.includes('ראש השנה')) title = shabbat ? 'שבת שלום ושנה טובה' : 'שנה טובה';
  else if (festivals.length) title = shabbat ? 'שבת שלום וחג שמח' : 'חג שמח';
  else title = 'שבת שלום';

  const what = shabbat && festivals.length ? 'בשבת ובחג' : festivals.length ? 'בחג' : 'בשבת';
  // A plain Shabbat needs no date; a festival may end on a weekday, so name it.
  const when = endsOnShabbat ? 'במוצאי שבת' : `במוצאי החג (${formatIsraelDate(opensAt)})`;
  return {
    title: texts.title || title,
    message: texts.message || `האתר סגור ${what}.`,
    reopen: `נשוב לפעילות ${when} בשעה ${formatIsraelTime(opensAt)}.`,
  };
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CLOSED_CSS = `
.sg-closed{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;
  padding:24px;background:#fbf8f1;color:#2b2a26;direction:rtl;text-align:center;
  font-family:"Frank Ruhl Libre","David Libre","Times New Roman",serif;overflow:auto}
.sg-closed *{box-sizing:border-box}
.sg-card{max-width:520px;width:100%;padding:48px 32px;border-top:3px solid #b08d3c;border-bottom:3px solid #b08d3c}
.sg-candles{display:flex;justify-content:center;gap:22px;margin-bottom:28px}
.sg-candle{width:10px;height:46px;background:#efe6d2;border-radius:2px;position:relative}
.sg-candle::before{content:"";position:absolute;left:50%;top:-20px;width:12px;height:18px;margin-left:-6px;
  background:radial-gradient(ellipse at 50% 70%,#ffd36b 0%,#f2a33a 55%,rgba(242,163,58,0) 72%);border-radius:50% 50% 45% 45%}
.sg-title{margin:0 0 18px;font-size:clamp(30px,6vw,42px);font-weight:700;color:#3d3215;letter-spacing:.5px}
.sg-site{margin:0 0 6px;font-size:15px;color:#8a7a52}
.sg-text{margin:0 0 10px;font-size:20px;line-height:1.6}
.sg-reopen{margin:18px 0 0;font-size:17px;line-height:1.6;color:#5a5340}
@media (prefers-color-scheme:dark){.sg-closed{background:#1d1b16;color:#ece6d6}.sg-title{color:#f1dfae}
  .sg-reopen{color:#c9c0a8}.sg-candle{background:#cfc5ad}}
`;

/** Inner markup of the closed screen (used by the browser overlay and the server page). */
function renderClosedMarkup(status, texts = {}) {
  const d = describeClosure(status, texts);
  const site = texts.siteName ? `<p class="sg-site">${escapeHtml(texts.siteName)}</p>` : '';
  return (
    `<div class="sg-card" role="status">` +
    `<div class="sg-candles" aria-hidden="true"><span class="sg-candle"></span><span class="sg-candle"></span></div>` +
    site +
    `<h1 class="sg-title">${escapeHtml(d.title)}</h1>` +
    `<p class="sg-text">${escapeHtml(d.message)}</p>` +
    `<p class="sg-reopen">${escapeHtml(d.reopen)}</p>` +
    `</div>`
  );
}

/** A complete HTML page for a closed status (served with HTTP 503). */
function renderClosedPage(status, texts = {}) {
  const d = describeClosure(status, texts);
  // Reload a little after reopening; the jitter spreads the load of open tabs.
  const reloadIn = Math.max(0, status.opensAt - Date.now()) + 5000;
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(texts.siteName ? `${d.title} | ${texts.siteName}` : d.title)}</title>
<style>${CLOSED_CSS}</style>
</head>
<body>
<div class="sg-closed">${renderClosedMarkup(status, texts)}</div>
<script>setTimeout(function(){location.reload()},Math.min(${reloadIn}+Math.random()*60000,2147483647));</script>
</body>
</html>`;
}

// shabbat-guard browser overlay.
//
// <script src="shabbat-guard.js" data-city="jerusalem"></script>  — as early as possible in <head>.
//
// Covers the page with a closed screen during Shabbat and festivals, and
// brings the site back on its own when they end. The visitor's clock is
// checked against the server's (the Date header), so a wrong clock or a
// visitor abroad still sees the times in Israel.
//
// This is the friendly half. A visitor who turns off JavaScript gets past it,
// so pair it with the server-side guard (src/server.js) to truly close the site.


const PREVIEW_PARAM = 'shabbat-guard-preview';
const CHECK_EVERY_MS = 30000;

const state = { guard: null, texts: {}, offset: 0, overlay: null, timer: null, preview: false };

function readScriptOptions(script) {
  if (!script) return {};
  const d = script.dataset;
  return {
    city: d.city,
    latitude: d.latitude,
    longitude: d.longitude,
    closeBeforeSunset: d.closeBeforeSunset,
    openAfterSunset: d.openAfterSunset,
    holidays: d.holidays,
    siteName: d.siteName,
    title: d.title,
    message: d.message,
    syncClock: d.syncClock,
    manual: d.manual !== undefined,
  };
}

function now() {
  return Date.now() + state.offset;
}

// The page underneath is display:none (see ensureStyle), so it can be neither
// seen, clicked nor focused. Nothing is written to its elements: frameworks
// such as React would see changed attributes as a hydration mismatch.
function ensureStyle() {
  if (document.getElementById('sg-style')) return;
  const style = document.createElement('style');
  style.id = 'sg-style';
  style.textContent =
    CLOSED_CSS +
    'html.sg-on{overflow:hidden!important}html.sg-on body>*:not(.sg-closed){display:none!important}';
  (document.head || document.documentElement).appendChild(style);
}

function show(status) {
  ensureStyle();
  document.documentElement.classList.add('sg-on');
  const mount = () => {
    if (!state.overlay) {
      state.overlay = document.createElement('div');
      state.overlay.className = 'sg-closed';
      document.body.appendChild(state.overlay);
    }
    state.overlay.innerHTML = renderClosedMarkup(status, state.texts);
  };
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });
}

function evaluate() {
  const status = state.guard.status(now());
  if (status.closed) {
    show(status);
  } else if (state.preview && status.nextClosure) {
    show({ closed: true, ...status.nextClosure });
  } else if (document.documentElement.classList.contains('sg-on')) {
    // Shabbat is over. Reload so the visitor gets the real page (the server
    // may have sent the closed page in its place). A little jitter spreads
    // the load of every open tab.
    setTimeout(() => location.reload(), Math.random() * 30000);
    clearInterval(state.timer);
  }
}

async function syncClock() {
  try {
    const sent = Date.now();
    const res = await fetch(location.href, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' });
    const received = Date.now();
    const server = Date.parse(res.headers.get('date'));
    if (!Number.isFinite(server)) return;
    const offset = server - (sent + received) / 2;
    // The Date header has 1-second precision; only correct real drift.
    if (Math.abs(offset) > 60000) {
      state.offset = offset;
      evaluate();
    }
  } catch {
    // Offline or blocked: keep the local clock.
  }
}

function init(options = {}) {
  if (state.guard) return api;
  state.guard = createGuard(options);
  state.texts = { siteName: options.siteName, title: options.title, message: options.message };
  state.preview = new URLSearchParams(location.search).has(PREVIEW_PARAM);
  evaluate();
  state.timer = setInterval(evaluate, CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && evaluate());
  if (options.syncClock !== false && options.syncClock !== 'false') syncClock();
  return api;
}

function status(at) {
  return state.guard ? state.guard.status(at ?? now()) : getStatus(at ?? Date.now());
}

const api = { init, status, getStatus, CITIES };

if (typeof window !== 'undefined') {
  window.ShabbatGuard = api;
  // Next.js and other loaders may insert the tag themselves; find it by name then.
  const script = document.currentScript || document.querySelector('script[src$="shabbat-guard.js"]');
  const opts = readScriptOptions(script);
  if (!opts.manual) init(opts);
}

})();
