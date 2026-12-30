# Languages

The site speaks English, German, Spanish, Chinese and Hindi.

- The English text in the code is the key: `tr('Add spot')`. The translations are in `lib/i18n/de.json`, `es.json`, `zh.json` and `hi.json`.
- A text without a translation is shown in English, nothing breaks.
- How to write texts with values, plurals or bold words is explained at the top of `lib/i18n/index.ts`.

## After changing or adding a text

    node tools/i18n/check.mjs --missing

lists every text that has no translation yet. Add it to the four files. `--clean` removes old entries and sorts the files.
Keep `{values}` and `<1>parts</1>` as they are; `one¦many` holds the two forms of a plural (Chinese has only one).

## A new language

1. add a line in `lib/i18n/config.ts` (and its code in `withoutLang` below it)
2. add `lib/i18n/<code>.json` and import it in `lib/i18n/server.ts`
3. add the code to `LANGS` in `tools/i18n/check.mjs` and run it

## What stays as it is

Everything people write themselves: names, descriptions, reviews, posts, chat, school pages.
The emails from Supabase (confirm your address, new password) are set in the Supabase dashboard.
