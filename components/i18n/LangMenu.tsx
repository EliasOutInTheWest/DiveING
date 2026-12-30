'use client';

import { useLang } from '@/components/i18n/LangProvider';
import { tr } from '@/lib/i18n';
import { LANG_COOKIE, LANGS, withoutLang } from '@/lib/i18n/config';

// The language menu. What you see is the globe and the name, what you tap is a real <select> on top of it (invisible),
// so every phone and computer opens its own list. The choice is kept in a cookie for a year, proxy.ts reads it and
// serves the pages in that language.
export default function LangMenu({ className = '' }: { className?: string }) {
  const lang = useLang();
  return (
    <label className={`lang-menu ${className}`}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3.4 9h17.2M3.4 15h17.2M12 3c-5 5.4-5 12.6 0 18M12 3c5 5.4 5 12.6 0 18" />
      </svg>
      <span aria-hidden="true">{LANGS.find((l) => l.code === lang)?.name}</span>
      <select
        value={lang}
        aria-label={lang === 'en' ? 'Language' : `${tr('Language')} (Language)`}
        onChange={(e) => {
          document.cookie = `${LANG_COOKIE}=${e.target.value};path=/;max-age=31536000;samesite=lax`;
          // opened with a link like /de/map: go to /map, otherwise the link would choose German again
          const { pathname, search } = window.location;
          if (withoutLang(pathname) !== pathname) window.location.replace(withoutLang(pathname) + search);
          else window.location.reload();
        }}
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}
