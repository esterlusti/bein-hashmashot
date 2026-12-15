# shabbat-guard — סגירת אתר בשבת ובחג

רכיב קוד פתוח שסוגר את האתר שלכם בשבת ובחגים, לפי הזמנים בישראל. בלי תלויות חיצוניות, בלי שרת חיצוני ובלי API. הזמנים מחושבים בקוד עצמו.

- **לפי שעון ישראל.** כניסת השבת ויציאתה מחושבות לפי השקיעה בעיר שתבחרו בישראל. לא משנה איפה הגולש נמצא ומה השעה במחשב שלו.
- **שבת וחגים.** כולל ראש השנה (יומיים), יום הכיפורים, סוכות, שמיני עצרת, פסח, שביעי של פסח ושבועות, יום אחד כמנהג ארץ ישראל. שבת וחג סמוכים מתאחדים לסגירה אחת.
- **שתי שכבות:**
  1. **חסימה בשרת**: בזמן הסגירה השרת מחזיר דף סגירה עם קוד 503, כך שהאתר באמת לא פועל, כולל ה-API. מנועי חיפוש מבינים שמדובר בסגירה זמנית, והדירוג לא נפגע.
  2. **מסך סגירה בדפדפן**: גולש שהאתר פתוח אצלו כשהשבת נכנסת יראה את מסך הסגירה מיד, וגם האתר יחזור לבד במוצאי שבת.

## מסך הסגירה

שמיים של כניסת שבת: כחול עמוק למעלה, ואור חם אחרון באופק. שלושה כוכבים מופיעים בזה אחר זה, כמו צאת הכוכבים שבמוצאי שבת, הזמן שבו האתר נפתח מחדש. הגופן הוא Bona Nova, גופן ספרותי עם אופי, חינמי מ-Google Fonts.
מתחת לכותרת מופיעות שתי שורות: שהאתר סגור, ומתי בדיוק ייפתח מחדש.
המסך מוצג בשכבה נפרדת (Shadow DOM), כך שהעיצוב של האתר עצמו לא משפיע עליו. הגופן נטען רק כשהמסך מוצג, ולכן בימי חול לא נשלחת שום בקשה חיצונית.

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
| `exclude` | `[]` | (בשרת) נתיבים שנשארים פתוחים, למשל webhook של חברת סליקה |
| `allowPreview` | `false` | (בשרת) תצוגה מקדימה של דף הסגירה מהשרת. `true` פותח אותה לכולם, ומחרוזת סודית דורשת `?shabbat-guard-preview=<הסוד>` |
| `keepCrawlerFilesOpen` | `true` | (בשרת) משאיר פתוחים את `/robots.txt` ו-`/.well-known/`. כשקובץ `robots.txt` מחזיר שגיאה, גוגל מפסיק לסרוק את כל האתר |

ברירות המחדל משאירות מרווח ביטחון נדיב לפני השבת ואחריה. את מספר הדקות המדויק כדאי לקבוע לפי הוראת רב.

**ערים:** `jerusalem`, `tel-aviv`, `bnei-brak`, `haifa`, `beer-sheva`, `ashdod`, `petah-tikva`, `netanya`, `beit-shemesh`, `modiin-illit`, `elad`, `tiberias`, `safed`, `eilat`.

## התקנה

הקבצים הבנויים נמצאים בתיקייה `dist/`:
- `dist/shabbat-guard.js`: לדפדפן, תגית `<script>` רגילה.
- `dist/shabbat-guard-server.js`: לשרת, מודול ES עם כל הלוגיקה בקובץ אחד.

### 1. מסך סגירה בדפדפן (לכל אתר)

מעתיקים את `dist/shabbat-guard.js` לאתר ומוסיפים כמה שיותר גבוה ב-`<head>`:

```html
<script src="/shabbat-guard.js" data-city="jerusalem" data-site-name="שם האתר"></script>
```

אפשר להשתמש בכל ההגדרות כמאפייני `data-`, למשל `data-close-before-sunset="40"`, `data-holidays="false"`, `data-title="..."`.
הסקריפט בודק את השעה מול השרת (כותרת `Date`). כך גם שעון שגוי במחשב של הגולש לא יפתח את האתר בשבת.

> שכבה זו לבדה אינה מספיקה: מי שמכבה JavaScript או נכנס ל-API ישירות יעבור אותה. כדי לסגור את האתר באמת, הוסיפו גם חסימה בשרת.

### 2. חסימה בשרת

**Netlify (מומלץ לאתרים על Netlify, כולל Next.js ו-Vite):**
1. צרו את התיקייה `netlify/edge-functions/shabbat-guard/`.
2. העתיקו אליה את `dist/shabbat-guard-server.js`, ואת [examples/netlify-edge/shabbat-guard.js](examples/netlify-edge/shabbat-guard.js) בשם `index.js`.

הפונקציה רצה לפני כל בקשה לאתר, לפני הקבצים הסטטיים, פונקציות השרת ו-Next.js.

**Next.js (בכל אחסון):** ראו [examples/nextjs/proxy.js](examples/nextjs/proxy.js).

**Cloudflare Workers** (מתאים לכל אתר שהדומיין שלו עובר דרך Cloudflare): ראו [examples/cloudflare-worker/worker.js](examples/cloudflare-worker/worker.js).

**Node / Express:**

