// The languages of the site. To add one: a line here, a dictionary lib/i18n/<code>.json (see tools/i18n/README.md)
// and its import in server.ts.
export const LANGS = [
  { code: 'en', name: 'English', locale: undefined }, // undefined: dates the way the browser is set up (US, UK, Canada …)
  { code: 'de', name: 'Deutsch', locale: 'de' },
  { code: 'es', name: 'Español', locale: 'es' },
  { code: 'zh', name: '中文', locale: 'zh-CN' },
  { code: 'hi', name: 'हिन्दी', locale: 'hi' },
] as const;
export type Lang = (typeof LANGS)[number]['code'];
export const LANG_COOKIE = 'lang';
export const isLang = (s: string | undefined | null): s is Lang => LANGS.some((l) => l.code === s);

// "de-AT,de;q=0.9,en;q=0.8" -> de
export function browserLang(header: string | null): Lang {
  const wanted = (header ?? '')
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=');
      return { code: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  for (const { code } of wanted) if (isLang(code)) return code;
  return 'en';
}

// the pages live in app/[lang]; proxy.ts hides that part, so it must never show up in a path we compare with
export const withoutLang = (path: string) => path.replace(/^\/(en|de|es|zh|hi)(?=\/|$)/, '') || '/';
