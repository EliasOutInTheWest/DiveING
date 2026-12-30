'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { dropReceipt, readReceipts, requestConnect, type GuestReceipt } from '@/lib/guest';
import { ago, KIND_LABEL, type QueueKind } from '@/lib/moderation';
import { tr, trn } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Sent = { kind: QueueKind; id: string; title: string | null; status: 'pending' | 'declined'; note: string | null; created_at: string };

// On your own profile: what waits for an admin, what was declined, and guest posts you can bring over.
export default function MySubmissions() {
  useLang();
  const { guestPosts } = useAuth();
  const [sent, setSent] = useState<Sent[]>([]);
  const [receipts, setReceipts] = useState<GuestReceipt[]>([]);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('my_submissions');
    setSent((data as Sent[] | null) ?? []);
    setReceipts(readReceipts());
  }, []);
  useEffect(() => {
    if (guestPosts) load();
  }, [load, guestPosts]);

  if (!guestPosts) return null;

  async function ask(c: string) {
    setMsg('');
    try {
      const n = await requestConnect(c);
      setBad(n === 0);
      if (n === 0) {
        setMsg(tr('No open guest post has this code. Maybe it was declined or is already connected.'));
        return;
      }
      setMsg(trn('Sent. An admin checks it and then connects the post to your profile.', 'Sent. An admin checks it and then connects the {n} posts to your profile.', n));
      setCode('');
      dropReceipt(c);
      setReceipts(readReceipts());
    } catch (e) {
      setBad(true);
      setMsg(e instanceof Error ? tr(e.message) : tr('That did not work.'));
    }
  }

  const waiting = sent.filter((s) => s.status === 'pending');
  const declined = sent.filter((s) => s.status === 'declined');

  return (
    <section className="dv-glass dv-rise mt-4 rounded-3xl p-4 text-sm" aria-label={tr('Your posts and the approval')}>
      {waiting.length > 0 && (
        <>
          <h2 className="font-bold">{tr('Waiting for approval')}</h2>
          <ul className="mb-3 mt-2 space-y-1.5">
            {waiting.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-2">
                <span className="dv-wait">{KIND_LABEL[s.kind]}</span>
                <span className="min-w-0 break-words">{s.title}</span>
                <span className="text-xs text-gray-500">{ago(s.created_at)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {declined.length > 0 && (
        <>
          <h2 className="font-bold">{tr('Not approved')}</h2>
          <ul className="mb-3 mt-2 space-y-1.5">
            {declined.map((s) => (
              <li key={`${s.id}-${s.created_at}`}>
                {KIND_LABEL[s.kind]}: {s.title} <span className="text-xs text-gray-500">{ago(s.created_at)}</span>
                <span className="block text-gray-600">{s.note ? tr('Reason: {note}', { note: tr(s.note) }) : tr('No reason was given.')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {receipts.length > 0 && (
        <>
          <h2 className="font-bold">{tr('Posted as a guest on this device')}</h2>
          <ul className="mb-2 mt-2 space-y-2">
            {receipts.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 break-words">
                  {KIND_LABEL[r.kind]}: {r.title} <span className="text-xs text-gray-500">{r.code}</span>
                </span>
                <button type="button" onClick={() => ask(r.code)} className="rounded-full bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700">
                  {tr('Ask to connect')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {open ? (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) void ask(code.trim().toUpperCase());
          }}
        >
          <input type="text" placeholder={tr('DV-XXXX-XXXX')} aria-label={tr('Code of your guest post')} autoCapitalize="characters" className="min-w-0 flex-1 rounded border border-gray-300 bg-white px-3 py-2 text-gray-900" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" disabled={!code.trim()} className="rounded-full bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
            {tr('Ask to connect')}
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="font-semibold text-sky-700 hover:underline">
          {tr('Posted something without an account? Enter your code')}
        </button>
      )}
      {msg && (
        <p role="status" className={`mt-2 ${bad ? 'text-red-600' : 'text-green-700'}`}>
          {msg}
        </p>
      )}
    </section>
  );
}
