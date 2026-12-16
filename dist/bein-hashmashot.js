/*! bein-hashmashot v0.1.2 | MIT License */
(function () {
"use strict";
// bein-hashmashot core — zero dependencies, runs in browsers, Node, Deno,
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
  if ((latitude === undefined) !== (longitude === undefined)) {
    throw new Error('bein-hashmashot: give both latitude and longitude, or neither');
  }
  if (latitude !== undefined && !(latitude >= 29 && latitude <= 34 && longitude >= 34 && longitude <= 36)) {
    // The calculation and the texts are for Israel; far from it the sun may not set at all.
    throw new Error('bein-hashmashot: latitude/longitude must be in Israel (29-34 N, 34-36 E)');
  }
  if (latitude === undefined) {
    const city = CITIES[String(o.city).toLowerCase()];
    if (!city) throw new Error(`bein-hashmashot: unknown city "${o.city}"`);
    latitude = city.latitude;
    longitude = city.longitude;
  }
  const closeBeforeSunset = num(o.closeBeforeSunset);
  const openAfterSunset = num(o.openAfterSunset);
  if (!(closeBeforeSunset >= 0 && closeBeforeSunset <= 720) || !(openAfterSunset >= 0 && openAfterSunset <= 720)) {
    throw new Error('bein-hashmashot: closeBeforeSunset and openAfterSunset must be 0 to 720 minutes');
  }
  return {
    latitude,
    longitude,
    closeBeforeSunset,
    openAfterSunset,
    holidays: ![false, 'false', 0, '0'].includes(o.holidays),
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
  const reopenDate = endsOnShabbat ? null : formatIsraelDate(opensAt);
  const reopenWhen = endsOnShabbat ? 'במוצאי שבת' : `במוצאי החג, ${reopenDate},`;
  const reopenTime = formatIsraelTime(opensAt);
  return {
    title: texts.title || title,
    message: texts.message || `האתר סגור ${what}.`,
    reopenWhen,
    reopenDate,
    reopenTime,
    reopen: `נשוב לפעילות ${reopenWhen} בשעה ${reopenTime}.`,
  };
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Bona Nova — a literary serif with a full Hebrew set. Loaded only while the
 * closed screen is shown. Pass `fonts: false` to load nothing (the screen then
 * uses the visitor's own Hebrew serif), or a URL of your own stylesheet.
 */
const FONT_CSS_URL = 'https://fonts.googleapis.com/css2?family=Bona+Nova:wght@400;700&display=swap';

function fontUrl(texts = {}) {
  if (texts.fonts === false || texts.fonts === 'false') return null;
  return typeof texts.fonts === 'string' && /^https?:\/\//.test(texts.fonts) ? texts.fonts : FONT_CSS_URL;
}

// The sky at the start of Shabbat: deep blue above, the last warm light low on
// the horizon. Three stars come out one after another — three stars mark the
// end of Shabbat, which is when the site opens again.
const CLOSED_CSS = `
.bh-closed{all:initial;position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;
  overflow:auto;box-sizing:border-box;padding:max(28px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom));
  direction:rtl;text-align:center;color:#F4EFE4;-webkit-font-smoothing:antialiased;font-variant-numeric:lining-nums;
  font-family:"Bona Nova","Frank Ruhl Libre","David Libre",David,"Times New Roman",serif;
  background:#1A2042 linear-gradient(180deg,#141A38 0%,#1F2750 38%,#3A3A68 64%,#6E5878 82%,#A9737A 94%,#C98C76 100%)}
.bh-closed *{box-sizing:border-box}
.bh-sky{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.bh-sky::after{content:"";position:absolute;inset:auto -20% -30% -20%;height:55%;
  background:radial-gradient(ellipse at 50% 100%,rgba(240,176,112,.45) 0%,rgba(240,176,112,0) 65%)}
.bh-star{position:absolute;fill:#F7E2AE;filter:drop-shadow(0 0 10px rgba(247,226,174,.8));opacity:0;
  animation:bh-appear 1.4s cubic-bezier(.2,.7,.2,1) forwards}
.bh-s1{width:clamp(26px,3.4vw,40px);height:clamp(26px,3.4vw,40px);top:13%;right:22%;animation-delay:.4s}
.bh-s2{width:clamp(16px,2vw,24px);height:clamp(16px,2vw,24px);top:24%;left:17%;animation-delay:1.3s}
.bh-s3{width:clamp(20px,2.6vw,30px);height:clamp(20px,2.6vw,30px);top:7%;left:42%;animation-delay:2.2s}
@keyframes bh-appear{from{opacity:0;transform:scale(.3) rotate(-30deg)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.bh-star{animation:none;opacity:1}}
.bh-body{position:relative;margin:auto 0;max-width:34rem;padding-top:9vh}
.bh-title{margin:0 0 .4em;font-weight:700;font-size:clamp(52px,12vw,104px);line-height:1.05;color:#FBF6EA;text-wrap:balance}
.bh-text{margin:0;font-weight:400;font-size:clamp(20px,2.4vw,26px);line-height:1.6}
.bh-reopen{margin:.5em 0 0;font-weight:400;font-size:clamp(17px,1.9vw,21px);line-height:1.7;color:#D3CFE3;text-wrap:balance}
.bh-nb{white-space:nowrap}
.bh-time{color:#F7E2AE;font-weight:700;font-variant-numeric:lining-nums tabular-nums;white-space:nowrap}
.bh-site{position:relative;margin:40px 0 0;font-weight:400;font-size:15px;line-height:1.4;color:#FBF6EA;opacity:.85}
`;

const STAR = (n) =>
  `<svg class="bh-star bh-s${n}" viewBox="0 0 24 24"><path d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z"/></svg>`;

/** The closed screen's element (used by the browser overlay and the server page). */
function renderClosedMarkup(status, texts = {}) {
  const d = describeClosure(status, texts);
  const site = texts.siteName ? `<p class="bh-site">${escapeHtml(texts.siteName)}</p>` : '';
  return (
    `<div class="bh-closed" dir="rtl" lang="he">` +
    `<div class="bh-sky" aria-hidden="true">${STAR(1)}${STAR(2)}${STAR(3)}</div>` +
    `<div class="bh-body" role="status">` +
    `<h1 class="bh-title">${escapeHtml(d.title)}</h1>` +
    `<p class="bh-text">${escapeHtml(d.message)}</p>` +
    `<p class="bh-reopen">נשוב לפעילות ${
      d.reopenDate ? `במוצאי החג, <span class="bh-nb">${escapeHtml(d.reopenDate)}</span>,` : escapeHtml(d.reopenWhen)
    } בשעה <span class="bh-time">${escapeHtml(d.reopenTime)}</span>.</p>` +
    `</div>` +
    site +
    `</div>`
  );
}

/** A complete HTML page for a closed status (served with HTTP 503). */
function renderClosedPage(status, texts = {}) {
  const d = describeClosure(status, texts);
  const font = fontUrl(texts);
  // Reload a little after reopening; the jitter spreads the load of open tabs.
  const reloadIn = Math.max(0, status.opensAt - Date.now()) + 5000;
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#141A38">
<title>${escapeHtml(texts.siteName ? `${d.title} | ${texts.siteName}` : d.title)}</title>
${font ? `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="${escapeHtml(font)}">\n` : ''}<style>html,body{margin:0;background:#141A38}${CLOSED_CSS}</style>
</head>
<body>
${renderClosedMarkup(status, texts)}
<script>(function(){
// Reopen by the wall clock, not one long timer: timers stall while a laptop
// sleeps or a phone suspends the tab. A little jitter spreads the load.
var at=Date.now()+${reloadIn}+Math.random()*60000;
function check(){if(Date.now()>=at)location.reload()}
setInterval(check,30000);
document.addEventListener('visibilitychange',check);
addEventListener('pageshow',check);
addEventListener('focus',check);
})();</script>
</body>
</html>`;
}

// bein-hashmashot browser overlay.
//
// <script src="bein-hashmashot.js" data-city="jerusalem"></script>  — as early as possible in <head>.
//
// Website builders that strip data- attributes can set the options in a
// global before the script instead:
//   <script>window.BeinHashmashotConfig = { city: 'haifa', siteName: '...' }</script>
//
// Covers the page with a closed screen during Shabbat and festivals, and
// brings the site back on its own when they end. The visitor's clock is
// checked against the server's (the Date header), so a wrong clock or a
// visitor abroad still sees the times in Israel.
//
// This is the friendly half. A visitor who turns off JavaScript gets past it,
// so pair it with the server-side guard (src/server.js) to truly close the site.


const PREVIEW_PARAM = 'bein-hashmashot-preview';
const CHECK_EVERY_MS = 30000;

const state = { guard: null, texts: {}, offset: 0, overlay: null, markup: null, timer: null, preview: false, reloading: false };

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
    fonts: d.fonts,
    syncClock: d.syncClock,
    syncUrl: d.syncUrl,
    manual: d.manual !== undefined,
  };
}

function now() {
  return Date.now() + state.offset;
}

// The page underneath is display:none, so it can be neither seen, clicked nor
// focused. Nothing is written to its elements: frameworks such as React would
// see changed attributes as a hydration mismatch.
const HOST_ID = 'bein-hashmashot';

function ensureDocumentStyle() {
  if (document.getElementById('bh-style')) return;
  const style = document.createElement('style');
  style.id = 'bh-style';
  style.textContent =
    'html.bh-on{overflow:hidden!important}' +
    `html.bh-on body>*:not(#${HOST_ID}){display:none!important}` +
    // The closed screen shows only while html has bh-on, whatever else happens.
    `#${HOST_ID}{display:none!important}` +
    `html.bh-on #${HOST_ID}{all:initial;position:fixed;inset:0;z-index:2147483647;display:block!important}`;
  (document.head || document.documentElement).appendChild(style);
  // Fonts have to be loaded by the document; the shadow root then uses them.
  const href = fontUrl(state.texts);
  if (href) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    (document.head || document.documentElement).appendChild(link);
  }
}

function show(status) {
  ensureDocumentStyle();
  document.documentElement.classList.add('bh-on');
  const markup = renderClosedMarkup(status, state.texts);
  const mount = () => {
    // The clock check may have called the closure off before the page was parsed.
    if (!document.documentElement.classList.contains('bh-on')) return;
    if (!state.overlay) {
      // A shadow root keeps the site's own CSS away from the closed screen.
      const host = document.createElement('div');
      host.id = HOST_ID;
      document.body.appendChild(host);
      state.overlay = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    }
    // Re-render only when the text changes, so the stars don't start over.
    if (state.markup !== markup) {
      state.overlay.innerHTML = `<style>${CLOSED_CSS}</style>${markup}`;
      state.markup = markup;
    }
  };
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });
}

function hide() {
  document.documentElement.classList.remove('bh-on');
  const host = document.getElementById(HOST_ID);
  if (host) host.remove();
  state.overlay = null;
  state.markup = null;
}

/**
 * @param {boolean} [afterClockFix] the status changed because the clock was
 *   corrected, not because time passed
 */
function evaluate(afterClockFix = false) {
  const status = state.guard.status(now());
  if (status.closed) {
    show(status);
  } else if (state.preview && status.nextClosure) {
    show({ closed: true, ...status.nextClosure });
  } else if (document.documentElement.classList.contains('bh-on')) {
    if (afterClockFix) {
      // The visitor's own clock said "closed", the server's says "open": the
      // page underneath is the real, fresh page, so just uncover it.
      hide();
    } else if (!state.reloading) {
      // Shabbat is over. Reload so the visitor gets a fresh page after the
      // long pause. A little jitter spreads the load of every open tab.
      state.reloading = true;
      clearInterval(state.timer);
      setTimeout(() => location.reload(), Math.random() * 30000);
    }
  }
}

// The offset between this device's clock and the server's is kept for a day,
// so the next page starts with the corrected time instead of flashing (or
// reloading) by the device's wrong clock.
const OFFSET_KEY = 'bein-hashmashot-offset';

function loadOffset() {
  try {
    const saved = JSON.parse(localStorage.getItem(OFFSET_KEY));
    if (saved && Number.isFinite(saved.offset) && Math.abs(Date.now() - saved.at) < 86400000) return saved.offset;
  } catch {
    // No storage (private mode, blocked): start from the device clock.
  }
  return 0;
}

function saveOffset(offset) {
  try {
    localStorage.setItem(OFFSET_KEY, JSON.stringify({ offset, at: Date.now() }));
  } catch {
    // ignore
  }
}

async function syncClock(url) {
  try {
    const sent = Date.now();
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' });
    const received = Date.now();
    let server = Date.parse(res.headers.get('date'));
    if (!Number.isFinite(server)) return;
    // A cached response carries the Date of when it was made; Age says how old it is.
    const age = Number(res.headers.get('age'));
    if (age > 0) server += age * 1000;
    const measured = server - (sent + received) / 2;
    // The Date header has 1-second precision; only correct real drift.
    const offset = Math.abs(measured) > 60000 ? measured : 0;
    saveOffset(offset);
    if (offset !== state.offset) {
      state.offset = offset;
      evaluate(true);
    }
  } catch {
    // Offline or blocked: keep the clock we have.
  }
}

function init(options = {}) {
  if (state.guard) return api;
  state.guard = createGuard(options);
  state.texts = { siteName: options.siteName, title: options.title, message: options.message, fonts: options.fonts };
  state.preview = new URLSearchParams(location.search).has(PREVIEW_PARAM);
  const sync = options.syncClock !== false && options.syncClock !== 'false';
  if (sync) state.offset = loadOffset();
  evaluate();
  state.timer = setInterval(() => evaluate(), CHECK_EVERY_MS);
  const recheck = () => document.visibilityState !== 'hidden' && evaluate();
  // Back from a background tab, a sleeping laptop or the back/forward cache.
  document.addEventListener('visibilitychange', recheck);
  window.addEventListener('pageshow', recheck);
  window.addEventListener('focus', recheck);
  if (sync) syncClock(options.syncUrl || location.href);
  return api;
}

function status(at) {
  return state.guard ? state.guard.status(at ?? now()) : getStatus(at ?? Date.now());
}

const api = {
  init,
  status,
  getStatus,
  createGuard,
  resolveOptions,
  describeClosure,
  renderClosedMarkup,
  formatIsraelTime,
  formatIsraelDate,
  fontUrl,
  CLOSED_CSS,
  CITIES,
  DEFAULTS,
};

if (typeof window !== 'undefined' && !window.BeinHashmashot) {
  window.BeinHashmashot = api;
  // Next.js and other loaders may insert the tag themselves; find it by name then.
  const script =
    document.currentScript ||
    [...document.querySelectorAll('script[src]')].find((s) => /bein-hashmashot(\.min)?\.js(\?|#|$)/.test(s.src));
  // Options: the global config first, data- attributes on the tag win.
  const fromTag = readScriptOptions(script);
  for (const k of Object.keys(fromTag)) if (fromTag[k] === undefined || fromTag[k] === false) delete fromTag[k];
  const opts = { ...(window.BeinHashmashotConfig || {}), ...fromTag };
  // Ask for the time with a HEAD request for this script itself when it is on
  // the site's own domain. From a CDN the browser hides the Date header
  // (cross-origin), so ask the page's own address instead.
  if (!opts.syncUrl && script && script.src && new URL(script.src, location.href).origin === location.origin) {
    opts.syncUrl = script.src.split('#')[0] + (script.src.includes('?') ? '&' : '?') + 'sync';
  }
  if (!opts.manual) init(opts);
}

})();
