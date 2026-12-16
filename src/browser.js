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

import {
  createGuard,
  getStatus,
  resolveOptions,
  describeClosure,
  formatIsraelTime,
  formatIsraelDate,
  CITIES,
  DEFAULTS,
  CLOSED_CSS,
  renderClosedMarkup,
  fontUrl,
} from './core.js';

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
