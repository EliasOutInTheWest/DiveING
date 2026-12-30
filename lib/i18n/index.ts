import { LANGS, type Lang } from '@/lib/i18n/config';

// Translations. The English text in the code is the key:   tr('Add spot')
// With values:                                             tr('Joined {date}', { date })
// One or many:                                             trn('{n} spot', '{n} spots', n)
// With bold parts, links …:                                trx in rich.tsx
// The same English word with two meanings:                 tr('Open##verb')   (the part after ## is never shown)
// Lists with texts at the top of a file:                   live([...], 'label')
// A text without a translation simply stays English. After changing texts run: node tools/i18n/check.mjs

export type Dict = Record<string, string>;
type Value = string | number | null | undefined;

// In the browser there is one language per page load. On the server many pages are made at the same time, so there every
// component calls useLang() (LangProvider.tsx) or serverLang() (server.ts) first: that sets these two for its own run.
let lang: Lang = 'en';
let dict: Dict = {};
export function setLang(to: Lang, words: Dict) {
  lang = to;
  dict = words;
}
export const currentLang = () => lang;
// for dates and numbers
export const locale = (): string | undefined => LANGS.find((l) => l.code === lang)?.locale;

export const find = (text: string) => dict[text] ?? text.split('##')[0];
export const fill = (text: string, values?: Record<string, Value>) => (values ? text.replace(/\{(\w+)\}/g, (all, k: string) => (k in values ? String(values[k] ?? '') : all)) : text);

export const tr = (text: string, values?: Record<string, Value>) => fill(find(text), values);
// 5.4 or 5,4
export const dec = (n: number, digits = 1) => n.toLocaleString(locale() ?? 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
// Only marks a text for the dictionary (tools/i18n/check.mjs), it is translated later with tr(variable).
export const later = <T extends string>(text: T): T => text;
// "Dive spot" in the middle of a sentence: "dive spot". German nouns keep their capital letter.
export const lower = (text: string) => (lang === 'de' ? text : text.toLowerCase());

// the dictionary holds both forms in one entry: "vor 1 Tag¦vor {n} Tagen"
export function manyOf(one: string, many: string, n: number) {
  const forms = (dict[`${one}¦${many}`] ?? `${one}¦${many}`).split('¦');
  const first = forms.length === 1 || new Intl.PluralRules(locale() ?? 'en').select(n) === 'one';
  return first ? forms[0] : forms[1];
}
export const trn = (one: string, many: string, n: number, values?: Record<string, Value>) => fill(manyOf(one, many, n), { n, ...values });

// Lists at the top of a file are made once, before anybody has chosen a language. This turns their texts into little
// functions that look up the translation at the moment they are read. For everybody who uses them nothing changes.
export function live<T extends object>(list: T, ...keys: string[]): T {
  const walk = (o: unknown) => {
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) {
      const at = o as Record<string, unknown>;
      const v = at[k];
      if (keys.includes(k) && typeof v === 'string') Object.defineProperty(o, k, { enumerable: true, configurable: true, get: () => tr(v) });
      else if (keys.includes(k) && Array.isArray(v) && v.every((x) => typeof x === 'string')) Object.defineProperty(o, k, { enumerable: true, configurable: true, get: () => v.map((x) => tr(x)) });
      else walk(v);
    }
  };
  walk(list);
  return list;
}
// a plain record "key: text"
export const liveMap = <T extends Record<string, string>>(map: T): T => live(map, ...Object.keys(map));
