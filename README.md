# בין השמשות · bein-hashmashot

### סגירת אתר בשבת ובחג, לפי הזמנים בישראל

[![test](https://github.com/esterlusti/bein-hashmashot/actions/workflows/test.yml/badge.svg)](https://github.com/esterlusti/bein-hashmashot/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

רכיב קוד פתוח וחינמי שסוגר את האתר שלכם בשבת ובחגים, לפי הזמנים בישראל. בלי תלויות, בלי שרת חיצוני ובלי API: הזמנים מחושבים בקוד עצמו.

**[לאתר הפרויקט: תצוגה מקדימה ויצירת קוד התקנה לאתר שלכם ←](https://esterlusti.github.io/bein-hashmashot/)**

<p align="center"><img src="docs/closed-screen.jpg" alt="מסך הסגירה: שמיים כחולים של כניסת שבת, שלושה כוכבים, הכותרת שבת שלום ושעת הפתיחה מחדש" width="380"></p>

- **לפי שעון ישראל.** כניסת השבת ויציאתה מחושבות לפי השקיעה בעיר שתבחרו בישראל. לא משנה איפה הגולש נמצא ומה השעה במחשב שלו.
- **שבת וחגים.** ראש השנה (יומיים), יום הכיפורים, סוכות, שמיני עצרת, פסח, שביעי של פסח ושבועות, יום אחד כמנהג ארץ ישראל. שבת וחג סמוכים מתאחדים לסגירה אחת.
- **שתי שכבות:**
  1. **חסימה בשרת:** בזמן הסגירה השרת מחזיר דף סגירה עם קוד 503. האתר באמת לא פועל, כולל ה-API, ומנועי חיפוש מבינים שמדובר בסגירה זמנית.
  2. **מסך סגירה בדפדפן:** מי שהאתר פתוח אצלו כשהשבת נכנסת רואה את מסך הסגירה מיד, והאתר חוזר לבד במוצאי שבת.

**תוכן העניינים:** [איזו התקנה מתאימה לי](#איזו-התקנה-מתאימה-לי) · [וורדפרס](#וורדפרס) · [Wix, Shopify ובוני אתרים](#wix-shopify-ובוני-אתרים) · [Netlify](#netlify) · [Next.js](#nextjs-בכל-אחסון) · [Cloudflare](#cloudflare-workers) · [Node / Express](#node--express) · [הגדרות](#הגדרות) · [בדיקה אחרי ההתקנה](#בדיקה-אחרי-ההתקנה) · [שאלות נפוצות](#שאלות-נפוצות)

## איזו התקנה מתאימה לי

| האתר שלכם | חסימה בשרת | מסך סגירה בדפדפן |
|---|---|---|
| על **Netlify** (כולל Next.js, Vite, React, אתר סטטי) | [Edge Function](#netlify) | [תגית script](#מסך-סגירה-בדפדפן) |
| **Next.js** על Vercel או שרת משלכם | [proxy / middleware](#nextjs-בכל-אחסון) | [תגית script](#מסך-סגירה-בדפדפן) |
| **וורדפרס** | [התוסף](#וורדפרס) עושה את שתיהן | [התוסף](#וורדפרס) |
| **Wix**, **Shopify**, **Webflow**, **Squarespace** | [Cloudflare Worker](#cloudflare-workers), אם הדומיין עובר דרך Cloudflare | [הדבקת קוד](#wix-shopify-ובוני-אתרים) |
| כל אתר אחר | [Cloudflare Worker](#cloudflare-workers) | [תגית script](#מסך-סגירה-בדפדפן) |
| שרת **Node / Express** | [middleware](#node--express) | [תגית script](#מסך-סגירה-בדפדפן) |

כדאי להתקין את שתי השכבות. מסך הסגירה בדפדפן לבדו נעקף בקלות: מי שמכבה JavaScript, או פונה ל-API ישירות, יעבור אותו.

הדרך הקלה ביותר: [באתר הפרויקט](https://esterlusti.github.io/bein-hashmashot/#setup) בוחרים את סוג האתר, העיר והזמנים, ומקבלים את ההוראות והקוד המדויקים להעתקה.

הגרסה הנוכחית היא `v0.1.2`. הספרייה זמינה גם ב-[npm](https://www.npmjs.com/package/bein-hashmashot): `npm install bein-hashmashot`. בכל הדוגמאות למטה הקבצים מגיעים מ-[jsDelivr](https://www.jsdelivr.com/), שמגיש קבצים ישירות מ-GitHub. אפשר גם להוריד אותם מ[דף הגרסאות](https://github.com/esterlusti/bein-hashmashot/releases) ולשים אותם באתר עצמו.

---

## מסך סגירה בדפדפן

מוסיפים שורה אחת, **כמה שיותר גבוה ב-`<head>`**, לפני סקריפטים אחרים:

```html
<script src="https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot.min.js"
        data-city="jerusalem" data-site-name="שם האתר"></script>
```

אפשר גם להוריד את [`dist/bein-hashmashot.js`](dist/bein-hashmashot.js) לתיקייה הציבורית של האתר (למשל `public/`), ולכתוב `src="/bein-hashmashot.js"`.
עדיף לשים את הקובץ באתר עצמו. כך הסקריפט בודק את השעה מול השרת שלכם בבקשה קטנה לקובץ עצמו, במקום לבקש שוב את הדף.

כל [ההגדרות](#הגדרות) זמינות כמאפייני `data-`, למשל `data-close-before-sunset="40"`, `data-holidays="false"` או `data-title="..."`.

**ב-Next.js (App Router)**, ב-`app/layout.tsx`:

```tsx
import Script from "next/script";

// בתוך <body>, לפני כל השאר:
<Script src="/bein-hashmashot.js" strategy="beforeInteractive"
        data-city="jerusalem" data-site-name="שם האתר" />
```

המסך מוצג בשכבה נפרדת (Shadow DOM) ולא נוגע בעץ של React, ולכן אין אזהרות hydration.

---

## Netlify

Edge Function רצה לפני כל בקשה לאתר: לפני הקבצים הסטטיים, ההפניות (redirects), פונקציות השרת ו-Next.js.

**1.** מורידים את קובץ השרת לתיקייה חדשה בפרויקט.

ב-macOS / Linux:

```bash
mkdir -p netlify/edge-functions/bein-hashmashot
curl -L -o netlify/edge-functions/bein-hashmashot/bein-hashmashot-server.js \
  https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot-server.js
```

ב-Windows (PowerShell):

```powershell
New-Item -ItemType Directory -Force netlify/edge-functions/bein-hashmashot
Invoke-WebRequest https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot-server.js -OutFile netlify/edge-functions/bein-hashmashot/bein-hashmashot-server.js
```

**2.** יוצרים לידו את הקובץ `netlify/edge-functions/bein-hashmashot/index.js`:

```js
import { createServerGuard } from './bein-hashmashot-server.js';

const guard = createServerGuard({
  city: 'jerusalem',
  siteName: 'שם האתר',
  // נתיבים שחייבים לעבוד גם בשבת: webhook של חברת סליקה, בדיקת זמינות, מפת אתר
  exclude: ['/api/health', '/sitemap.xml'],
});

export default function beinHashmashot(request) {
  return guard.handle(request); // undefined = הבקשה ממשיכה לאתר כרגיל
}

export const config = {
  path: '/*',
  // תיקיות של קבצים סטטיים לא צריכות בדיקה, וכך נחסכות הפעלות.
  // עדיף תיקיות שלמות ולא סיומות: '/*.png' היה מאפשר גם לדף כמו /report/x.png לעקוף את החסימה.
  excludedPath: ['/assets/*', '/_next/static/*', '/bein-hashmashot.js'],
};
```

התאימו את `excludedPath` לתיקיות הסטטיות של האתר שלכם: `/assets/*` ב-Vite, `/_next/static/*` ב-Next.js.

**3.** מוסיפים את [מסך הסגירה בדפדפן](#מסך-סגירה-בדפדפן), מעלים (commit + push), ו[בודקים](#בדיקה-אחרי-ההתקנה) באתר התצוגה המקדימה (Deploy Preview) של Netlify.

> אם יש לכם `middleware.ts` או `proxy.ts` של Next.js: ב-Netlify הוא רץ לפני ה-Edge Function. כל בקשה שהוא עונה עליה בעצמו לא תיחסם, אז הוסיפו את הבדיקה גם שם, כמו בחלק הבא.

---

## Next.js (בכל אחסון)

**1.** מתקינים את הספרייה ישירות מ-GitHub:

```bash
npm install bein-hashmashot
```

**2.** יוצרים את `proxy.js` בתיקייה הראשית של הפרויקט (או ב-`src/`). זה השם ב-Next.js 16. בגרסאות 13 עד 15 קוראים לקובץ `middleware.js` ולפונקציה `middleware`:

```js
import { createServerGuard } from 'bein-hashmashot/server';

const guard = createServerGuard({ city: 'jerusalem', siteName: 'שם האתר' });

export function proxy(request) {
  return guard.handle(request); // undefined = ממשיכים כרגיל
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|bein-hashmashot.js).*)'],
};
```

אם כבר יש לכם קובץ כזה, קראו ל-`guard.handle(request)` בתחילת הפונקציה הקיימת, והחזירו את התשובה אם היא לא `undefined`.

**3.** מעתיקים את `node_modules/bein-hashmashot/dist/bein-hashmashot.js` ל-`public/`, ומוסיפים את [התגית ב-layout](#מסך-סגירה-בדפדפן).

---

## וורדפרס

תוסף עם מסך הגדרות. הוא מוסיף את מסך הסגירה וגם חוסם בשרת (503), כולל ה-REST API ו-admin-ajax.

1. מורידים את [bein-hashmashot-wordpress.zip](https://github.com/esterlusti/bein-hashmashot/releases/download/v0.1.2/bein-hashmashot-wordpress.zip).
2. בלוח הבקרה: **תוספים ← הוספת תוסף ← העלאת תוסף**, בוחרים את הקובץ, **התקן עכשיו** ואז **הפעלה**.
3. **הגדרות ← בין השמשות**: בוחרים עיר וזמנים ושומרים. בראש המסך מופיע מתי הסגירה הבאה, וקישור לתצוגה מקדימה.

כמה דברים שכדאי לדעת:
- **מנהלי האתר** תמיד יכולים להתחבר ולעבוד בלוח הבקרה, גם בשבת.
- **פתוחים תמיד:** `robots.txt`, מפות האתר ו-`wp-cron`. אפשר להוסיף נתיבים, למשל webhook של חברת סליקה.
- **תוספי מטמון:** התוסף עובד גם איתם. ההגדרות נכתבות לדף כמשתנה גלובלי, כך שגם אם תוסף מיזעור מזיז או מאחד סקריפטים, מסך הסגירה מופיע.

## Wix, Shopify ובוני אתרים

בבוני אתרים מדביקים קוד אחד באזור "קוד מותאם אישית" של ה-head. ההגדרות כתובות במשתנה `BeinHashmashotConfig`, כי חלק מבוני האתרים מוחקים מאפייני `data-`:

```html
<script>window.BeinHashmashotConfig = { city: "jerusalem", siteName: "שם האתר" };</script>
<script src="https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot.min.js"></script>
```

| בונה האתרים | איפה מדביקים |
|---|---|
| **Wix** | Settings ← Custom Code ← Add Custom Code. בוחרים All pages, ומיקום Head |
| **Shopify** | Online Store ← Themes ← ⋯ ← Edit code ← `layout/theme.liquid`, מיד אחרי `<head>` |
| **Webflow** | Site settings ← Custom code ← Head code, ואז Publish |
| **Squarespace** | Settings ← Developer Tools ← Code Injection ← Header |
| **Google Tag Manager** | תג Custom HTML עם הטריגר All Pages. נטען מעט מאוחר יותר, אבל עובד |

**חסימה בשרת** בבוני אתרים אפשרית דרך [Cloudflare Worker](#cloudflare-workers), אם הדומיין מנוהל ב-Cloudflare.

---

## Cloudflare Workers

מתאים לכל אתר שהדומיין שלו מנוהל ב-Cloudflare (ה-DNS עם הענן הכתום).

**1.** ב-Cloudflare: **Workers & Pages** ← **Create** ← **Create Worker** ← נותנים שם (למשל `bein-hashmashot`) ← **Deploy** ← **Edit code**.

**2.** מוחקים את הקוד שבעורך, ומדביקים במקומו את כל התוכן של [`dist/bein-hashmashot-server.js`](https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot-server.js).

**3.** מוסיפים בסוף הקובץ:

```js
const guard = createServerGuard({ city: 'jerusalem', siteName: 'שם האתר' });

export default {
  async fetch(request) {
    return guard.handle(request) ?? fetch(request);
  },
};
```

**4.** **Deploy**. אחר כך, בהגדרות ה-Worker: **Settings** ← **Domains & Routes** ← **Add** ← **Route**, למשל `example.com/*`, ובוחרים את הדומיין.

מפתחים יכולים לעבוד גם עם wrangler: `npm install bein-hashmashot`, ואז `import { createServerGuard } from 'bein-hashmashot/server'`. ראו [examples/cloudflare-worker](examples/cloudflare-worker/worker.js).

---

## Node / Express

```bash
npm install bein-hashmashot
```

```js
import express from 'express';
import { expressMiddleware } from 'bein-hashmashot/server';

const app = express();
app.use(expressMiddleware({ city: 'jerusalem', siteName: 'שם האתר', exclude: ['/webhooks'] }));
// ...כל שאר הנתיבים אחרי השורה הזו
```

---

## הגדרות

| הגדרה | ברירת מחדל | משמעות |
|---|---|---|
| `city` | `jerusalem` | העיר שלפיה מחושבת השקיעה (רשימה למטה) |
| `latitude`, `longitude` | | קואורדינטות מדויקות בישראל, במקום `city`. צריך לתת את שתיהן |
| `closeBeforeSunset` | `60` | כמה דקות לפני השקיעה בערב שבת או בערב חג לסגור (0 עד 720) |
| `openAfterSunset` | `75` | כמה דקות אחרי השקיעה במוצאי שבת או במוצאי חג לפתוח (0 עד 720) |
| `holidays` | `true` | לסגור גם בחגים |
| `siteName` | | שם האתר, יוצג במסך הסגירה |
| `title`, `message` | | החלפת הכותרת וההודעה במסך הסגירה |
| `fonts` | גופן Bona Nova מ-Google Fonts | הגופן של מסך הסגירה. `false` משתמש בגופן העברי של המכשיר בלי לטעון דבר, או כתובת של קובץ CSS משלכם |
| `syncUrl` | | (בדפדפן) כתובת באתר שלכם לבדיקת השעה מול השרת. ברירת המחדל: קובץ הסקריפט עצמו, אם הוא באתר שלכם, ואחרת הדף |
| `exclude` | `[]` | (בשרת) נתיבים שנשארים פתוחים, כמחרוזת (התחלת נתיב) או RegExp |
| `allowPreview` | `false` | (בשרת) תצוגה מקדימה של דף הסגירה מהשרת. `true` פותח אותה לכולם, ומחרוזת סודית דורשת `?bein-hashmashot-preview=<הסוד>` |
| `keepCrawlerFilesOpen` | `true` | (בשרת) משאיר פתוחים את `/robots.txt` ו-`/.well-known/`. כש-`robots.txt` מחזיר שגיאה, גוגל מפסיק לסרוק את כל האתר |

ברירות המחדל משאירות מרווח ביטחון נדיב לפני השבת ואחריה. **את מספר הדקות המדויק כדאי לקבוע לפי הוראת רב.**

**ערים:** `jerusalem` (ירושלים), `tel-aviv` (תל אביב), `bnei-brak` (בני ברק), `haifa` (חיפה), `beer-sheva` (באר שבע), `ashdod` (אשדוד), `petah-tikva` (פתח תקווה), `netanya` (נתניה), `beit-shemesh` (בית שמש), `modiin-illit` (מודיעין עילית), `elad` (אלעד), `tiberias` (טבריה), `safed` (צפת), `eilat` (אילת).

בקשות לנתיבים שמתחילים ב-`/api/`, ובקשות שמבקשות JSON, מקבלות בזמן הסגירה תשובת JSON במקום דף HTML:

```json
{ "error": "closed_for_shabbat", "closed": true, "opensAt": "2026-12-19T15:53:19.011Z", "shabbat": true, "festivals": [] }
```

## בדיקה אחרי ההתקנה

1. **מסך הסגירה:** פותחים כל דף באתר עם `?bein-hashmashot-preview` בסוף הכתובת, למשל `https://example.com/?bein-hashmashot-preview`. אמור להופיע מסך הסגירה.
2. **האתר עובד כרגיל:** פותחים את אותו דף בלי התוספת. האתר אמור לעבוד כרגיל, ובכלי המפתחים (F12 ← Network) אין שום בקשה ל-Google Fonts.
3. **החסימה בשרת:** מגדירים `allowPreview: 'מחרוזת-סודית'`, מעלים, ובודקים:

   ```bash
   curl -I "https://example.com/?bein-hashmashot-preview=מחרוזת-סודית"
   ```

   התשובה צריכה להתחיל ב-`HTTP/2 503` ולכלול `retry-after`. בלי המחרוזת התשובה רגילה (200).
4. **מה נשאר פתוח:** `curl -I https://example.com/robots.txt` מחזיר 200 גם בשבת. כך גם כל נתיב שהוספתם ל-`exclude`.

## שאלות נפוצות

**מה אם השעון במחשב של הגולש לא נכון?**
הסקריפט בודק את השעה מול השרת (כותרת `Date`), ושומר את התיקון ליממה. כך האתר לא ייפתח בשבת בגלל שעון שגוי, וגם לא ייסגר בטעות ביום חול.

**האם זה פוגע בקידום האתר בגוגל?**
לא. בזמן הסגירה השרת מחזיר 503 עם `Retry-After`, שזו הדרך המקובלת לומר "סגור זמנית, חזרו אחר כך". `robots.txt` נשאר פתוח, כך שגוגל ממשיך לסרוק כרגיל.

**מה עם CDN ומטמון?**
התשובה בזמן הסגירה נשלחת עם `Cache-Control: no-store`, כך שדף הסגירה לא נשמר במטמון ולא יוצג אחרי השבת.

**מה לא נחסם?**
הרכיב חוסם בקשות לאתר. משימות מתוזמנות בשרת, כמו שליחת מיילים אוטומטית, ממשיכות לרוץ. אפשר לעצור אותן בבדיקה פשוטה לפני שהן רצות:

```js
import { getStatus } from 'bein-hashmashot';
if (getStatus(Date.now(), { city: 'jerusalem' }).closed) return; // לא שולחים בשבת
```

**webhook של חברת סליקה?**
אם תשלום התחיל רגע לפני הסגירה, ההודעה של חברת הסליקה עלולה להגיע כשהאתר כבר סגור. הוסיפו את הנתיב שלה ל-`exclude`, למשל `exclude: ['/api/payment/callback']`.

**איך זה מחושב?**
- **שקיעה:** משוואת הזריחה והשקיעה (בקירוב של NOAA), בגובה פני הים. הדיוק הוא בטווח של כדקה.
- **לוח עברי:** ראש השנה מחושב לפי המולד והדחיות, ושאר החגים לפיו.
- **חלון הסגירה של כל יום סגור:** מ-`closeBeforeSunset` דקות לפני השקיעה של היום הקודם, עד `openAfterSunset` דקות אחרי השקיעה של היום עצמו.

`getStatus(now, options)` מחזיר `{ closed: true, closesAt, opensAt, shabbat, festivals, endsOnShabbat }` בזמן סגירה, או `{ closed: false, nextClosure }` בזמן פתיחה.

## פיתוח ובדיקות

```bash
npm test         # כל הבדיקות האוטומטיות (Node 20 ומעלה)
npm run build    # בונה את dist/ מתוך src/
npm run serve    # שרת לדפי הבדיקה בדפדפן: http://localhost:4789/test/browser/default.html
```

- **מול Hebcal:** כל ימי החג בישראל בשנים 2024 עד 2040, ושעת השקיעה בכל יום של 2026 ו-2027 בירושלים, בחיפה, באילת ובצפת (בטווח של 2 דקות). הנתונים נלקחו מ-[Hebcal](https://www.hebcal.com/) ונשמרו ב-`test/fixtures`, כך שהבדיקות רצות בלי אינטרנט.
- **לוח עברי:** ראש השנה מאומת מול לוח השנה העברי המובנה (`Intl`) לאורך 400 שנה, וכל ימי החג לאורך 300 שנה.
- **מקרי קצה:** חג ביום שישי או ביום ראשון שצמוד לשבת, ראש השנה עם שבת (שלושה ימים), יום כיפור בשבת, מעבר לשעון קיץ ולשעון חורף, מעבר שנה, וטווחי הגדרות. בנוסף יש בדיקת עקביות כל 7 דקות לאורך שנתיים.
- **וורדפרס:** חישוב הזמנים בתוסף (PHP) מושווה לספריית ה-JavaScript על יותר מ-15,000 זמנים, ב-PHP 8.2 שרץ בתוך Node (`@php-wasm/node`). את התוסף עצמו בדקנו על וורדפרס אמיתי עם WordPress Playground.
- **בדפדפן:** `test/browser/*.html`. בעזרת `?fake-date=` ו-`?local-date=` בודקים שעון שגוי במחשב של הגולש, את ההגדרות, ואת הפתיחה מחדש.

`dist/` נשמר במאגר כדי שאפשר יהיה להשתמש בו בלי לבנות. אחרי שינוי ב-`src/` מריצים `npm run build`. הבדיקות ב-GitHub מוודאות שהוא מעודכן.

הצעות ותיקונים יתקבלו בשמחה: פתחו [issue](https://github.com/esterlusti/bein-hashmashot/issues) או pull request.

## רישיון

[MIT](LICENSE): חופשי לשימוש, לשינוי ולהפצה, גם באתרים מסחריים.

---

## English

**Bein Hashmashot** ("twilight") closes a website on Shabbat and on Jewish festivals (one day each, as kept in Israel), using the sunset times in Israel. Zero runtime dependencies; the times are computed in the code itself.

**[Project site: live preview and an install-code generator →](https://esterlusti.github.io/bein-hashmashot/)**

- **Any site:** one script tag gives the closed screen (a twilight sky, rendered in a shadow root). It checks the time against the server's clock and reopens the site by itself.
- **WordPress:** a plugin with a settings screen, which also blocks on the server (503, including REST and admin-ajax).
- **Server guard:** HTTP 503 with `Retry-After` and a Hebrew closed page (JSON for `/api/*`). Built on the web-standard Request/Response, so it runs on Netlify Edge Functions, Cloudflare Workers, Next.js middleware/proxy, Deno and Bun. There is also an Express middleware.

Quick start:

```html
<script src="https://cdn.jsdelivr.net/gh/esterlusti/bein-hashmashot@v0.1.2/dist/bein-hashmashot.min.js" data-city="jerusalem"></script>
```

Server: `npm install bein-hashmashot`, then `createServerGuard(options).handle(request)`. It returns `undefined` to let the request through.

Tested against Hebcal data: every festival day 2024–2040, and daily sunsets in 2026–2027. The WordPress plugin's PHP is checked against the JavaScript on more than 15,000 times. MIT licensed.
