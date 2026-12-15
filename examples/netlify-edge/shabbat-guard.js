// Netlify Edge Function — closes the whole site (pages, API, functions) on Shabbat.
//
// Put this file at  netlify/edge-functions/shabbat-guard/index.js
// and copy dist/shabbat-guard-server.js next to it.
import { createServerGuard } from './shabbat-guard-server.js';

const guard = createServerGuard({
  city: 'jerusalem',
  siteName: 'שם האתר',
  // Paths that must keep working on Shabbat, e.g. a payment provider's webhook
  // or an uptime monitor's health check:
  exclude: ['/api/health'],
});

// Returning undefined lets the request continue to the site as usual.
export default function shabbatGuard(request) {
  return guard.handle(request);
}

export const config = {
  path: '/*',
  // Static folders need no check, and skipping them saves edge invocations.
  // Exclude whole folders rather than extensions: '/*.png' would also let a
  // page route such as /report/x.png skip the guard.
  excludedPath: ['/assets/*', '/_next/static/*', '/shabbat-guard.js'],
};
