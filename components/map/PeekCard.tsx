'use client';

import Glyph from '@/components/Glyph';
import { activityOf, deepColor } from '@/lib/activities';
import type { School, Spot } from '@/lib/types';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Props = {
  kind: 'spot' | 'school';
  item: Spot | School;
  pending: boolean;
  onDetails: () => void;
  onApprovals: () => void;
  onClose: () => void;
};

// Phones: the details fill the whole screen. An admin who taps "Show on the map" wants to see the place itself,
// so this small card stands in for them and leaves the map free.
export default function PeekCard({ kind, item, pending, onDetails, onApprovals, onClose }: Props) {
  useLang();
  const a = activityOf(item.activity);
  return (
    <div className="dv-glass absolute inset-x-3 z-20 rounded-3xl p-4" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)', background: '#0c2437' }} role="dialog" aria-label={item.name}>
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white" style={{ backgroundColor: kind === 'spot' ? deepColor(a.color) : '#c2410c' }}>
          <Glyph name={kind === 'spot' ? a.value : 'school'} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="dv-title break-words text-lg leading-tight">{item.name}</h2>
          <p className="mt-0.5 text-xs opacity-80">
            {kind === 'spot' ? a.spot : tr('School, rental or shop')}, {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
          </p>
          {pending && <span className="dv-wait mt-1.5">{tr('Waiting for approval')}</span>}
        </div>
        <button type="button" onClick={onClose} aria-label={tr('Close')} className="-mr-1 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-2xl leading-none">
          ×
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onApprovals} className="min-h-11 flex-1 rounded-full bg-teal-600 px-4 text-sm font-semibold text-white">
          {tr('Back to approvals')}
        </button>
        <button type="button" onClick={onDetails} className="min-h-11 rounded-full border border-white/30 px-5 text-sm font-semibold">
          {tr('Details')}
        </button>
      </div>
    </div>
  );
}
