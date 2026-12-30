'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import LangMenu from '@/components/i18n/LangMenu';
import { useLang } from '@/components/i18n/LangProvider';

// Fixed top bar: clear at the top, dark after scrolling
export default function LandingNav() {
  useLang();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`lp-nav ${scrolled ? 'lp-nav-solid' : ''}`}>
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-6">
        <Link href="/" className="lp-display flex items-center gap-2 text-xl font-extrabold text-white">
          <span className="lp-compass" aria-hidden="true">
            <svg viewBox="0 0 32 32">
              <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            {/* a drawing of its own, so only this small square turns */}
            <svg viewBox="0 0 32 32" className="lp-needle">
              <path d="M16 5 L19.5 16 L16 14.2 L12.5 16 Z" fill="#fb923c" />
              <path d="M16 27 L12.5 16 L16 17.8 L19.5 16 Z" fill="currentColor" />
            </svg>
          </span>
          DiveING
        </Link>
        <LangMenu />
      </nav>
    </header>
  );
}
