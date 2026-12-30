'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { fmtDate, PLAN, startCheckout } from '@/lib/billing';
import { tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

// "Posting photos and videos needs DiveING Plus" with the button to start the free trial.
// variant "modal" = pop-up over the page, "inline" = small box inside a panel.
export default function PlusPrompt({ variant = 'inline', onClose }: { variant?: 'modal' | 'inline'; onClose?: () => void }) {
  useLang();
  const { user, isVerified, access, quota } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const ended = access.status !== 'none' && !access.can_post_media;
  const canTrial = !access.had_trial;

  async function go() {
    setBusy(true);
    setError('');
    try {
      await startCheckout(); // leaves the page
    } catch (e) {
      setError(e instanceof Error ? tr(e.message) : tr('Something went wrong.'));
      setBusy(false);
    }
  }

  const body = (
    <div className="text-sm">
      <div className="dv-title text-lg">
        {user && isVerified ? tr('You used your {limit} free uploads this month', { limit: quota?.limit ?? PLAN.freeUploads }) : tr('Post photos and videos')}
      </div>
      <p className="mt-1 text-gray-600">
        {tr('{name} gives you unlimited photos and videos, videos up to {seconds} seconds, a boost in the feed, +{xpBoost}% XP, {plusMedals} medal slots, a golden profile frame and your own logbook. {x} Cancel any time.', { name: PLAN.name, seconds: PLAN.plusVideo.seconds, xpBoost: PLAN.xpBoost, plusMedals: PLAN.plusMedals, x: canTrial ? tr('{trialDays} days free, then {price} per month.', { trialDays: PLAN.trialDays, price: PLAN.price }) : tr('{price} per month.', { price: PLAN.price }) })}
      </p>
      {quota?.resets_at && (
        <p className="mt-1 text-xs text-gray-500">{tr('Or wait: you get {limit} new free uploads on {fmtDate}.', { limit: quota.limit, fmtDate: fmtDate(quota.resets_at) })}</p>
      )}
      {ended && access.purge_at && (
        <p className="mt-2 rounded-lg bg-amber-500/15 px-3 py-2 text-xs text-amber-700">
          {trx('Your subscription ended. The photos and videos you posted with {name} will be deleted on <1>{fmtDate}</1> unless you subscribe again.', [<b />], { name: PLAN.name, fmtDate: fmtDate(access.purge_at) })}
        </p>
      )}

      {!user ? (
        <p className="mt-3 text-gray-600">{tr('Log in or sign up first (top right), then you can start your free trial.')}</p>
      ) : !isVerified ? (
        <p className="mt-3 text-gray-600">{tr('Please confirm your email address first, then you can start your free trial.')}</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={go}
            disabled={busy}
            className="rounded-full bg-sky-600 px-5 py-2 font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {busy ? tr('Opening…') : canTrial ? tr('Start {trialDays} days free', { trialDays: PLAN.trialDays }) : tr('Subscribe')}
          </button>
          <Link href="/subscribe" className="text-xs font-medium text-sky-700 hover:underline">
            {tr('See what is included')}
          </Link>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );

  if (variant === 'inline') {
    return <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3">{body}</div>;
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="dv-glass dv-pop w-full max-w-sm rounded-3xl bg-white p-5 text-gray-900" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-end">
          <button onClick={onClose} aria-label={tr('Close')} className="rounded px-2 text-2xl leading-none text-gray-500 hover:text-gray-900">
            ×
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}
