# CLAUDE.md — מחולל דפי אקורדים (Guitar Chord Sheet Generator)

## מבנה האפליקציה
- אפליקציה בקובץ HTML יחיד: `index.html` (CSS של Tailwind מוטמע, בלי build). נפרסת ב-GitHub Pages: https://deankilll.github.io/guitar-chord-sheet/
- קבצים נוספים: `sw.js` (service worker, רשת קודם ואז cache לעבודה offline), `manifest.json` + `icons/` (PWA), `.nojekyll`, `versions/` (העתקים ממוספרים).
- בתוך `index.html`:
  - `<script id="engine">` — מנוע התיאוריה/הציור (אקורדים, דיאגרמות, SVG, ייצוא).
  - סקריפט ראשי — מצב (`LS_KEY = 'guitar-chord-sheet-v1'`), ספרייה (`LIB_KEY = 'guitar-chord-sheet-library-v1'`), שפה, עורך, הדפסה/ייצוא.
  - פאנלים: עורך, דף אקורדים (`#sheetPanel`), צ'ארט (`#chartPanel`).
  - מצב תלמיד (`?student=1`, נפתח מדף התלמיד) ושליחת שיר לתלמיד.
- ממשק: עברית RTL כברירת מחדל, מתג לאנגלית (`#langBtn`), מצב כהה, תצוגת מובייל (פאנלים) ומחשב.

## מספר גרסה — איפה הוא מופיע (פורמט `1.0.N`; כרגע 1.0.56)
יש לעדכן את כולם באותו commit:
1. `index.html` — פוטר (`<span dir="ltr">vX</span>`, קרדיט "נוצר על ידי דין קילשטיין").
2. `index.html` — הערות הגרסה בקוד (`/* ---- vX ...` ו-`/* vX student mode */`) אם קיימות; בגרסה חדשה מוסיפים הערה לשינוי.
3. `sw.js` — הערת הכותרת ו-`const VERSION = 'gcs-vX'` (חייב להשתנות כדי שה-cache יתרענן).
4. קובץ ההעתק החדש ב-`versions/`.
לפני סיום: `grep -rn "1\.0\.<הישנה>" index.html sw.js` — לוודא שלא נשאר מספר ישן.

## כללי עבודה
1. בכל עדכון מעלים את הגרסה ב-1 בכל מקום שהיא מופיעה, כולל הקרדיט בפוטר.
2. שומרים העתק ממוספר של הקובץ הראשי ב-`versions/guitar-chord-sheet-vX.html` (`cp index.html versions/...`) ומכלילים אותו באותו commit.
3. ממשק בעברית כברירת מחדל (מתג לאנגלית), כותרות ממורכזות, בלי טקסט הסבר מיותר, שמות אקורדים פשוטים ומקובלים.
4. סולמות ואקורדים לפי מעגל הקווינטות: סימני המפתח קובעים אם כותבים דיאזים או במולים (ראו גם skill `theory-spelling`).
5. דיאגרמות: עד 4 אצבעות; X/O רק מעל הסרגל; ברה רק אם צוירה או שאין ברירה.
6. בודקים את התוצאה ברוחב 390 וברוחב 1280 פיקסלים (Playwright מותקן).
7. מסכמים כל עדכון בעברית, כולל החלטות שהתקבלו בלי שאלה.
8. עובדים על ענף. אחרי push נותנים קישור תצוגה לפי hash: `git rev-parse HEAD` →
   `https://raw.githack.com/deankilll/guitar-chord-sheet/<hash>/<file>`
9. אסור לדחוף ל-`main` בלי אישור מפורש של דין. בסוף עבודה מבקשים אישור למיזוג.

## מה אסור לשבור
- קובץ יחיד עצמאי: אין build, אין תלות שדורשת שרת (חוץ מגופנים מ-Google Fonts; האפליקציה חייבת לעבוד גם בלי).
- עבודה offline ו-PWA: `sw.js` ו-`manifest.json` תקינים, רשימת `CORE` מעודכנת אם נוספו קבצים.
- תאימות לאחור של אחסון: מפתחות `LS_KEY`/`LIB_KEY` ומבנה הנתונים השמורים (שירים וספרייה של המשתמש) — לא משנים שם ולא שוברים מבנה בלי מיגרציה.
- מצב תלמיד (`?student=1`), שליחת שיר לתלמיד וקבלת שיר מדף התלמיד.
- RTL/LTR: עברית RTL, אקורדים ושדות חיפוש/שם LTR; מתג השפה.
- הדפסה (`no-print`) וייצוא (תמונה/PDF/SVG).
- כפתורים בגובה מינימלי 44px במובייל; כותרות ממורכזות.
- לא משנים קוד שלא קשור לבקשה; שינויים ממוקדים ולא כתיבה מחדש.

## Testing
- Run the tests for what you changed, once. Run the full suite once at the end.
- Don't benchmark, compare old and new, or re-run passing tests unless asked.
- Do what was asked. If you notice other work worth doing, list it at the end and leave it alone.
- For a bug that's hard to reproduce, or a risky change like a migration, check as much as needed.
- The 390px and 1280px checks (rule 6) still apply.

## פורמט commit
- שורה ראשונה: `vX.Y.Z: <תיאור קצר באנגלית>` (למשל `v1.0.57: fix barre rendering on 5th fret`).
- commit אחד לעדכון, הכולל: שינוי הקוד, העלאת גרסה (`index.html`, `sw.js`) וההעתק ב-`versions/`.
- שורות הייחוס שמתווספות ל-commit (Co-Authored-By / Claude-Session) כפי שנדרש בסשן.
