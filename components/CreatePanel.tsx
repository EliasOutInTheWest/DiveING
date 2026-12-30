'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { SCHOOL_COLUMNS, SPOT_COLUMNS, type LngLat, type School, type Spot } from '@/lib/types';
import { buildPayload, fieldsFor, inputClass, optionLabel, type Kind } from '@/lib/fields';
import { activityOf } from '@/lib/activities';
import { checkProgress } from '@/lib/progress';
import { providerName } from '@/lib/providers';
import { useAuth } from '@/components/AuthProvider';
import { clearDraft, loadDraft, saveDraft } from '@/lib/drafts';
import { postAsGuest } from '@/lib/guest';
import PostAs from '@/components/guest/PostAs';
import { lower, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Props = {
  kind: Kind;
  at: LngLat;
  isAdmin: boolean;
  postsWait?: boolean; // an admin checks the new spot first
  defaultActivity: string; // preselected activity
  start?: Record<string, string>; // fields that are already filled in
  onCancel: () => void;
  onCreated: (kind: Kind, created: Spot | School) => void;
};

// a spot that was started before the person had an account (see MapApp)
export const SPOT_DRAFT = 'spot';
export type SpotDraft = { at: LngLat; form: Record<string, string> };

// only the draft of exactly this place
function draftFor(kind: Kind, at: LngLat) {
  const d = kind === 'spot' ? loadDraft<SpotDraft>(SPOT_DRAFT) : null;
  return d && d.at[0] === at[0] && d.at[1] === at[1] ? d.form : undefined;
}

export default function CreatePanel({ kind, at, isAdmin, postsWait = false, defaultActivity, start, onCancel, onCreated }: Props) {
  useLang();
  const { user, isVerified } = useAuth();
  const [form, setForm] = useState<Record<string, string>>(() => ({
    activity: defaultActivity,
    provider_type: 'school',
    ...(start ?? draftFor(kind, at)),
  }));
  const [asking, setAsking] = useState(false); // the "account or guest?" window
  const guestFields = useRef<Record<string, string | number | null>>({});
  const fields = fieldsFor(kind, form.activity);
  const activity = activityOf(form.activity);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // try to fill in the country from the pin position (you can change it)
  const lng = at[0];
  const lat = at[1];
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=3&accept-language=en&lat=${lat}&lon=${lng}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const code = String(data?.address?.country_code ?? '').toUpperCase();
        if (!cancelled && /^[A-Z]{2}$/.test(code)) {
          setForm((f) => (f.country_code ? f : { ...f, country_code: code }));
        }
      } catch {
        // no problem: the country can be chosen by hand
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lat, lng]);

  async function create() {
    const built = buildPayload(fields, form);
    if ('error' in built) {
      setError(built.error);
      return;
    }
    const payload: Record<string, string | number | boolean | null> = {
      ...built.payload,
      location: `POINT(${at[0]} ${at[1]})`, // longitude latitude
    };
    if (kind === 'spot') payload.is_verified = isAdmin; // the database enforces this for non-admins

    if (kind === 'spot' && (!user || !isVerified)) {
      guestFields.current = { ...built.payload, lng: at[0], lat: at[1] };
      saveDraft(SPOT_DRAFT, { at, form } satisfies SpotDraft); // not lost while the person makes an account
      setError('');
      setAsking(true);
      return;
    }
    setAsking(false);

    setSaving(true);
    setError('');
    const table = kind === 'spot' ? 'spots' : 'schools';
    const columns = kind === 'spot' ? SPOT_COLUMNS : SCHOOL_COLUMNS;
    const { data, error: err } = await supabase.from(table).insert(payload).select(columns).single();
    setSaving(false);

    if (err || !data) {
      console.error('create error:', err?.message);
      setError(tr('Could not create it. {message}', { message: err?.message ?? '' }));
      return;
    }
    clearDraft(SPOT_DRAFT);
    if (kind === 'spot') void checkProgress(); // XP + achievements for a new spot
    onCreated(kind, data as unknown as Spot | School);
  }

  return (
    <aside className="absolute left-0 top-0 z-20 h-full w-full overflow-y-auto bg-white p-5 text-gray-900 shadow-xl sm:w-96">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <span
            className="inline-block rounded-full px-2 py-0.5 text-xs font-medium text-white"
            style={{ backgroundColor: kind === 'spot' ? activity.color : '#ea580c' }}
          >
            {kind === 'spot'
              ? tr('New {spot}', { spot: lower(activity.spot) })
              : tr('New {spot}', { spot: lower(providerName(form.activity, form.provider_type)) })}
          </span>
          <p className="mt-2 text-xs text-gray-500">
            {tr('Location: {at}, {at2}. Click the map again to move the pin.', { at: at[1].toFixed(5), at2: at[0].toFixed(5) })}
          </p>
        </div>
        <button
          onClick={onCancel}
          aria-label={tr('Cancel')}
          className="rounded px-2 text-2xl leading-none text-gray-500 hover:bg-gray-100"
        >
          ×
        </button>
      </div>

      <div className="space-y-4">
        {fields.map((f) => (
          <label key={f.key} className="block text-sm">
            <span className="mb-1 block font-medium text-gray-700">
              {f.label}
              {f.required && ' *'}
            </span>
            {f.type === 'textarea' ? (
              <textarea
                rows={4}
                className={inputClass}
                value={form[f.key] ?? ''}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            ) : f.type === 'select' ? (
              <select
                className={inputClass}
                value={form[f.key] ?? ''}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              >
                <option value="">—</option>
                {f.options?.map((o) => (
                  <option key={o} value={o}>
                    {optionLabel(f.key, o)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={f.type === 'number' ? 'number' : 'text'}
                min={f.type === 'number' ? 0 : undefined}
                className={inputClass}
                value={form[f.key] ?? ''}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            )}
          </label>
        ))}

        {kind === 'spot' && !isAdmin && (
          <p className="text-xs text-gray-500">
            {postsWait || !user ? tr('An admin checks new spots before everyone can see them.') : tr('New spots are shown as community-added until an admin has checked them.')}
          </p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button
            onClick={create}
            disabled={saving}
            className="rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {saving ? tr('Saving…') : postsWait || !user ? tr('Send') : tr('Create')}
          </button>
          <button
            onClick={() => {
              clearDraft(SPOT_DRAFT);
              onCancel();
            }}
            disabled={saving}
            className="rounded border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            {tr('Cancel')}
          </button>
        </div>
      </div>
      {asking && (
        <PostAs
          kind="spot"
          title={form.name?.trim() || tr('New spot')}
          returnTo="/map?draft=spot"
          savedNote={tr('Your spot is saved in this browser until you come back.')}
          onGuest={(name) => postAsGuest('spot', name, guestFields.current)}
          onAccount={create}
          onClose={() => setAsking(false)}
          onDone={() => {
            clearDraft(SPOT_DRAFT);
            onCancel();
          }}
        />
      )}
    </aside>
  );
}
