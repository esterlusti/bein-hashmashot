// Netlify Edge Function — closes the whole site (pages, API, functions) on Shabbat.
//
// Put this file at  netlify/edge-functions/shabbat-guard/index.js
// and copy dist/shabbat-guard-server.js next to it.
import { createServerGuard } from './shabbat-guard-server.js';

const guard = createServerGuard({
  city: 'jerusalem',
  siteName: 'שם האתר',
  // Paths that must keep working, e.g. a payment provider's webhook:
  exclude: [],
});

// Returning undefined lets the request continue to the site as usual.
export default function shabbatGuard(request) {
  return guard.handle(request);
}

export const config = {
  path: '/*',
  // Static files need no check, and skipping them saves edge invocations.
  excludedPath: ['/assets/*', '/_next/static/*', '/*.css', '/*.js', '/*.png', '/*.jpg', '/*.svg', '/*.woff2'],
};
