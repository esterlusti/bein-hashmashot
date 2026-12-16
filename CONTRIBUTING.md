# תרומה לפרויקט

תודה שאתם רוצים לעזור! כל תיקון, הצעה או דיווח על תקלה יתקבלו בשמחה.

## איך מתחילים

```bash
git clone https://github.com/esterlusti/bein-hashmashot.git
cd bein-hashmashot
npm install
npm test
```

## מבנה הפרויקט

| קובץ | מה יש בו |
|---|---|
| `src/core.js` | חישוב השקיעה, הלוח העברי וחלונות הסגירה, ומסך הסגירה |
| `src/server.js` | החסימה בשרת (Request/Response) ו-middleware ל-Express |
| `src/browser.js` | מסך הסגירה בדפדפן |
| `wordpress/bein-hashmashot/` | תוסף הוורדפרס. `includes/class-calc.php` הוא העתק של החישוב ב-PHP |
| `docs/` | אתר הפרויקט (GitHub Pages) |
| `dist/` | הקבצים הבנויים. **לא עורכים ידנית**, מריצים `npm run build` |

## לפני שליחת Pull Request

1. `npm run build` אחרי כל שינוי ב-`src/`.
2. `npm test`. כל הבדיקות חייבות לעבור.
3. **שינוי בחישוב** ב-`src/core.js` צריך להיעשות גם ב-`wordpress/bein-hashmashot/includes/class-calc.php`. הבדיקה `test/php.test.js` משווה ביניהם.
4. **שינוי במסך הסגירה:** בדקו אותו בדפדפן עם `npm run serve` ו-`?bein-hashmashot-preview`, גם במסך של טלפון.

## עקרונות

- **אין תלויות בזמן ריצה.** הספרייה צריכה לרוץ בכל מקום, מדפדפן ועד Edge Function.
- **בספק, לא סוגרים.** הגדרות שגויות לא יסגרו אתר בטעות ביום חול.
- **הזמנים הם לסגירת אתר, לא פסק הלכה.** את הדקות קובעים בעלי האתר לפי הוראת רב.
