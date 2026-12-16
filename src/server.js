// bein-hashmashot server side — blocks requests during Shabbat and festivals.
// Built on the web-standard Request/Response, so the same code runs on
// Netlify Edge Functions, Cloudflare Workers, Next.js middleware, Deno and Bun.
// `expressMiddleware` adapts it to Node's Express/Connect.

import { createGuard, renderClosedPage } from './core.js';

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
