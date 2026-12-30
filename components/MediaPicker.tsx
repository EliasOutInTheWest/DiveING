'use client';

import Glyph from '@/components/Glyph';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import QuotaNote from '@/components/billing/QuotaNote';
import { ACCEPT_MEDIA, isVideoFile, uploadMedia, videoCaps } from '@/lib/upload';
import { isOffline, queueAdd } from '@/lib/offline';
import { resizeImage } from '@/lib/image';
import { GUEST_MAX_PHOTOS, postAsGuest } from '@/lib/guest';
import PostAs from '@/components/guest/PostAs';
import { dec, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

// Choose several photos and videos, add a caption, and post them one after the other.
type Item = { key: string; file: File; url: string; video: boolean; status: 'wait' | 'busy' | 'ok' | 'err'; msg: string };
// 'ok' with msg 'queued' means: saved on this device, uploads when the connection is back
const MAX_FILES = 10;

// Visitors without an account can add photos too (no videos): they choose a name first and an admin checks the pictures.
export default function MediaPicker({ spotId, spotName = tr('this spot'), onUploaded, onBusy }: { spotId: string; spotName?: string; onUploaded: (count: number) => void; onBusy?: (busy: boolean) => void }) {
  useLang();
  const { user, isVerified, isPlus, quota, guestPosts, postsWait } = useAuth();
  const guest = guestPosts && (!user || !isVerified);
  const [asking, setAsking] = useState(false); // the "account or guest?" window
  const MAX_BATCH = guest ? GUEST_MAX_PHOTOS : MAX_FILES;
  const caps = videoCaps(isPlus);
  const [items, setItems] = useState<Item[]>([]);
  const [caption, setCaption] = useState('');
  const [priv, setPriv] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState('');
  const [note, setNote] = useState('');
  const itemsRef = useRef<Item[]>([]);
  useEffect(() => {
    itemsRef.current = items;
  });
  const left = isPlus || guest ? Infinity : (quota?.remaining ?? Infinity);

  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  // free the preview pictures when the picker closes
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url)), []);

  const patch = (key: string, p: Partial<Item>) => setItems((l) => l.map((i) => (i.key === key ? { ...i, ...p } : i)));
  const pending = items.filter((i) => i.status !== 'ok');
  const doneCount = items.filter((i) => i.status === 'ok').length;

  function pick(list: FileList | null) {
    if (!list) return;
    setNote('');
    const room = Math.min(MAX_BATCH - items.length, left === Infinity ? MAX_BATCH : Math.max(0, left - pending.length));
    const all = Array.from(list);
    const chosen = guest ? all.filter((f) => !isVideoFile(f)) : all;
    const take = chosen.slice(0, Math.max(0, room));
    if (chosen.length < all.length) setNote(tr('Videos need an account. The photos were added.'));
    if (take.length < chosen.length) {
      setNote(
        left !== Infinity && room <= 0 && left <= pending.length
          ? tr('You have no free uploads left this month. DiveING Plus has no limit.')
          : tr('Only {MAXBATCH} files at a time{x}, so {length} file(s) were skipped.', { MAXBATCH: MAX_BATCH, x: left !== Infinity ? tr(' and {left} free uploads left this month', { left }) : '', length: chosen.length - take.length })
      );
    }
    setItems((l) => [
      ...l,
      ...take.map((file) => ({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file), video: isVideoFile(file), status: 'wait' as const, msg: '' })),
    ]);
  }

  function remove(key: string) {
    setItems((l) => {
      const it = l.find((i) => i.key === key);
      if (it) URL.revokeObjectURL(it.url);
      return l.filter((i) => i.key !== key);
    });
  }

  // sends the photos one after the other, all with the same code
  async function postGuest(name: string): Promise<string> {
    let code = '';
    let failed = '';
    setBusy(true);
    try {
      for (const it of itemsRef.current.filter((i) => i.status !== 'ok')) {
        patch(it.key, { status: 'busy', msg: '' });
        try {
          setStep(tr('Shrinking the photo…'));
          const { full, thumb } = await resizeImage(it.file);
          setStep(tr('Uploading photo…'));
          code = await postAsGuest('media', name, { spot_id: spotId, caption: caption.trim(), full: full.blob, thumb: thumb.blob }, code || undefined);
          patch(it.key, { status: 'ok', msg: 'sent' });
        } catch (e) {
          failed = e instanceof Error ? tr(e.message) : tr('Upload failed.');
          patch(it.key, { status: 'err', msg: failed });
        }
      }
    } finally {
      setStep('');
      setBusy(false);
    }
    if (!code) throw new Error(failed || tr('Upload failed.'));
    return code;
  }

  async function post() {
    if (guest && spotId && !busy) {
      setAsking(true);
      return;
    }
    if (!user || !spotId || busy) return;
    setAsking(false);
    setBusy(true);
    setNote('');
    let ok = 0;
    for (const it of itemsRef.current.filter((i) => i.status !== 'ok')) {
      patch(it.key, { status: 'busy', msg: '' });
      const saveForLater = async () => {
        await queueAdd({ id: crypto.randomUUID(), userId: user.id, spotId, caption, isPrivate: priv, plus: isPlus, file: it.file, createdAt: Date.now() });
        patch(it.key, { status: 'ok', msg: 'queued' });
        ok++;
      };
      if (isOffline()) {
        try {
          await saveForLater();
        } catch {
          patch(it.key, { status: 'err', msg: tr('No connection and this device could not save the file for later.') });
        }
        continue;
      }
      try {
        await uploadMedia({ file: it.file, spotId, caption, userId: user.id, plus: isPlus, isPrivate: priv, onStep: setStep });
        patch(it.key, { status: 'ok', msg: '' });
        ok++;
      } catch (e) {
        const msg = e instanceof Error ? tr(e.message) : tr('Upload failed.');
        if (isOffline() || /^Network problem/.test(msg)) {
          try {
            await saveForLater();
            continue;
          } catch {
            /* fall through to the error */
          }
        }
        patch(it.key, { status: 'err', msg });
      }
    }
    setStep('');
    setBusy(false);
    if (ok > 0) {
      setCaption('');
      onUploaded(ok);
    }
  }

  const failed = items.some((i) => i.status === 'err');

  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-gray-300 px-3 py-5 text-center text-gray-600 hover:border-sky-400 hover:bg-sky-50">
        <Glyph name="camera" size={34} width={1.8} />
        <span className="mt-1 font-medium">{guest ? (items.length ? tr('Add more photos') : tr('Choose photos')) : items.length ? tr('Add more photos or videos') : tr('Choose photos or videos')}</span>
        <span className="mt-0.5 text-xs text-gray-500">
          {guest ? (
            <>{tr('Up to {MAXBATCH} photos (JPG, PNG, WebP), also without an account. Videos need an account.', { MAXBATCH: MAX_BATCH })}</>
          ) : (
            <>
              {tr('You can pick several at once (up to {MAXBATCH}). Photos: JPG, PNG, WebP. Videos: MP4, MOV or WebM, max. {seconds} seconds and {mb} MB{x}.', { MAXBATCH: MAX_BATCH, seconds: caps.seconds, mb: caps.mb, x: isPlus ? '' : tr(' (DiveING Plus: 180 seconds, 200 MB)') })}
            </>
          )}
        </span>
        <input type="file" multiple accept={guest ? 'image/jpeg,image/png,image/webp' : ACCEPT_MEDIA} className="hidden" disabled={busy} onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      </label>
      {!guest && <QuotaNote className="mt-2" />}
      {note && <p role="status" className="mt-2 text-xs text-orange-600">{note}</p>}

      {items.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {items.map((it) => (
            <li key={it.key} className="flex items-center gap-2 rounded bg-gray-50 p-1.5">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded bg-black">
                {it.video ? <video src={it.url} muted playsInline className="h-full w-full object-cover" /> : <img src={it.url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs text-gray-800">{it.file.name}</div>
                <div className={`text-[11px] ${it.status === 'err' ? 'text-red-600' : it.status === 'ok' ? 'text-emerald-600' : 'text-gray-500'}`}>
                  {it.status === 'wait' && tr('{x}, {size} MB, waiting', { x: it.video ? tr('Video') : tr('Photo'), size: dec(it.file.size / 1048576) })}
                  {it.status === 'busy' && `⏳ ${step || tr('Uploading…')}`}
                  {it.status === 'ok' && (it.msg === 'queued' ? tr('Saved. It will upload by itself when you are online again') : it.msg === 'sent' || (postsWait && !priv) ? tr('✓ Sent, waiting for approval') : tr('✓ Posted'))}
                  {it.status === 'err' && it.msg}
                </div>
              </div>
              {it.status !== 'ok' && it.status !== 'busy' && <button onClick={() => remove(it.key)} aria-label={tr('Remove')} className="px-1 text-gray-400 hover:text-red-600">✕</button>}
            </li>
          ))}
        </ul>
      )}

      <input type="text" maxLength={200} placeholder={tr('Caption for all (optional)')} className="mt-3 w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-gray-900" value={caption} onChange={(e) => setCaption(e.target.value)} disabled={busy} />

      {!guest && (
        <>
          <div className="mt-3 flex gap-1 rounded-full bg-gray-100 p-1 text-sm" role="radiogroup" aria-label={tr('Who can see it')}>
            {([[false, tr('Public')], [true, tr('Private')]] as [boolean, string][]).map(([v, label]) => (
              <button key={label} type="button" role="radio" aria-checked={priv === v} disabled={busy} onClick={() => setPriv(v)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 font-medium ${priv === v ? 'bg-sky-600 text-white' : 'text-gray-700 hover:bg-gray-200'}`}><Glyph name={v ? 'lock' : 'globe'} size={16} /> {label}</button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-gray-500">{priv ? tr('Only you can see it, on your profile. It is not shown on the spot or in the feed.') : postsWait ? tr('An admin checks it first. Then everyone can see it on the spot, in the feed and on your profile.') : tr('Everyone can see it on the spot, in the feed and on your profile.')}</p>
        </>
      )}

      <p className="mt-2 text-xs text-gray-500">
        {tr('Only post content you created yourself. Photos are shrunk and stripped of hidden data such as the GPS position.{x}', { x: guest ? '' : tr(' Videos are uploaded as they are, so check that they do not show a location you want to keep private.') })}
      </p>

      {!busy && pending.length > 0 && !spotId && <p className="mt-2 text-xs text-orange-600">{tr('Step 1: choose a spot first.')}</p>}
      {doneCount > 0 && pending.length === 0 && <p role="status" className="mt-2 text-sm font-medium text-emerald-600">✓ {doneCount} {guest || (postsWait && !priv) ? tr('sent. An admin checks it first.') : 'posted!'}</p>}

      <button onClick={post} disabled={busy || pending.length === 0 || !spotId} className="mt-3 rounded bg-sky-600 px-4 py-1.5 font-medium text-white hover:bg-sky-700 disabled:opacity-50">
        {busy ? tr('Uploading…') : failed ? tr('Try again ({pending})', { pending: pending.length }) : pending.length > 1 ? tr('Post {pending} files', { pending: pending.length }) : tr('Post')}
      </button>

      {asking && (
        <PostAs
          kind="media"
          title={spotName}
          returnTo={spotId ? `/map?spot=${spotId}` : '/feed'}
          savedNote={tr('After you confirm your email you choose the photos again.')}
          onGuest={postGuest}
          onAccount={post}
          onClose={() => setAsking(false)}
          onDone={() => {
            setAsking(false);
            setCaption('');
            itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url));
            setItems([]);
          }}
        />
      )}
    </div>
  );
}
