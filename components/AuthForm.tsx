'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { CERT_AGENCIES, CERT_LEVELS } from '@/lib/certs';
import ActivityChips from '@/components/ActivityChips';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

const inputClass = 'w-full rounded border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900';
const USERNAME_RE = /^[A-Za-z0-9_-]{3,30}$/;

type Props = {
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  closeLabel?: string;
  onDone?: () => void; // logged in
  returnTo?: string; // page that opens after the link in the confirmation email, e.g. /map?spot=...
  savedNote?: string; // shown with the "check your email" text
  wide?: boolean;
};

// Log in / create an account. Used in the corner of every page and inside the "how do you want to post?" window.
export default function AuthForm({ initialMode = 'login', onClose, closeLabel = tr('Close'), onDone, returnTo, savedNote, wide }: Props) {
  useLang();
  const { activities, setActivities } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [certLevel, setCertLevel] = useState('');
  const [certAgency, setCertAgency] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  function switchMode(next: 'login' | 'signup') {
    setMode(next);
    setError('');
    setInfo('');
  }

  async function submit() {
    setError('');
    setInfo('');

    if (mode === 'signup') {
      if (!USERNAME_RE.test(name)) {
        setError(tr('Username: 3-30 characters, letters, numbers, _ or - only.'));
        return;
      }
      if (password.length < 8) {
        setError(tr('Password must be at least 8 characters.'));
        return;
      }
      if (!adult) {
        setError(tr('You need to confirm that you are 18 or older.'));
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) {
          setError(tr(err.message));
          return;
        }
        setPassword('');
        onDone?.();
      } else {
        const { data: free } = await supabase.rpc('username_available', { wanted_name: name });
        if (free === false) {
          setError(tr('This username is already taken.'));
          return;
        }
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: name,
              adult_confirmed: true,
              cert_level: certLevel || null,
              cert_agency: certAgency || null,
              activities: activities.length ? activities : [],
            },
            emailRedirectTo: `${window.location.origin}${returnTo ?? '/map'}`,
          },
        });
        if (err) {
          setError(tr(err.message));
          return;
        }
        setPassword('');
        if (data.session) {
          onDone?.(); // email confirmation is switched off in Supabase
        } else {
          setInfo(tr('Almost done! We sent a confirmation link to {email}. Click it, then log in.{x}', { email, x: savedNote ? ' ' + savedNote : '' }));
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${wide ? 'w-full' : 'w-64'} space-y-2`}>
      <div className="flex gap-1 text-xs font-medium">
        <button
          onClick={() => switchMode('login')}
          className={`flex-1 rounded px-2 py-1 ${
            mode === 'login' ? 'bg-sky-600 text-white' : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          {tr('Log in')}
        </button>
        <button
          onClick={() => switchMode('signup')}
          className={`flex-1 rounded px-2 py-1 ${
            mode === 'signup' ? 'bg-sky-600 text-white' : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          {tr('Sign up')}
        </button>
      </div>

      {mode === 'signup' && (
        <input
          type="text"
          placeholder={tr('Username')}
          autoComplete="username"
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      <input
        type="email"
        placeholder={tr('Email')}
        autoComplete="email"
        className={inputClass}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder={mode === 'signup' ? tr('Password (min. 8 characters)') : tr('Password')}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        className={inputClass}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && mode === 'login' && submit()}
      />

      {mode === 'signup' && (
        <>
          <div>
            <div className="mb-1 text-xs text-gray-600">{tr('What are you into? (optional)')}</div>
            <ActivityChips value={activities} onChange={setActivities} showAll={false} compact />
          </div>
          <select className={inputClass} value={certLevel} onChange={(e) => setCertLevel(e.target.value)}>
            <option value="">{tr('Diving certification (optional)')}</option>
            {CERT_LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
          <select className={inputClass} value={certAgency} onChange={(e) => setCertAgency(e.target.value)}>
            <option value="">{tr('Diving agency (optional)')}</option>
            {CERT_AGENCIES.map((a) => (
              <option key={a} value={a}>
                {tr(a)}
              </option>
            ))}
          </select>
          <label className="flex items-start gap-2 text-xs text-gray-700">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={adult}
              onChange={(e) => setAdult(e.target.checked)}
            />
            <span>{tr('I confirm that I am 18 years or older.')}</span>
          </label>
        </>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
      {info && <p className="text-xs text-green-700">{info}</p>}

      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={busy}
          className="rounded bg-sky-600 px-3 py-1 text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {busy ? '…' : mode === 'login' ? tr('Log in') : tr('Create account')}
        </button>
        <button
          onClick={onClose}
          className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50"
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
