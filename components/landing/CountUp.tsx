'use client';

import { useEffect, useState } from 'react';
import { useInView } from '@/components/landing/hooks';
import { useLang } from '@/components/i18n/LangProvider';
import { locale } from '@/lib/i18n';

// Number that counts up once it is on screen
export default function CountUp({ value, duration = 1600 }: { value: number; duration?: number }) {
  useLang();
  const [ref, seen] = useInView<HTMLSpanElement>(0.4);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!seen) return;
    if (value === 0) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, value, duration]);

  return (
    <span ref={ref} aria-label={String(value)}>
      {shown.toLocaleString(locale() ?? 'en-US')}
    </span>
  );
}
