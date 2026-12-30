'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import Glyph from '@/components/Glyph';
import Stars from '@/components/Stars';
import Avatar from '@/components/social/Avatar';
import { activityOf } from '@/lib/activities';
import { countryName } from '@/lib/countries';
import { formatDuration, mediaThumbUrl, mediaUrl, type MediaRef } from '@/lib/photos';
import { ago, announcePending, approve, decline, KIND_LABEL, loadQueue, signGuestPictures, type QueueItem, type QueueKind } from '@/lib/moderation';
import { later, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';
import { levelName } from '@/lib/fields';

const REASONS = [later('Not your own photo'), later('Wrong place'), later('Already on the map'), later('Not helpful'), later('Spam or rude')];

type Props = {
  onShow: (kind: 'spot' | 'school', id: string) => Promise<boolean>; // false: it is not there any more
  onChanged: (kind: QueueKind, id: string, approved: boolean) => void;
};

// Everything that waits: approve it, or decline it with a reason.
export default function Approvals({ onShow, onChanged }: Props) {
  useLang();
  const { approval, refresh } = useAuth();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [signed, setSigned] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<'all' | QueueKind>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await loadQueue();
      setItems(list);
      setError('');
      setSigned(await signGuestPictures(list));
    } catch (e) {
      const m = e instanceof Error ? tr(e.message) : '';
      setError(/admin_queue/.test(m) ? tr('Run database/update-all.sql in the Supabase SQL editor first.') : m || tr('Could not load the list.'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function setMode(mode: 'all' | 'guests') {
    const { error: err } = await supabase.rpc('admin_set_approval', { p_mode: mode });
    if (err) setError(tr(err.message));
    else await refresh();
  }

  const done = (item: QueueItem, approved: boolean) => {
    // a declined spot takes its pictures and reviews with it
    setItems((l) => l.filter((x) => x.id !== item.id && !(item.kind === 'spot' && !approved && x.place_id === item.id)));
    announcePending();
    onChanged(item.kind, item.id, approved);
  };

  const count = (k: QueueKind) => items.filter((i) => i.kind === k).length;
  const shown = items.filter((i) => filter === 'all' || i.kind === filter);

  return (
    <div className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={tr('What to show')}>
          {([['all', tr('All'), items.length], ['review', tr('Reviews'), count('review')], ['spot', tr('Spots'), count('spot')], ['media', tr('Photos and videos'), count('media')]] as const).map(([v, label, n]) => (
            <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === v ? 'bg-sky-600 text-white' : 'border border-gray-300 hover:bg-gray-50'}`}>
              {label} ({n})
            </button>
          ))}
        </div>
        {approval !== 'off' && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-gray-600">{tr('Needs approval')}</span>
            <select className="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900" value={approval} onChange={(e) => setMode(e.target.value as 'all' | 'guests')}>
              <option value="all">{tr('Everyone except admins')}</option>
              <option value="guests">{tr('Only people without an account')}</option>
            </select>
          </label>
        )}
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="py-10 text-center text-sm text-gray-500">{tr('Loading…')}</p>
      ) : shown.length === 0 ? (
        !error && (
          <div className="py-12 text-center">
            <p className="font-semibold">{tr('Nothing is waiting.')}</p>
            <p className="mt-1 text-sm text-gray-500">{tr('New reviews, spots and pictures show up here.')}</p>
          </div>
        )
      ) : (
        <ul className="mt-4 grid items-start gap-3 md:grid-cols-2">
          {shown.map((i) => (
            <Card key={`${i.kind}:${i.id}`} item={i} signed={signed} onDone={done} onShow={onShow} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ item, signed, onDone, onShow }: { item: QueueItem; signed: Record<string, string>; onDone: (i: QueueItem, approved: boolean) => void; onShow: Props['onShow'] }) {
  useLang();
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const d = item.data;
  const author = item.username ?? item.guest_name ?? tr('unknown');
  const guest = !item.user_id;

  async function run(ok: boolean) {
    setBusy(true);
    setError('');
    try {
      await (ok ? approve(item) : decline(item, REASONS.find((r) => tr(r) === note) ?? note));
      onDone(item, ok);
    } catch (e) {
      setError(e instanceof Error ? tr(e.message) : tr('That did not work.'));
      setBusy(false);
    }
  }

  async function show() {
    setOpening(true);
    setError('');
    const found = await onShow(item.place_kind, item.place_id).catch(() => false);
    if (found) return; // the menu closes now
    setOpening(false);
    setError(tr('This could not be opened. Check your connection, or it was deleted in the meantime.'));
  }

  const facts = [
    levelName(d.level),
    d.max_depth_m != null ? tr('{m} m deep', { m: d.max_depth_m }) : null,
    d.best_season,
    d.country_code ? countryName(d.country_code) : null,
  ].filter(Boolean);
  const media = item.kind === 'media' && d.storage_path ? ({ type: d.type ?? 'image', storage_path: d.storage_path, poster_path: d.poster_path ?? null } as MediaRef) : null;
  const guestUrl = media ? signed[media.storage_path] : undefined;
  const isGuestFile = !!media && media.storage_path.startsWith('guest/');

  return (
    <li className="flex flex-col rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm">
      <div className="flex items-start gap-2.5">
        <Avatar name={author} size={34} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            {item.username ? (
              <Link href={`/u/${item.username}`} target="_blank" className="break-all font-semibold hover:underline">
                {item.username}
              </Link>
            ) : (
              <span className="break-words font-semibold">{author}</span>
            )}
            {guest && <span className="dv-guest">{tr('No account')}</span>}
          </div>
          <div className="text-xs text-gray-500">{ago(item.created_at)}</div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-gray-600">
          <Glyph name={item.kind === 'media' ? 'camera' : item.kind === 'review' ? 'star' : 'pin'} size={15} />
          {item.kind === 'media' ? (d.type === 'video' ? tr('Video') : tr('Photo')) : KIND_LABEL[item.kind]}
        </span>
      </div>

      <div className="mt-2.5 flex-1">
        <div className="flex items-center gap-1.5 font-semibold">
          <Glyph name={activityOf(item.activity).value} size={16} />
          <span className="min-w-0 break-words">{item.place_name}</span>
        </div>

        {item.kind === 'review' && (
          <>
            <div className="mt-1"><Stars value={d.rating ?? 0} /></div>
            <p className="mt-1 whitespace-pre-wrap break-words text-gray-700">{d.body || <span className="text-gray-500">{tr('No text, only stars.')}</span>}</p>
          </>
        )}
        {item.kind === 'spot' && (
          <>
            <p className="mt-1 text-xs text-gray-600">{[activityOf(item.activity).spot, ...facts].join(', ')}</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-gray-700">{d.description || <span className="text-gray-500">{tr('No description.')}</span>}</p>
          </>
        )}
        {media && (
          <>
            {media.type === 'video' ? (
              <video src={mediaUrl(media)} poster={mediaThumbUrl(media) ?? undefined} controls playsInline preload="none" className="mt-2 max-h-72 w-full rounded bg-black" />
            ) : isGuestFile && !guestUrl ? (
              <p className="mt-2 text-xs text-gray-500">{tr('Loading the picture…')}</p>
            ) : (
              <a href={guestUrl ?? mediaUrl(media)} target="_blank" rel="noreferrer" title={tr('Open in full size')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={guestUrl ?? mediaUrl(media)} alt={d.caption ?? tr('Picture that waits for approval')} loading="lazy" className="mt-2 max-h-72 w-full rounded bg-black/40 object-contain" />
              </a>
            )}
            {d.caption && <p className="mt-1.5 break-words text-gray-700">{d.caption}</p>}
            {d.duration_s ? <p className="text-xs text-gray-500">{formatDuration(d.duration_s)}</p> : null}
          </>
        )}
        <button type="button" disabled={opening} onClick={show} className="-ml-2 mt-1 rounded px-2 py-1.5 text-xs font-semibold text-sky-700 hover:underline disabled:opacity-60">
          {opening ? tr('Opening…') : tr('Show on the map')}
        </button>
      </div>

      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
      {declining ? (
        <div className="mt-3 border-t border-gray-200 pt-3">
          <p className="text-xs text-gray-600">{guest ? tr('It will be deleted.') : tr('It will be deleted. {author} sees your reason.', { author })}</p>
          {!guest && (
            <>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {REASONS.map((r) => (
                  <button key={r} type="button" aria-pressed={note === tr(r)} onClick={() => setNote(note === tr(r) ? '' : tr(r))} className={`rounded-full px-2.5 py-1 text-xs font-medium ${note === tr(r) ? 'bg-sky-600 text-white' : 'border border-gray-300 hover:bg-gray-100'}`}>
                    {tr(r)}
                  </button>
                ))}
              </div>
              <input type="text" maxLength={300} placeholder={tr('Reason (optional)')} className="mt-2 w-full rounded border border-gray-300 bg-white px-2.5 py-1.5 text-gray-900" value={note} onChange={(e) => setNote(e.target.value)} />
            </>
          )}
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy} onClick={() => run(false)} className="rounded-full bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700 disabled:opacity-60">
              {busy ? tr('Deleting…') : tr('Decline and delete')}
            </button>
            <button type="button" disabled={busy} onClick={() => setDeclining(false)} className="rounded-full border border-gray-300 px-4 py-1.5 font-semibold hover:bg-gray-100">
              {tr('Back')}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={() => run(true)} className="flex-1 rounded-full bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-60">
            {busy ? tr('Approving…') : tr('Approve')}
          </button>
          <button type="button" disabled={busy} onClick={() => setDeclining(true)} className="rounded-full border border-gray-300 px-4 py-2 font-semibold hover:bg-gray-100 disabled:opacity-60">
            {tr('Decline')}
          </button>
        </div>
      )}
    </li>
  );
}
