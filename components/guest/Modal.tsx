'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

// A window over the whole page. It is attached to the page itself, so panels cannot cut it off.
export default function Modal({ label, onClose, children, wide }: { label: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useLang();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="dv fixed inset-0 z-[90] overflow-y-auto bg-black/70 text-left" role="dialog" aria-modal="true" aria-label={label} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pointer-events-none flex min-h-full items-end justify-center p-3 sm:items-center">
        <div className={`dv-sheet dv-pop pointer-events-auto relative w-full rounded-3xl p-5 text-sm ${wide ? 'max-w-2xl md:max-w-4xl' : 'max-w-md'}`}>
          <button type="button" onClick={onClose} aria-label={tr('Close')} className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full text-2xl leading-none text-gray-500 hover:bg-gray-100">
            ×
          </button>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
