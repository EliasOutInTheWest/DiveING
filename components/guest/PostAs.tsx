'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import AuthForm from '@/components/AuthForm';
import Glyph from '@/components/Glyph';
import Modal from '@/components/guest/Modal';
import { addReceipt, cleanGuestName, GUEST_NAME_MAX, type GuestKind } from '@/lib/guest';

type Props = {
  kind: GuestKind;
  what: string; // "review", "spot", "photo", "photos"
  title: string; // the place, to find the post again later
  onGuest: (name: string) => Promise<string>; // sends it, gives back the code
  onAccount?: () => void; // the person logged in: post it with the account
  onClose: () => void; // closed without posting
  onDone: () => void; // closed after posting as a guest
  returnTo?: string; // where the link in the confirmation email leads
  savedNote?: string; // what happens to the text while the person makes an account
};

const NAME_KEY = 'dv-guest-name';

// "How do you want to post this?" Shown to everybody without an account (or without a confirmed email).
export default function PostAs({ kind, what, title, onGuest, onAccount, onClose, onDone, returnTo, savedNote }: Props) {
  const { user, isVerified } = useAuth();
  const [step, setStep] = useState<'choose' | 'signup' | 'login' | 'done'>('choose');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');

  useEffect(() => {
    try {
      setName(localStorage.getItem(NAME_KEY) ?? '');
    } catch {}
  }, []);

  // logged in from inside this window: go on with the account
  const went = useRef(false);
  useEffect(() => {
    if (user && isVerified && step !== 'done' && !went.current) {
      went.current = true;
      onAccount?.();
    } else if (user && !isVerified && (step === 'login' || step === 'signup')) {
      setStep('choose'); // logged in, but the email is not confirmed: says so, and a guest name still works
    }
  }, [user, isVerified, step, onAccount]);

  const checked = cleanGuestName(name);
  const shown = 'name' in checked ? checked.name : name.trim();

  async function asGuest() {
    if ('error' in checked) {
      setError(checked.error);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const c = await onGuest(checked.name);
      try {
        localStorage.setItem(NAME_KEY, name.trim());
      } catch {}
      addReceipt({ code: c, kind, title });
      setCode(c);
      setStep('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send it.');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'done') {
    return (
      <Modal label="Sent" onClose={onDone}>
        <GuestThanks what={what} code={code} onDone={onDone} />
      </Modal>
    );
  }

  return (
    <Modal label={`How do you want to post this ${what}?`} onClose={busy ? () => {} : onClose}>
      {step === 'choose' ? (
        <>
          <h2 className="dv-title pr-8 text-xl">How do you want to post your {what}?</h2>
          <p className="mt-1 text-gray-600">Either way, an admin checks it before everyone can see it.</p>

          <section className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
            <h3 className="flex items-center gap-2 font-bold">
              <Glyph name="user" size={18} /> With an account
            </h3>
            {user && !isVerified ? (
              <p className="mt-1 text-gray-600">
                You are logged in, but your email is not confirmed yet. Click the link we sent to <b>{user.email}</b>, then come back.
                {savedNote ? ` ${savedNote}` : ''}
              </p>
            ) : (
              <>
                <p className="mt-1 text-gray-600">It stays on your profile, you can edit or delete it, and you collect XP. Free.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setStep('signup')} className="rounded-full bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-700">
                    Create account
                  </button>
                  <button type="button" onClick={() => setStep('login')} className="rounded-full border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100">
                    I have one, log in
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
            <h3 className="font-bold">Without an account</h3>
            <label className="mt-2 block">
              <span className="mb-1 block text-gray-600">Name to show (or leave it empty for “Guest”)</span>
              <input
                type="text"
                maxLength={GUEST_NAME_MAX}
                placeholder="Guest"
                autoComplete="nickname"
                className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                onKeyDown={(e) => e.key === 'Enter' && !busy && asGuest()}
              />
            </label>
            <p className="dv-warn mt-3">
              <b>Without an account you cannot edit or delete it later.</b> It will not be on your profile either. If you create an account later, only an admin can connect it to your profile.
            </p>
            {error && (
              <p role="alert" className="mt-2 text-red-600">
                {error}
              </p>
            )}
            <button type="button" onClick={asGuest} disabled={busy} className="mt-3 w-full rounded-full border border-sky-600 px-4 py-2 font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-60">
              {busy ? 'Sending…' : `Post as “${shown || 'Guest'}”`}
            </button>
          </section>
        </>
      ) : (
        <>
          <h2 className="dv-title pr-8 text-xl">{step === 'signup' ? 'Create your account' : 'Log in'}</h2>
          {savedNote && <p className="mb-3 mt-1 text-gray-600">{savedNote}</p>}
          <div className="mt-3">
            <AuthForm key={step} wide initialMode={step} onClose={() => setStep('choose')} closeLabel="Back" returnTo={returnTo} savedNote={savedNote} />
          </div>
        </>
      )}
    </Modal>
  );
}

export function GuestThanks({ what, code, onDone }: { what: string; code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full" style={{ background: '#0f766e', color: '#fff' }}>
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <h2 className="dv-title mt-3 text-xl">Thank you, your {what} {what.endsWith('s') ? 'were' : 'was'} sent.</h2>
      <p className="mt-1 text-gray-600">An admin checks it first. After that everyone can see it.</p>
      <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
        <p className="text-gray-600">Your code</p>
        <p className="mt-1 select-all text-2xl font-extrabold tracking-wide">{code}</p>
        <p className="mt-2 text-xs text-gray-600">
          Keep it. If you create an account later, enter it on your profile and an admin can connect this post to you.
        </p>
      </div>
      <div className="mt-4 flex justify-center gap-2">
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true), () => {})}
          className="rounded-full border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100"
        >
          {copied ? 'Copied' : 'Copy code'}
        </button>
        <button type="button" onClick={onDone} className="rounded-full bg-sky-600 px-6 py-2 font-semibold text-white hover:bg-sky-700">
          Done
        </button>
      </div>
    </div>
  );
}

// A small window with only the login, for example when a visitor clicks a heart
export function AuthDialog({ title, onClose, returnTo }: { title: string; onClose: () => void; returnTo?: string }) {
  const { user } = useAuth();
  useEffect(() => {
    if (user) onClose();
  }, [user, onClose]);
  return (
    <Modal label={title} onClose={onClose}>
      <h2 className="dv-title pr-8 text-xl">{title}</h2>
      <div className="mt-3">
        <AuthForm wide initialMode="signup" onClose={onClose} returnTo={returnTo} />
      </div>
    </Modal>
  );
}
