'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { setLang, type Dict } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n/config';

const Ctx = createContext<{ lang: Lang; dict: Dict }>({ lang: 'en', dict: {} });

// around the whole site (app/[lang]/layout.tsx)
export default function LangProvider({ lang, dict, children }: { lang: Lang; dict: Dict; children: ReactNode }) {
  setLang(lang, dict);
  return <Ctx.Provider value={{ lang, dict }}>{children}</Ctx.Provider>;
}

// First line of every component that shows text. It makes tr() speak the language of this page (see lib/i18n/index.ts).
export function useLang(): Lang {
  const { lang, dict } = useContext(Ctx);
  setLang(lang, dict);
  return lang;
}
