import { lang as routeLang } from 'next/root-params';
import { setLang, type Dict } from '@/lib/i18n';
import { isLang, type Lang } from '@/lib/i18n/config';
import de from './de.json';
import es from './es.json';
import hi from './hi.json';
import zh from './zh.json';

// Only for server components (pages, layouts). Everything that runs in the browser gets its dictionary from LangProvider.
const DICTS: Record<Lang, Dict> = { en: {}, de, es, zh, hi };

// Call it last before the texts, with no "await" in between: await serverLang(); return <h1>{tr('Find people')}</h1>;
export async function serverLang(): Promise<{ lang: Lang; dict: Dict }> {
  const code = await routeLang();
  const lang = isLang(code) ? code : 'en';
  setLang(lang, DICTS[lang]);
  return { lang, dict: DICTS[lang] };
}
