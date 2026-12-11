# פלישת התרנגולות

משחק יריות ארקייד אנכי בחלל, בעברית. שחקן אחד או שניים על אותו מסך.

- לשחק בדפדפן: https://israelb014.github.io/plishat-hatarnegolot/
- הורדה (Windows, Linux, Android): https://israelb014.github.io/plishat-hatarnegolot/download.html

## פיתוח

```
npm install
npm run dev          # http://127.0.0.1:4327
npm test
npm run build        # dist/
```

דגלי בדיקה בכתובת: `?level=5` (קפיצה לשלב), `?players=2`, `?boss` (ישר לבוס בשלב בוס), `?bot` (שחקן אוטומטי), `?god`, `?noupdate`.

בדיקת מסכים: `node scripts/qa.mjs http://127.0.0.1:4327/ shots` מול `npm run preview`.

## שחרור

מעלים את הגרסה ב-package.json ודוחפים תג `vX.Y.Z`. GitHub Actions בונה Windows, Linux, Android ואתר, ומפרסם Release.
