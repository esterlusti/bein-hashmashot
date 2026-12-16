# Bein Hashmashot · בין השמשות

### Close your website on Shabbat and Jewish holidays, by the times in Israel

English · **[עברית](README.he.md)**

[![test](https://github.com/esterlusti/bein-hashmashot/actions/workflows/test.yml/badge.svg)](https://github.com/esterlusti/bein-hashmashot/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An open-source, zero-dependency library that closes a website from before sunset on Friday (or a holiday eve) until after nightfall, and reopens it by itself. No external server, no API: the times are computed in the code.

**[Project site: live preview and an install-code generator for your platform →](https://esterlusti.github.io/bein-hashmashot/)**

<p align="center"><img src="docs/closed-screen.jpg" alt="The closed screen: a twilight sky with three stars, the heading 'Shabbat Shalom' and the time the site reopens" width="380"></p>

- **Israel time, always.** Closing and reopening follow sunset in the Israeli city you choose. Where the visitor is, or what their computer's clock says, doesn't matter: the browser checks the time against your server.
- **Shabbat and holidays.** Rosh Hashana (two days), Yom Kippur, Sukkot, Shemini Atzeret, Pesach (first and seventh days) and Shavuot, one day each, as kept in Israel. A holiday next to Shabbat merges into one closure.
- **Two layers:**
  1. **Server guard.** During a closure every request gets HTTP 503 with `Retry-After` and a closed page, API included. Search engines read it as a temporary closure, so rankings are unaffected.
  2. **Closed screen in the browser.** A visitor who already has the site open when Shabbat begins sees the closed screen at once, and the site comes back on its own afterwards.

**Contents:** [Which setup fits my site](#which-setup-fits-my-site) · [Closed screen](#closed-screen-any-site) · [WordPress](#wordpress) · [Site builders](#wix-shopify-webflow-squarespace) · [Netlify](#netlify) · [Next.js](#nextjs-any-host) · [Cloudflare](#cloudflare-workers) · [Node / Express](#node--express) · [Options](#options) · [Check your setup](#check-your-setup) · [FAQ](#faq)

## Which setup fits my site

| Your site | Server guard | Closed screen |
|---|---|---|
| **WordPress** | [The plugin](#wordpress) does both | [The plugin](#wordpress) |
| **Netlify** (Next.js, Vite, React, static) | [Edge Function](#netlify) | [Script tag](#closed-screen-any-site) |
| **Next.js** on Vercel or your own server | [proxy / middleware](#nextjs-any-host) | [Script tag](#closed-screen-any-site) |
| **Wix, Shopify, Webflow, Squarespace** | [Cloudflare Worker](#cloudflare-workers), if your domain runs through Cloudflare | [Paste a snippet](#wix-shopify-webflow-squarespace) |
| **Node / Express** | [Middleware](#node--express) | [Script tag](#closed-screen-any-site) |
| Anything else | [Cloudflare Worker](#cloudflare-workers) | [Script tag](#closed-screen-any-site) |

Install both layers where you can. The closed screen alone is easy to get around: anyone who turns off JavaScript, or calls your API directly, gets past it.

The easiest way to set it up: on the [project site](https://esterlusti.github.io/bein-hashmashot/#setup), pick your platform, city and times, and copy the exact instructions and code.

The current version is `v0.1.2`. The examples below load files from [jsDelivr](https://www.jsdelivr.com/), which serves them straight from this repository. You can also download them from the [releases page](https://github.com/esterlusti/bein-hashmashot/releases) and host them yourself.

---

## Closed screen (any site)

Add one line **as high in `<head>` as you can**, before other scripts:

```html
<script src="https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot.min.js"
        data-city="jerusalem" data-site-name="Your site"></script>
```

Hosting the file on your own domain is better: copy [`dist/bein-hashmashot.js`](dist/bein-hashmashot.js) to your public folder (`public/`, for example) and use `src="/bein-hashmashot.js"`. The script then checks the time with a tiny request for the file itself, instead of requesting the page again.

Every [option](#options) works as a `data-` attribute, for example `data-close-before-sunset="40"`, `data-holidays="false"` or `data-title="..."`.

**Next.js (App Router)**, in `app/layout.tsx`:

```tsx
import Script from "next/script";

// First thing inside <body>:
<Script src="/bein-hashmashot.js" strategy="beforeInteractive"
        data-city="jerusalem" data-site-name="Your site" />
```

The screen renders in a shadow root and never touches React's tree, so there are no hydration warnings.

---

## WordPress

A plugin with a settings screen. It adds the closed screen and blocks on the server too (503), REST API and admin-ajax included.

1. Download [bein-hashmashot-wordpress.zip](https://github.com/esterlusti/bein-hashmashot/releases/download/v0.1.2/bein-hashmashot-wordpress.zip).
2. In your dashboard: **Plugins → Add New → Upload Plugin**, choose the file, **Install Now**, then **Activate**.
3. **Settings → בין השמשות**: pick your city and times, and save. The top of the screen shows when the next closure is, with a link to preview the closed screen.

Good to know:
- **Administrators** can always log in and work in the dashboard, on Shabbat too.
- **Always open:** `robots.txt`, sitemaps and `wp-cron`. You can add paths of your own, such as a payment provider's webhook.
- **Caching plugins:** the closed screen still shows. The settings are written into the page as a global, so it works even when a minifying plugin moves or merges scripts.

## Wix, Shopify, Webflow, Squarespace

Site builders take one snippet in their custom-code area for the page head. The settings live in a `BeinHashmashotConfig` global, because some builders strip `data-` attributes:

```html
<script>window.BeinHashmashotConfig = { city: "jerusalem", siteName: "Your site" };</script>
<script src="https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot.min.js"></script>
```

| Builder | Where to paste |
|---|---|
| **Wix** | Settings → Custom Code → Add Custom Code. Choose All pages, placed in Head |
| **Shopify** | Online Store → Themes → ⋯ → Edit code → `layout/theme.liquid`, right after `<head>` |
| **Webflow** | Site settings → Custom code → Head code, then Publish |
| **Squarespace** | Settings → Developer Tools → Code Injection → Header |
| **Google Tag Manager** | A Custom HTML tag on All Pages. It loads a little later, but works |

To **block on the server** as well, use a [Cloudflare Worker](#cloudflare-workers), if your domain is managed in Cloudflare. In online stores, note that checkout often runs on the platform's own servers (on Shopify, for example), so the closed screen may not reach it.

---

## Netlify

An Edge Function runs before every request to your site: before static files, redirects, functions and Next.js.

**1.** Download the server bundle into a new folder in your project.

macOS / Linux:

```bash
mkdir -p netlify/edge-functions/bein-hashmashot
curl -L -o netlify/edge-functions/bein-hashmashot/bein-hashmashot-server.js \
  https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot-server.js
```

Windows (PowerShell):

```powershell
New-Item -ItemType Directory -Force netlify/edge-functions/bein-hashmashot
Invoke-WebRequest https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot-server.js -OutFile netlify/edge-functions/bein-hashmashot/bein-hashmashot-server.js
```

**2.** Next to it, create `netlify/edge-functions/bein-hashmashot/index.js`:

```js
import { createServerGuard } from './bein-hashmashot-server.js';

const guard = createServerGuard({
  city: 'jerusalem',
  siteName: 'Your site',
  // Paths that must keep working on Shabbat: a payment webhook, a health check, the sitemap
  exclude: ['/api/health', '/sitemap.xml'],
});

export default function beinHashmashot(request) {
  return guard.handle(request); // undefined = the request continues to your site
}

export const config = {
  path: '/*',
  // Static folders need no check, which saves edge invocations. Exclude whole
  // folders, not extensions: '/*.png' would also let a route like /report/x.png through.
  excludedPath: ['/assets/*', '/_next/static/*', '/bein-hashmashot.js'],
};
```

Adjust `excludedPath` to your site's static folders: `/assets/*` for Vite, `/_next/static/*` for Next.js.

**3.** Add the [closed screen](#closed-screen-any-site), commit and push, and [check](#check-your-setup) on Netlify's Deploy Preview.

> If you have a Next.js `middleware.ts` or `proxy.ts`: on Netlify it runs before the Edge Function, and any request it answers itself skips the guard. Add the check there too, as in the next section.

---

## Next.js (any host)

**1.** Install:

```bash
npm install github:esterlusti/bein-hashmashot#v0.1.2
```

**2.** Create `proxy.js` at the project root (or in `src/`). That's the name in Next.js 16; on 13–15, name the file `middleware.js` and the function `middleware`:

```js
import { createServerGuard } from 'bein-hashmashot/server';

const guard = createServerGuard({ city: 'jerusalem', siteName: 'Your site' });

export function proxy(request) {
  return guard.handle(request); // undefined = continue as usual
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|bein-hashmashot.js).*)'],
};
```

If you already have such a file, call `guard.handle(request)` at the top of your function and return its response when it isn't `undefined`.

**3.** Copy `node_modules/bein-hashmashot/dist/bein-hashmashot.js` into `public/`, and add the [script to your layout](#closed-screen-any-site).

TypeScript types are included for `bein-hashmashot` and `bein-hashmashot/server`.

---

## Cloudflare Workers

Works for any site whose domain is managed in Cloudflare (DNS proxied, the orange cloud).

**1.** In Cloudflare: **Workers & Pages → Create → Create Worker**, give it a name (e.g. `bein-hashmashot`), **Deploy**, then **Edit code**.

**2.** Delete the code in the editor and paste the whole content of [`dist/bein-hashmashot-server.js`](https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot-server.js).

**3.** Add at the end of the file:

```js
const guard = createServerGuard({ city: 'jerusalem', siteName: 'Your site' });

export default {
  async fetch(request) {
    return guard.handle(request) ?? fetch(request);
  },
};
```

**4.** **Deploy**. Then in the Worker's settings: **Settings → Domains & Routes → Add → Route**, for example `example.com/*`, and pick your domain.

With wrangler, install the package (`npm install github:esterlusti/bein-hashmashot#v0.1.2`) and `import { createServerGuard } from 'bein-hashmashot/server'`. See [examples/cloudflare-worker](examples/cloudflare-worker/worker.js).

---

## Node / Express

```bash
npm install github:esterlusti/bein-hashmashot#v0.1.2
```

```js
import express from 'express';
import { expressMiddleware } from 'bein-hashmashot/server';

const app = express();
app.use(expressMiddleware({ city: 'jerusalem', siteName: 'Your site', exclude: ['/webhooks'] }));
// ...all other routes after this line
```

---

## Options

| Option | Default | What it does |
|---|---|---|
| `city` | `jerusalem` | The city sunset is computed for (list below) |
| `latitude`, `longitude` | | An exact location in Israel instead of `city`; give both |
| `closeBeforeSunset` | `60` | Minutes before sunset on Friday or a holiday eve to close (0–720) |
| `openAfterSunset` | `75` | Minutes after sunset on Saturday or the holiday to reopen (0–720) |
| `holidays` | `true` | Close on the holidays too |
| `siteName` | | Shown on the closed screen |
| `title`, `message` | | Replace the heading and the line under it |
| `fonts` | Bona Nova from Google Fonts | The closed screen's font. `false` uses the device's Hebrew font and loads nothing; or a URL of your own stylesheet |
| `syncUrl` | | (Browser) A URL on your site to check the time against. Default: the script file itself if it's on your domain, otherwise the page |
| `exclude` | `[]` | (Server) Paths that stay open: a string (the path and everything under it) or a RegExp |
| `allowPreview` | `false` | (Server) Lets `?bein-hashmashot-preview` show the server's closed page on any day. `true` for anyone, or a secret string: `?bein-hashmashot-preview=<secret>` |
| `keepCrawlerFilesOpen` | `true` | (Server) Keeps `/robots.txt` and `/.well-known/` open. A failing `robots.txt` makes Google pause crawling the whole site |

The defaults leave a generous safety margin before and after. **Set the exact minutes according to your rabbi's guidance.**

**Cities:** `jerusalem`, `tel-aviv`, `bnei-brak`, `haifa`, `beer-sheva`, `ashdod`, `petah-tikva`, `netanya`, `beit-shemesh`, `modiin-illit`, `elad`, `tiberias`, `safed`, `eilat`.

During a closure, requests to paths under `/api/`, and requests that ask for JSON, get JSON instead of an HTML page:

```json
{ "error": "closed_for_shabbat", "closed": true, "opensAt": "2026-12-19T15:53:19.011Z", "shabbat": true, "festivals": [] }
```

## Check your setup

1. **Closed screen:** open any page with `?bein-hashmashot-preview` at the end of the address, e.g. `https://example.com/?bein-hashmashot-preview`. The closed screen should appear.
2. **Normal days:** open the same page without it. The site should work as usual, and your browser's developer tools (F12 → Network) should show no request to Google Fonts.
3. **Server guard:** set `allowPreview: 'some-secret'`, deploy, and run:

   ```bash
   curl -I "https://example.com/?bein-hashmashot-preview=some-secret"
   ```

   The response should start with `HTTP/2 503` and include `retry-after`. Without the secret, the response is normal (200).
4. **What stays open:** `curl -I https://example.com/robots.txt` returns 200 on Shabbat too, as does every path in `exclude`.

## FAQ

**What if the visitor's clock is wrong?**
The script checks the time against your server (the `Date` header) and keeps the correction for a day. A wrong clock can't open the site on Shabbat or close it on a weekday.

**Does it hurt SEO?**
No. During a closure the server returns 503 with `Retry-After`, the standard way to say "temporarily closed, come back later". `robots.txt` stays open, so crawling carries on as usual.

**What about CDNs and caching?**
The closed response is sent with `Cache-Control: no-store`, so the closed page is never cached and never shown after Shabbat.

**What doesn't it block?**
It blocks requests to your site. Scheduled jobs on your server, such as automated emails, keep running. You can stop them with a simple check:

```js
import { getStatus } from 'bein-hashmashot';
if (getStatus(Date.now(), { city: 'jerusalem' }).closed) return; // don't send on Shabbat
```

**Payment provider webhooks?**
If a payment started just before the closure, the provider's notification may arrive while the site is closed. Add its path to `exclude`, e.g. `exclude: ['/api/payment/callback']`.

**How is it computed?**
- **Sunset:** the sunrise equation (NOAA approximation), at sea level, accurate to about a minute.
- **Hebrew calendar:** Rosh Hashana from the molad and its postponement rules; the other holidays follow from it.
- **A closed day's window:** from `closeBeforeSunset` minutes before the previous day's sunset to `openAfterSunset` minutes after that day's sunset.

`getStatus(now, options)` returns `{ closed: true, closesAt, opensAt, shabbat, festivals, endsOnShabbat }` during a closure, or `{ closed: false, nextClosure }` otherwise.

## Development and tests

```bash
npm install      # development dependencies (the library itself has none)
npm test         # all automated tests (Node 20+)
npm run build    # builds dist/ from src/
npm run serve    # server for the browser test pages: http://localhost:4789/test/browser/default.html
```

- **Against Hebcal:** every holiday day in Israel from 2024 to 2040, and sunset on every day of 2026 and 2027 in Jerusalem, Haifa, Eilat and Safed (within 2 minutes). The data was taken from [Hebcal](https://www.hebcal.com/) and saved in `test/fixtures`, so the tests run offline.
- **Hebrew calendar:** Rosh Hashana is checked against the built-in Hebrew calendar (`Intl`) over 400 years, and every holiday day over 300 years.
- **Edge cases:** holidays on Friday or Sunday next to Shabbat, Rosh Hashana with Shabbat (three days), Yom Kippur on Shabbat, daylight-saving changes, year boundaries and option ranges, plus a consistency sweep every 7 minutes over two years.
- **WordPress:** the plugin's PHP calculation is compared to the JavaScript library on more than 15,000 times, with PHP 8.2 running inside Node (`@php-wasm/node`). The plugin itself was tested on a real WordPress with WordPress Playground.
- **In the browser:** `test/browser/*.html`, with `?fake-date=` and `?local-date=` for a wrong device clock, the options, reopening, and a slow page (`race.html`).

`dist/` is committed so it can be used without building. After changing `src/`, run `npm run build`; CI checks that it's up to date. See [CONTRIBUTING.md](CONTRIBUTING.md).

Issues and pull requests are welcome.

## License

[MIT](LICENSE): free to use, change and distribute, commercial sites included.
