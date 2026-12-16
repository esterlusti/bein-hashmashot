=== בין השמשות — Bein Hashmashot ===
Contributors: beinhashmashot
Tags: shabbat, sabbath, jewish, israel, holidays
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 0.1.2
License: MIT
License URI: https://opensource.org/licenses/MIT

סוגר את האתר בשבת ובחגים לפי הזמנים בישראל. Closes your site on Shabbat and Jewish festivals, by the times in Israel.

== Description ==

סוגר את האתר בשבת ובחגים, לפי השקיעה בעיר שתבחרו בישראל.

* מסך סגירה לגולשים: שמיים של כניסת שבת, ושעת הפתיחה מחדש.
* חסימה בשרת: כל בקשה בזמן הסגירה מקבלת קוד 503 (סגור זמנית), כולל ה-REST API ו-admin-ajax. מנועי חיפוש מבינים שזו סגירה זמנית.
* שבת וחגים: ראש השנה, יום הכיפורים, סוכות, שמיני עצרת, פסח, שביעי של פסח ושבועות, כמנהג ארץ ישראל.
* מנהלי האתר תמיד יכולים להתחבר ולעבוד בלוח הבקרה.
* עובד גם עם תוספי מטמון: הסקריפט בדף מכסה את התוכן גם כשהדף מוגש מהמטמון.

Closes the site on Shabbat and on the Jewish festivals kept in Israel, from sunset in the city you choose. Visitors see a closed screen; every request during a closure gets HTTP 503 with Retry-After. Administrators can always log in.

Open source: https://github.com/esterlusti/bein-hashmashot

== Installation ==

1. תוספים ← הוספת תוסף ← העלאת תוסף, ובוחרים את הקובץ bein-hashmashot.zip.
2. מפעילים את התוסף.
3. הגדרות ← בין השמשות: בוחרים עיר, ובודקים בשורת המצב מתי הסגירה הבאה.

== Frequently Asked Questions ==

= איך רואים את מסך הסגירה בלי לחכות לשבת? =
בהגדרות התוסף יש קישור "תצוגה מקדימה של מסך הסגירה".

= webhook של חברת סליקה צריך לעבוד גם בשבת =
הוסיפו את הנתיב שלו ל"נתיבים שנשארים פתוחים".

= משימות מתוזמנות (wp-cron) =
wp-cron ממשיך לרוץ. התוסף חוסם בקשות של גולשים, לא משימות ברקע.

== Changelog ==

= 0.1.2 =
* מסך הסגירה לא נשאר תקוע כשהשעון במחשב של הגולש שגוי.
* אתרים בתת-תיקייה: הנתיבים שנשארים פתוחים (כמו מפת האתר) עובדים.
* כותרת דף הסגירה ביום הכיפורים ובראש השנה: "גמר חתימה טובה" ו"שנה טובה".

= 0.1.1 =
* ללא שינוי בהתנהגות. גרסה משותפת עם חבילת ה-npm.

= 0.1.0 =
* גרסה ראשונה.
