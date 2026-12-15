# Changelog

## 0.1.0 — 2026-12-16

First release.

- Closure windows from the sunset in Israel (14 cities or your own coordinates), Shabbat and the festivals kept in Israel; consecutive closed days merge into one closure.
- Server guard on the web-standard Request/Response: Netlify Edge Functions, Cloudflare Workers, Next.js middleware/proxy, Deno, Bun; Express middleware for Node. 503 + Retry-After, JSON for API paths, robots.txt kept open.
- Browser overlay: twilight closed screen in a shadow root, clock checked against the server, reopens by itself.
- Tests against Hebcal data (festivals 2024-2040, daily sunsets 2026-2027 in four cities) and the built-in Hebrew calendar.
