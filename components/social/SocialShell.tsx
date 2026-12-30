'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import AuthBox from '@/components/AuthBox';
import AuthProvider from '@/components/AuthProvider';
import '@/components/theme/theme.css';
import LangMenu from '@/components/i18n/LangMenu';
import { useLang } from '@/components/i18n/LangProvider';

// Top bar + page frame for the profile, people and settings pages
export default function SocialShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  useLang();
  return (
    <AuthProvider>
      <div className={`dv dv-page`}>
        <header className="dv-glass sticky top-0 z-20 !rounded-none">
          <nav className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5">
            <Link href="/" className="dv-logo">
              DiveING
            </Link>
            <div className="flex items-center gap-2">
              <LangMenu className="lang-small" />
              <AuthBox className="relative" />
            </div>
          </nav>
        </header>
        <main className={`dv-rise mx-auto px-4 pb-32 pt-6 ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>{children}</main>
      </div>
    </AuthProvider>
  );
}
