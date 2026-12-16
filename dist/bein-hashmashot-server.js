/*! bein-hashmashot v0.1.2 | MIT License */
// bein-hashmashot core — zero dependencies, runs in browsers, Node, Deno,
// Netlify Edge and Cloudflare Workers.
//
// Every time here is an absolute instant (milliseconds since the Unix epoch).
// Closure windows are computed from the sun at a location in Israel, so the
// visitor's own time zone and the server's time zone never matter.

const DAY_MS = 86400000;
const MINUTE_MS = 60000;

/** Locations in Israel. Pick one with `city`, or pass latitude/longitude. */
export const CITIES = {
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

export const DEFAULTS = {
  city: 'jerusalem',
  /** Minutes before Friday's (or the eve of a festival's) sunset to close. */
  closeBeforeSunset: 60,
  /** Minutes after Saturday's (or the festival's) sunset to reopen. */
  openAfterSunset: 75,
  /** Also close on the festivals (one day each, as kept in Israel). */
  holidays: true,
};

export function resolveOptions(options = {}) {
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
export function sunsetOnDay(unixDay, latitude, longitude) {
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
export function roshHashanaDay(hebrewYear) {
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
export function festivalOnDay(unixDay) {
  const gYear = new Date(unixDay * DAY_MS).getUTCFullYear();
  return festivalsInGregorianYear(gYear).get(unixDay) || null;
}

/** What a day is: { shabbat, festival } or null when it is an ordinary day. */
export function closedDayInfo(unixDay, holidays = true) {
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
export function getStatus(now = Date.now(), options = {}) {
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
export function createGuard(options = {}) {
  const o = { ...resolveOptions(options), __resolved: true };
  return { options: o, status: (now) => getStatus(now, o) };
}

// ---------------------------------------------------------------------------
// Hebrew text for the closed page
// ---------------------------------------------------------------------------

const TZ = 'Asia/Jerusalem';

export function formatIsraelTime(ms) {
  return new Intl.DateTimeFormat('he-IL', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(
    new Date(ms),
  );
}

export function formatIsraelDate(ms) {
  return new Intl.DateTimeFormat('he-IL', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date(ms),
  );
}

/** Title and lines of text for a closed status. */
export function describeClosure(status, texts = {}) {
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
export const FONT_CSS_URL = 'https://fonts.googleapis.com/css2?family=Bona+Nova:wght@400;700&display=swap';

export function fontUrl(texts = {}) {
  if (texts.fonts === false || texts.fonts === 'false') return null;
  return typeof texts.fonts === 'string' && /^https?:\/\//.test(texts.fonts) ? texts.fonts : FONT_CSS_URL;
}

// The sky at the start of Shabbat: deep blue above, the last warm light low on
// the horizon. Three stars come out one after another — three stars mark the
// end of Shabbat, which is when the site opens again.
export const CLOSED_CSS = `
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
export function renderClosedMarkup(status, texts = {}) {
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
export function renderClosedPage(status, texts = {}) {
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

// bein-hashmashot server side — blocks requests during Shabbat and festivals.
// Built on the web-standard Request/Response, so the same code runs on
// Netlify Edge Functions, Cloudflare Workers, Next.js middleware, Deno and Bun.
// `expressMiddleware` adapts it to Node's Express/Connect.


const PREVIEW_PARAM = 'bein-hashmashot-preview';

/**
 * @param {object} [options]
 * @param {string} [options.city] / latitude / longitude / closeBeforeSunset / openAfterSunset / holidays — see core.js
 * @param {(string|RegExp)[]} [options.exclude] paths that stay open (prefix strings or RegExps), e.g. payment webhooks
 * @param {string} [options.siteName] shown on the closed page
 * @param {string} [options.title] / [options.message] override the closed page's texts
 * @param {boolean|string} [options.allowPreview=false] lets `?bein-hashmashot-preview` show the closed page any
 *   day. `true` for anyone (handy while testing), or a secret: `?bein-hashmashot-preview=<secret>`.
 *   Off by default, so nobody can link a "closed" page of your site on a weekday.
 * @param {boolean} [options.keepCrawlerFilesOpen=true] keep /robots.txt and /.well-known/* open: a 503
 *   on robots.txt makes Google pause crawling the whole site.
 */
export function createServerGuard(options = {}) {
  const guard = createGuard(options);
  // A RegExp with the g or y flag keeps state between test() calls; copy it without them.
  const exclude = (options.exclude || []).map((p) => (p instanceof RegExp ? new RegExp(p.source, p.flags.replace(/[gy]/g, '')) : String(p).startsWith('/') ? String(p) : '/' + p));
  if (options.keepCrawlerFilesOpen !== false) exclude.push('/robots.txt', '/.well-known');
  const texts = { siteName: options.siteName, title: options.title, message: options.message, fonts: options.fonts };
  const allowPreview = options.allowPreview ?? false;

  function isExcluded(pathname) {
    return exclude.some((p) => (typeof p === 'string' ? pathname === p || pathname.startsWith(p.endsWith('/') ? p : p + '/') : p.test(pathname)));
  }

  /** The closed status for a request, or null when it may go through. */
  function check(url, now = Date.now()) {
    if (isExcluded(url.pathname)) return null;
    const status = guard.status(now);
    if (status.closed) return status;
    const preview = url.searchParams.get(PREVIEW_PARAM);
    if (preview !== null && (allowPreview === true || (typeof allowPreview === 'string' && allowPreview && preview === allowPreview))) {
      return status.nextClosure && { closed: true, preview: true, ...status.nextClosure };
    }
    return null;
  }

  function body(status, wantsJson) {
    const headers = {
      'Cache-Control': 'no-store',
      'Retry-After': String(Math.max(60, Math.ceil((status.opensAt - Date.now()) / 1000))),
    };
    if (wantsJson) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
      return {
        headers,
        text: JSON.stringify({
          error: 'closed_for_shabbat',
          closed: true,
          opensAt: new Date(status.opensAt).toISOString(),
          shabbat: status.shabbat,
          festivals: status.festivals,
        }),
      };
    }
    headers['Content-Type'] = 'text/html; charset=utf-8';
    return { headers, text: renderClosedPage(status, texts) };
  }

  /**
   * Web-standard handler. Returns a 503 Response while closed, otherwise
   * undefined (let the request through).
   */
  function handle(request) {
    const url = new URL(request.url);
    const status = check(url);
    if (!status) return undefined;
    const b = body(status, wantsJson(url.pathname, request.headers.get('accept')));
    return new Response(request.method === 'HEAD' ? null : b.text, { status: 503, headers: b.headers });
  }

  return { check, handle, body, guard };
}

function wantsJson(pathname, accept) {
  if (pathname === '/api' || pathname.startsWith('/api/') || pathname.startsWith('/.netlify/functions/')) return true;
  return Boolean(accept && accept.includes('application/json') && !accept.includes('text/html'));
}

/** Express / Connect middleware: `app.use(expressMiddleware({ city: 'jerusalem' }))` */
export function expressMiddleware(options = {}) {
  const g = createServerGuard(options);
  return function beinHashmashot(req, res, next) {
    const url = new URL(req.originalUrl || req.url, 'http://localhost');
    const status = g.check(url);
    if (!status) return next();
    const b = g.body(status, wantsJson(url.pathname, req.headers.accept));
    res.statusCode = 503;
    for (const [k, v] of Object.entries(b.headers)) res.setHeader(k, v);
    res.end(req.method === 'HEAD' ? undefined : b.text);
  };
}
