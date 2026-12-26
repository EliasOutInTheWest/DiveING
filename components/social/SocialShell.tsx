'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import AuthBox from '@/components/AuthBox';
import AuthProvider from '@/components/AuthProvider';
import Logo from '@/components/nav/Logo';
import AppNav from '@/components/nav/AppNav';
import { font } from '@/components/theme/font';
import '@/components/theme/theme.css';

// Top bar + page frame for the profile, people and settings pages
export default function SocialShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <AuthProvider>
      <div className={`dv dv-page ${font.variable}`}>
        <header className="dv-head">
          <nav className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <Link href="/" aria-label="DiveING, start page">
              <Logo />
            </Link>
            <AuthBox className="relative" />
          </nav>
        </header>
        <main className={`mx-auto px-4 pb-32 pt-6 min-[900px]:pt-10 ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>{children}</main>
        <AppNav />
      </div>
    </AuthProvider>
  );
}
