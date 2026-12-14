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

import { createGuard, getStatus, CITIES, CLOSED_CSS, renderClosedMarkup } from './core.js';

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