```js
import { expressMiddleware } from 'shabbat-guard/server';
app.use(expressMiddleware({ city: 'jerusalem', exclude: ['/webhooks'] }));
```

בקשות לנתיבים שמתחילים ב-`/api/`, ובקשות שמבקשות JSON, מקבלות תשובת JSON במקום דף HTML:

```json
{ "error": "closed_for_shabbat", "closed": true, "opensAt": "2026-12-19T15:54:00.000Z" }
```

### 3. בדיקה

כדי לראות את מסך הסגירה בכל יום בשבוע, מוסיפים לכתובת `?shabbat-guard-preview`, למשל `https://example.com/?shabbat-guard-preview`. בברירת המחדל זה מציג את המסך של הסקריפט בדפדפן. כדי לראות גם את דף הסגירה שהשרת מחזיר, מגדירים `allowPreview` עם מחרוזת סודית. כך אף אחד אחר לא יוכל לשתף קישור שמציג את האתר כסגור ביום חול.

## שימוש בקוד

```js
import { getStatus } from 'shabbat-guard';

const s = getStatus(new Date(), { city: 'haifa' });
if (s.closed) console.log('סגור עד', new Date(s.opensAt));
else console.log('הסגירה הבאה', new Date(s.nextClosure.closesAt));
```

`getStatus` מחזיר `{ closed, closesAt, opensAt, shabbat, festivals, endsOnShabbat }` בזמן סגירה, או `{ closed: false, nextClosure }` בזמן פתיחה.

## איך זה מחושב

- **שקיעה:** משוואת הזריחה והשקיעה (בקירוב של NOAA), בגובה פני הים. הדיוק הוא בטווח של כדקה. הבדיקות משוות את התוצאות ל-Hebcal בירושלים, בחיפה ובאילת.
- **לוח עברי:** חישוב ראש השנה לפי המולד והדחיות. הבדיקות מאמתות אותו מול לוח השנה העברי המובנה (`Intl`) לאורך 400 שנה, ואת כל ימי החג לאורך 300 שנה.
- **חלון הסגירה של כל יום סגור:** מ-`closeBeforeSunset` דקות לפני השקיעה של היום הקודם, עד `openAfterSunset` דקות אחרי השקיעה של היום עצמו.

## הערות

- **שעון שגוי במחשב של הגולש:** הסקריפט בודק את השעה מול השרת בבקשת `HEAD` קטנה לקובץ הסקריפט עצמו, ושומר את התיקון ליממה. כך גם הדף הבא נפתח לפי השעה הנכונה.
- **שירותים שצריכים לפעול גם בשבת:** בדיקות זמינות (health check), `sitemap.xml` ו-webhooks של חברות סליקה. הוסיפו אותם ל-`exclude`, אחרת התראות זמינות יופעלו בכל שבת.
- **Middleware קיים:** ב-Netlify, middleware של Next.js רץ לפני ה-Edge Function. אם יש לכם `middleware`/`proxy` שמחזיר תשובה בעצמו, הבקשות האלה לא יעברו דרך החסימה, אז הוסיפו את הבדיקה גם שם.

- **מטמון:** התשובה בזמן הסגירה נשלחת עם `Cache-Control: no-store`, כדי ש-CDN לא ישמור את דף הסגירה. אם יש לכם מטמון דפים שמגיש HTML לפני שהקוד רץ, הסקריפט בדפדפן עדיין יכסה את הדף.
- **משימות מתוזמנות:** הרכיב חוסם בקשות לאתר. משימות מתוזמנות שרצות בשרת, כמו שליחת מיילים אוטומטית, לא נעצרות, וצריך לטפל בהן בנפרד, למשל בבדיקה עם `getStatus()` לפני שהן רצות.

## בדיקות

```bash
npm test        # כל הבדיקות האוטומטיות
npm run build   # בונה את dist/
```

- **מול Hebcal:** כל ימי החג בישראל בשנים 2024 עד 2040, ושעת השקיעה בכל יום של 2026 ו-2027 בירושלים, בחיפה, באילת ובצפת (בטווח של 2 דקות). הנתונים שמורים ב-`test/fixtures`, כך שהבדיקות רצות בלי אינטרנט.
- **לוח עברי:** ראש השנה מאומת מול `Intl` לאורך 400 שנה, וכל ימי החג לאורך 300 שנה.
- **מקרי קצה:** חג ביום שישי או ביום ראשון שצמוד לשבת, ראש השנה שנמשך שלושה ימים עם שבת, יום כיפור בשבת, מעבר לשעון קיץ ולשעון חורף, מעבר שנה, הגדרות שמגיעות כמחרוזות ממאפייני `data-`, ובדיקת עקביות כל 7 דקות לאורך שנתיים.
- **בדפדפן:** `test/browser/*.html` הם דפי בדיקה ידניים. בודקים בהם שעון שגוי במחשב של הגולש (מול כותרת `Date` של השרת), את ההגדרות, ואת הפתיחה מחדש אחרי השבת.

## English

`shabbat-guard` closes a website on Shabbat and on Jewish festivals (one day each, as kept in Israel), using the sunset times in Israel. It works in two layers: a server-side guard that returns HTTP 503 with a closed page, and a browser overlay. The server guard is built on the web-standard Request/Response, so it runs on Netlify Edge, Cloudflare Workers, Next.js middleware/proxy and Express. Zero dependencies. MIT licensed. See the examples folder.
