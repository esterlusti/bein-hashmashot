# Changelog

## 0.1.2 — 2026-12-17

Fixes from a code review:

- Browser: when the visitor's clock was wrong and the server's time arrived before the page finished parsing, the closed screen could stay stuck over the page on a weekday. The screen now shows only while the closure is on.
- Browser: reopening after Shabbat schedules a single reload, not one per focus or tab switch.
- Server: an `exclude` path given without a leading slash (`'api/hook'`) now matches.
- `holidays: 0` and `'0'` turn the festivals off, as in the WordPress plugin.
- WordPress: always-open paths work for sites installed in a subfolder; the closed page uses the same titles as the library on Yom Kippur and Rosh Hashana.

## 0.1.1 — 2026-12-17

- Ready for npm (not published there yet; install from GitHub meanwhile).
- TypeScript types for `bein-hashmashot` and `bein-hashmashot/server`.
- No change in behaviour.

## 0.1.0 — 2026-12-16

First release.

- WordPress plugin with a settings screen, server-side blocking (REST and admin-ajax included), and a PHP port of the calculation that is tested against the JavaScript.
- Project site (GitHub Pages) with a live preview and an install-code generator for HTML, WordPress, Wix, Shopify, Webflow, Squarespace, Netlify, Next.js, Cloudflare and Node.

- Closure windows from the sunset in Israel (14 cities or your own coordinates), Shabbat and the festivals kept in Israel; consecutive closed days merge into one closure.
- Server guard on the web-standard Request/Response: Netlify Edge Functions, Cloudflare Workers, Next.js middleware/proxy, Deno, Bun; Express middleware for Node. 503 + Retry-After, JSON for API paths, robots.txt kept open.
- Browser overlay: twilight closed screen in a shadow root, clock checked against the server, reopens by itself.
- Tests against Hebcal data (festivals 2024-2040, daily sunsets 2026-2027 in four cities) and the built-in Hebrew calendar.
