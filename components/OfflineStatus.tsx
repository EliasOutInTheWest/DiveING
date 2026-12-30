'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { queueAdd, queueAll, queueDelete, type QueuedPost } from '@/lib/offline';
import { uploadMedia } from '@/lib/upload';
import { tr, trn } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

// Small bar at the top: shows when there is no internet, and uploads posts that were saved while offline.
export default function OfflineStatus() {
  useLang();
  const [user, setUser] = useState<{ id: string } | null>(null);
  // own session watcher: this bar lives in the layout, outside the per-page AuthProvider
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ? { id: data.session.user.id } : null));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ? { id: session.user.id } : null));
    return () => data.subscription.unsubscribe();
  }, []);
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<QueuedPost[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const refresh = useCallback(async () => setQueue(await queueAll()), []);

  const flush = useCallback(async () => {
    if (running.current || !user || !navigator.onLine) return;
    running.current = true;
    setBusy(true);
    try {
      for (const p of await queueAll()) {
        if (p.userId !== user.id) continue;
        try {
          await uploadMedia({ file: p.file, spotId: p.spotId, caption: p.caption, userId: p.userId, plus: p.plus, isPrivate: p.isPrivate });
          await queueDelete(p.id);
        } catch (e) {
          const msg = e instanceof Error ? tr(e.message) : tr('Upload failed.');
          if (!navigator.onLine || /^Network problem/.test(msg)) break; // try again when the connection is back
          await queueAdd({ ...p, error: msg }); // a real problem (limit, permission): keep it and show it
        }
      }
    } finally {
      running.current = false;
      setBusy(false);
      void refresh();
    }
  }, [user, refresh]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => {
      setOnline(true);
      void flush();
    };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('dv-queue', refresh);
    void refresh().then(() => flush());
    const t = window.setInterval(() => void flush(), 60000);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('dv-queue', refresh);
      window.clearInterval(t);
    };
  }, [flush, refresh]);

  const mine = queue.filter((p) => !user || p.userId === user.id);
  const failed = mine.filter((p) => p.error);
  const waiting = mine.length - failed.length;
  if (online && mine.length === 0) return null;

  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500 px-3 py-1.5 text-center text-xs font-semibold text-black" style={{ paddingTop: 'max(0.375rem, env(safe-area-inset-top))' }}>
      {!online && <span>{tr('No internet. Showing the last saved data.')}</span>}
      {waiting > 0 && <span>{busy ? trn('⏳ Uploading {n} saved post…', '⏳ Uploading {n} saved posts…', waiting) : trn('{n} post waiting for internet', '{n} posts waiting for internet', waiting)}</span>}
      {failed.length > 0 && (
        <span>
          {tr('{failed} could not upload: {error}', { failed: failed.length, error: failed[0].error?.slice(0, 120) })}{' '}
          <button className="underline" onClick={async () => { for (const p of failed) await queueAdd({ ...p, error: undefined }); void flush(); }}>{tr('Retry')}</button>{' · '}
          <button className="underline" onClick={async () => { for (const p of failed) await queueDelete(p.id); }}>{tr('Discard')}</button>
        </span>
      )}
    </div>
  );
}
